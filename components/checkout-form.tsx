"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { EventRecord, TicketTier } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { kes, stockLeft } from "@/lib/utils";

type Props = {
  event: EventRecord;
  tiers: TicketTier[];
  userEmail: string;
  fullName: string;
  settings: { mpesa_payment_number: string; mpesa_account_name: string } | null;
};

export function CheckoutForm({ event, tiers, userEmail, fullName, settings }: Props) {
  const [tierId, setTierId] = useState(tiers[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [recipientName, setRecipientName] = useState(fullName);
  const [recipientEmail, setRecipientEmail] = useState(userEmail);
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [orderId, setOrderId] = useState("");
  const tier = tiers.find((item) => item.id === tierId);
  const total = useMemo(() => (tier?.price_kes ?? 0) * quantity, [tier, quantity]);

  async function submit(eventForm: React.FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    if (!tier || !agreed) return;
    setBusy(true); setError("");
    const { data, error: submitError } = await createClient().rpc("place_order", {
      p_tier_id: tier.id,
      p_quantity: quantity,
      p_recipient_name: recipientName,
      p_recipient_email: recipientEmail,
      p_mpesa_message: message,
      p_terms_accepted: agreed,
      p_mpesa_code: code || null,
    });
    if (submitError) {
      setError(submitError.message);
      setBusy(false);
      return;
    }
    setOrderId(data as string);
    setBusy(false);
  }

  if (orderId) return <div className="border-2 border-mint bg-void p-5">
    <p className="font-display text-[9px] text-mint">ORDER RECEIVED</p>
    <p className="mt-3 font-bold">Your payment is under review. We&apos;ll confirm and transfer your ticket shortly.</p>
    <p className="mt-2 break-all text-xs text-muted">Order ID: {orderId}</p>
    <Link href="/my-orders" className="mt-4 inline-block text-mint underline">View my orders</Link>
  </div>;

  return <form onSubmit={submit} className="space-y-5 border-2 border-pixel/40 bg-void p-4 sm:p-5">
    <h2 className="font-display text-[9px] text-blaze">CHECKOUT</h2>
    <div><label htmlFor="tier">Ticket tier</label><select id="tier" value={tierId} onChange={(e) => { setTierId(e.target.value); setQuantity(1); }}>
      {tiers.map((item) => <option key={item.id} value={item.id} disabled={stockLeft(item) < 1}>{item.name} — {kes(item.price_kes)} ({stockLeft(item)} left)</option>)}
    </select></div>
    <div><label htmlFor="quantity">Quantity</label><input id="quantity" type="number" min={1} max={Math.min(10, tier ? stockLeft(tier) : 1)} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))} required /></div>
    <p className="font-display text-[11px] text-blaze">TOTAL: {kes(total)}</p>
    <fieldset className="space-y-3 border-t border-white/10 pt-4">
      <legend className="font-bold text-pixel">Recipient details</legend>
      <p className="text-xs text-muted">Your ticket will be officially transferred directly to this name and email. Please double-check for typos.</p>
      <div><label htmlFor="recipient-name">Full name</label><input id="recipient-name" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} minLength={2} required /></div>
      <div><label htmlFor="recipient-email">Email address</label><input id="recipient-email" type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} required /></div>
    </fieldset>
    <fieldset className="space-y-3 border-t border-white/10 pt-4">
      <legend className="font-bold text-mint">Manual M-Pesa payment</legend>
      <p className="text-sm text-muted">Send <strong className="text-ink">{kes(total)}</strong> to <strong className="text-ink">{settings?.mpesa_payment_number || "Contact support for payment details"}</strong>{settings?.mpesa_account_name ? ` (${settings.mpesa_account_name})` : ""}, then paste the full confirmation SMS below.</p>
      {settings?.mpesa_payment_number && <button type="button" className="border-2 border-mint px-3 py-2 text-sm font-bold text-mint hover:bg-mint/10" onClick={() => navigator.clipboard.writeText(settings.mpesa_payment_number).catch(() => setError("Could not copy the number. Please copy it manually."))}>Copy Number</button>}
      <div><label htmlFor="mpesa-message">Full M-Pesa confirmation message</label><textarea id="mpesa-message" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} minLength={8} placeholder="Paste the full message from M-Pesa" required /></div>
      <div><label htmlFor="mpesa-code">M-Pesa code <span className="font-normal text-muted">(optional)</span></label><input id="mpesa-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. QAB12CDE34" /></div>
    </fieldset>
    <label className="flex items-start gap-3 text-sm font-normal"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#00F5A0]" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required /><span>I agree to the <Link className="text-pixel underline" href="/terms">Terms of Service</Link> and <Link className="text-pixel underline" href="/privacy">Privacy Policy</Link>.</span></label>
    {error && <p role="alert" className="border border-arcade bg-arcade/10 p-3 text-sm text-arcade">{error}</p>}
    <button className="arcade-button w-full disabled:cursor-not-allowed disabled:opacity-50" disabled={busy || !tier || stockLeft(tier) < 1 || !settings?.mpesa_payment_number}>{busy ? "Submitting payment..." : "Submit Payment"}</button>
    {!settings?.mpesa_payment_number && <p className="text-xs text-arcade">Payment details are not configured yet. Please check back soon.</p>}
  </form>;
}
