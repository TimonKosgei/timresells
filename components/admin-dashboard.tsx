"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { EventRecord, OrderRecord, TicketTier } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { kes, stockLeft } from "@/lib/utils";

type Settings = { mpesa_payment_number: string; mpesa_account_name: string; admin_whatsapp_number: string; admin_support_phone: string };
const emptySettings: Settings = { mpesa_payment_number: "", mpesa_account_name: "", admin_whatsapp_number: "", admin_support_phone: "" };

export function AdminDashboard() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [settings, setSettings] = useState<Settings>(emptySettings);
  const [filter, setFilter] = useState("pending_verification");
  const [tab, setTab] = useState("orders");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [eventForm, setEventForm] = useState({ id: "", title: "", description: "", starts_at: "", venue: "", cover_image_url: "", active: true });
  const [tierForm, setTierForm] = useState({ event_id: "", id: "", name: "", price_kes: 0, stock_total: 0 });

  const load = useCallback(async () => {
    const [{ data: eventRows, error: eventError }, { data: orderRows, error: orderError }, { data: settingRow, error: settingError }] = await Promise.all([
      supabase.from("events").select("*, ticket_tiers(*)").order("starts_at", { ascending: true }),
      supabase.from("orders").select("*, ticket_tiers(name, events(title))").order("created_at", { ascending: false }),
      supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (eventError || orderError || settingError) { setError(eventError?.message ?? orderError?.message ?? settingError?.message ?? "Could not load dashboard."); return; }
    setEvents((eventRows ?? []) as EventRecord[]);
    setOrders((orderRows ?? []) as OrderRecord[]);
    setSettings({ ...emptySettings, ...(settingRow ?? {}) });
  }, [supabase]);
  useEffect(() => {
    const initial = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(initial);
  }, [load]);
  useEffect(() => {
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 15000);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); };
  }, []);

  const filteredOrders = orders.filter((order) => filter === "all" || order.status === filter);
  const pending = orders.filter((order) => order.status === "pending_verification");
  const overdueCount = pending.filter((order) => now > 0 && now - new Date(order.created_at).getTime() >= 600000).length;
  const revenue = orders.filter((order) => order.status === "confirmed" || order.status === "transferred").reduce((sum, order) => sum + order.total_kes, 0);
  const sold = orders.filter((order) => order.status === "confirmed" || order.status === "transferred").reduce((sum, order) => sum + order.quantity, 0);
  const remaining = events.flatMap((event) => event.ticket_tiers ?? []).reduce((sum, tier) => sum + stockLeft(tier), 0);

  function flash(text: string, isError = false) { isError ? setError(text) : setNotice(text); if (!isError) setError(""); }
  async function changeStatus(orderId: string, status: "confirmed" | "transferred" | "rejected", reason?: string) {
    setBusy(true); setError(""); setNotice("");
    const { error: rpcError } = await supabase.rpc("admin_update_order", { p_order_id: orderId, p_status: status, p_rejection_reason: reason ?? null });
    if (rpcError) flash(rpcError.message, true); else {
      setFilter(status);
      flash(`Order ${status}.`);
      await load();
    }
    setBusy(false);
  }
  async function saveEvent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { id, ...eventFields } = eventForm;
    const values = { ...eventFields, starts_at: new Date(eventForm.starts_at).toISOString(), cover_image_url: eventForm.cover_image_url || null };
    const query = id ? supabase.from("events").update(values).eq("id", id) : supabase.from("events").insert(values);
    const { error: saveError } = await query;
    if (saveError) flash(saveError.message, true); else { flash("Event saved."); setEventForm({ id: "", title: "", description: "", starts_at: "", venue: "", cover_image_url: "", active: true }); await load(); }
    setBusy(false);
  }
  async function removeEvent(id: string) {
    if (!window.confirm("Delete this event? Events with existing orders cannot be deleted.")) return;
    const { error: deleteError } = await supabase.from("events").delete().eq("id", id);
    if (deleteError) flash(deleteError.message, true); else { flash("Event deleted."); await load(); }
  }
  async function saveTier(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { error: saveError } = tierForm.id
      ? await supabase.from("ticket_tiers").update({ name: tierForm.name, price_kes: tierForm.price_kes, stock_total: tierForm.stock_total }).eq("id", tierForm.id)
      : await supabase.from("ticket_tiers").insert({ event_id: tierForm.event_id, name: tierForm.name, price_kes: tierForm.price_kes, stock_total: tierForm.stock_total });
    if (saveError) flash(saveError.message, true); else { flash("Ticket tier saved."); setTierForm({ event_id: "", id: "", name: "", price_kes: 0, stock_total: 0 }); await load(); }
    setBusy(false);
  }
  async function removeTier(id: string) {
    if (!window.confirm("Delete this tier? Tiers referenced by orders cannot be deleted.")) return;
    const { error: deleteError } = await supabase.from("ticket_tiers").delete().eq("id", id);
    if (deleteError) flash(deleteError.message, true); else { flash("Tier deleted."); await load(); }
  }
  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { error: saveError } = await supabase.from("store_settings").upsert({ id: 1, ...settings });
    if (saveError) flash(saveError.message, true); else flash("Store settings updated.");
    setBusy(false);
  }
  async function signOut() { await supabase.auth.signOut(); router.replace("/admin/login"); }

  const tabs = [{ id: "orders", label: "Order queue" }, { id: "events", label: "Events & tickets" }, { id: "settings", label: "Store settings" }];
  return <div className="mx-auto max-w-7xl px-4 py-8">
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><p className="font-display text-[9px] text-pixel">OPERATOR CONSOLE</p><h1 className="mt-3 text-2xl font-bold sm:text-3xl">Store dashboard</h1></div><div className="flex gap-3"><Link href="/" className="border-2 border-pixel px-3 py-2 text-sm text-pixel">View store</Link><button onClick={signOut} className="border-2 border-white/30 px-3 py-2 text-sm">Sign out</button></div></div>
    {error && <p role="alert" className="mb-4 border border-arcade bg-arcade/10 p-3 text-sm text-arcade">{error}</p>}
    {notice && <p role="status" className="mb-4 border border-mint bg-mint/10 p-3 text-sm text-mint">{notice}</p>}
    <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-5">
      {[["Pending verification", pending.length, "text-pixel"], ["Overdue >10 min", overdueCount, "text-arcade"], ["Confirmed revenue", kes(revenue), "text-mint"], ["Tickets sold", sold, "text-ink"], ["Stock remaining", remaining, "text-pixel"]].map(([label, value, color]) => <div key={String(label)} className="panel p-4"><p className="text-xs text-muted">{label}</p><p className={`mt-2 font-display text-[10px] ${color}`}>{value}</p></div>)}
    </div>
    <div className="mb-5 flex flex-wrap gap-2">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`border-2 px-4 py-2 text-sm font-bold ${tab === item.id ? "border-pixel bg-pixel text-void" : "border-white/20 text-muted"}`}>{item.label}</button>)}</div>
    {tab === "orders" && <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Verification queue</h2><select className="w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="pending_verification">Pending verification</option><option value="confirmed">Confirmed</option><option value="transferred">Transferred</option><option value="rejected">Rejected</option><option value="all">All statuses</option></select></div>
      <div className="space-y-4">{filteredOrders.map((order) => {
        const overdue = order.status === "pending_verification" && now > 0 && now - new Date(order.created_at).getTime() >= 600000;
        const tier = order.ticket_tiers;
        return <article key={order.id} className={`panel p-5 ${overdue ? "border-arcade" : ""}`}>
          <div className="flex flex-wrap justify-between gap-3"><div><span className="pixel-badge text-pixel">{order.status.replaceAll("_", " ")}</span> {overdue && <span className="pixel-badge bg-arcade text-white">OVERDUE</span>}<p className="mt-3 text-xs text-muted">{new Date(order.created_at).toLocaleString()}</p><h3 className="mt-1 text-lg font-bold">{tier?.events?.title ?? "Event"} / {tier?.name ?? "Tier"}</h3></div><div className="text-right"><p className="font-display text-[10px] text-mint">{kes(order.total_kes)}</p><p className="mt-2 text-sm text-muted">{order.quantity} ticket(s)</p></div></div>
          <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 md:grid-cols-2">
            <div><p className="text-sm"><strong>Buyer:</strong> {order.buyer_full_name}</p><p className="mt-1 text-sm">{order.buyer_email} · {order.buyer_phone}</p><p className="mt-1 text-sm"><strong>Order:</strong> <span className="break-all text-muted">{order.id}</span></p><p className="mt-1 text-sm"><strong>M-Pesa code:</strong> {order.mpesa_code || "Not provided"}</p><details className="mt-3"><summary className="cursor-pointer font-bold text-pixel">Full M-Pesa confirmation message</summary><p className="mt-2 whitespace-pre-wrap border-l-2 border-pixel bg-void p-3 text-sm">{order.mpesa_message}</p></details></div>
            <div className="border-2 border-mint/40 bg-void p-4"><p className="mb-3 font-display text-[8px] text-mint">RECIPIENT TRANSFER CARD</p><p className="break-words font-bold">{order.recipient_name}</p><button className="mt-1 text-xs text-mint underline" onClick={() => navigator.clipboard.writeText(order.recipient_name).catch(() => flash("Could not copy recipient name.", true))}>Copy Name</button><p className="mt-3 break-all font-bold">{order.recipient_email}</p><button className="mt-1 text-xs text-mint underline" onClick={() => navigator.clipboard.writeText(order.recipient_email).catch(() => flash("Could not copy recipient email.", true))}>Copy Email</button></div>
          </div>
          {order.status === "rejected" && order.rejection_reason && <p className="mt-3 text-sm text-arcade">Rejection reason: {order.rejection_reason}</p>}
          <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-4">
            {order.status === "pending_verification" && <><button disabled={busy} onClick={() => void changeStatus(order.id, "confirmed")} className="border-2 border-mint bg-mint px-4 py-2 font-bold text-void">Confirm Payment</button><button disabled={busy} onClick={() => { const reason = window.prompt("Optional rejection reason:"); void changeStatus(order.id, "rejected", reason ?? ""); }} className="border-2 border-arcade px-4 py-2 font-bold text-arcade">Reject Payment</button></>}
            {order.status === "confirmed" && <button disabled={busy} onClick={() => void changeStatus(order.id, "transferred")} className="border-2 border-mint bg-mint px-4 py-2 font-bold text-void">Mark as Transferred</button>}
          </div>
        </article>;
      })}{filteredOrders.length === 0 && <div className="panel p-8 text-center text-muted">No orders in this queue.</div>}</div>
    </section>}
    {tab === "events" && <section className="grid gap-6 lg:grid-cols-2">
      <div className="panel p-5"><h2 className="mb-4 text-xl font-bold">{eventForm.id ? "Edit event" : "Add event"}</h2>
        <form onSubmit={saveEvent} className="space-y-3">
          <div><label>Event title</label><input value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} required /></div>
          <div><label>Description</label><textarea rows={3} value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} /></div>
          <div><label>Date and time</label><input type="datetime-local" value={eventForm.starts_at} onChange={(e) => setEventForm({ ...eventForm, starts_at: e.target.value })} required /></div>
          <div><label>Venue</label><input value={eventForm.venue} onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })} required /></div>
          <div><label>Cover image URL</label><input type="url" value={eventForm.cover_image_url} onChange={(e) => setEventForm({ ...eventForm, cover_image_url: e.target.value })} /></div>
          <label className="flex items-center gap-2 font-normal"><input type="checkbox" className="h-4 w-4" checked={eventForm.active} onChange={(e) => setEventForm({ ...eventForm, active: e.target.checked })} /> Active and visible</label>
          <button disabled={busy} className="arcade-button w-full">{eventForm.id ? "Save event" : "Create event"}</button>
        </form>
        <h3 className="mb-3 mt-7 font-bold">Existing events</h3>
        <div className="space-y-3">{events.map((event) => {
          const eventStock = (event.ticket_tiers ?? []).reduce((sum, tier) => sum + stockLeft(tier), 0);
          const eventStatus = !event.active ? "HIDDEN" : (event.ticket_tiers ?? []).length > 0 && eventStock === 0 ? "SOLD OUT" : "ACTIVE";
          return <div key={event.id} className="border border-white/15 p-3"><div className="flex justify-between gap-2"><div><p className="font-bold">{event.title}</p><p className="text-xs text-muted">{new Date(event.starts_at).toLocaleDateString()} · {event.venue}</p><span className={`pixel-badge mt-2 inline-block ${eventStatus === "SOLD OUT" ? "text-arcade" : eventStatus === "ACTIVE" ? "text-mint" : "text-muted"}`}>{eventStatus}</span></div><div className="flex gap-2"><button className="text-sm text-pixel underline" onClick={() => setEventForm({ id: event.id, title: event.title, description: event.description ?? "", starts_at: new Date(event.starts_at).toISOString().slice(0, 16), venue: event.venue, cover_image_url: event.cover_image_url ?? "", active: event.active })}>Edit</button><button className="text-sm text-arcade underline" onClick={() => void removeEvent(event.id)}>Delete</button></div></div>
          <div className="mt-3 space-y-2">{(event.ticket_tiers ?? []).map((tier: TicketTier) => <div key={tier.id} className="flex flex-wrap justify-between gap-2 border-l-2 border-pixel pl-3 text-sm"><span>{tier.name} · {kes(tier.price_kes)} · {stockLeft(tier)} available</span><span className="flex gap-3"><button className="text-pixel underline" onClick={() => setTierForm({ event_id: event.id, id: tier.id, name: tier.name, price_kes: tier.price_kes, stock_total: tier.stock_total })}>Edit tier</button><button className="text-arcade underline" onClick={() => void removeTier(tier.id)}>Delete</button></span></div>)}</div>
        </div>;
        })}</div>
      </div>
      <div className="panel h-fit p-5"><h2 className="mb-4 text-xl font-bold">{tierForm.id ? "Edit ticket tier" : "Add ticket tier"}</h2>
        <form onSubmit={saveTier} className="space-y-3">
          <div><label>Event</label><select value={tierForm.event_id} onChange={(e) => setTierForm({ ...tierForm, event_id: e.target.value })} required><option value="">Select an event</option>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select></div>
          <div><label>Tier name</label><input value={tierForm.name} onChange={(e) => setTierForm({ ...tierForm, name: e.target.value })} required /></div>
          <div><label>Price (KES)</label><input type="number" min={1} value={tierForm.price_kes || ""} onChange={(e) => setTierForm({ ...tierForm, price_kes: Number(e.target.value) })} required /></div>
          <div><label>Total ticket stock</label><input type="number" min={0} value={tierForm.stock_total} onChange={(e) => setTierForm({ ...tierForm, stock_total: Number(e.target.value) })} required /></div>
          <button disabled={busy} className="arcade-button w-full">{tierForm.id ? "Save ticket tier" : "Add ticket tier"}</button>
        </form>
      </div>
    </section>}
    {tab === "settings" && <section className="panel max-w-2xl p-5"><h2 className="mb-4 text-xl font-bold">Store settings</h2><form onSubmit={saveSettings} className="space-y-4">
      {([["mpesa_payment_number", "M-Pesa number / Paybill / Till"], ["mpesa_account_name", "M-Pesa account name"], ["admin_whatsapp_number", "Admin WhatsApp number (international format)"], ["admin_support_phone", "Admin support phone (international format)"]] as const).map(([field, label]) => <div key={field}><label>{label}</label><input value={settings[field]} onChange={(e) => setSettings({ ...settings, [field]: e.target.value })} required /></div>)}
      <button disabled={busy} className="arcade-button w-full">Save settings</button>
    </form></section>}
  </div>;
}
