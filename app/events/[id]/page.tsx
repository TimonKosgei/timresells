import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import type { EventRecord } from "@/lib/types";
import { CheckoutForm } from "@/components/checkout-form";
import { kes, stockLeft } from "@/lib/utils";

export const revalidate = 0;

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: eventData }, { data: settings }] = await Promise.all([
    supabase.from("events").select("*, ticket_tiers(*)").eq("id", id).eq("active", true).maybeSingle(),
    supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!eventData) notFound();
  const event = eventData as EventRecord;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/events/${id}`);
  const { data: profile } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
  const tiers = [...(event.ticket_tiers ?? [])].sort((a, b) => a.price_kes - b.price_kes);
  const hasAvailableTickets = tiers.some((tier) => stockLeft(tier) > 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="panel overflow-hidden">
        {event.cover_image_url && <div className="relative h-56 sm:h-80"><Image src={event.cover_image_url} alt="" fill unoptimized sizes="100vw" className="object-cover" /></div>}
        <div className="p-5 sm:p-8">
          <p className="font-display text-[9px] text-pixel">{new Date(event.starts_at).toLocaleString("en-KE", { dateStyle: "full", timeStyle: "short" })}</p>
          <h1 className="mt-4 text-3xl font-bold">{event.title}</h1>
          <p className="mt-1 text-muted">{event.venue}</p>
          {event.description && <p className="mt-5 whitespace-pre-wrap text-muted">{event.description}</p>}
          <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <section>
              <h2 className="mb-3 font-display text-[9px] text-mint">PICK YOUR TIER</h2>
              <div className="space-y-3">
                {tiers.map((tier) => <div key={tier.id} className="flex items-center justify-between border-2 border-white/10 bg-void p-4">
                  <div><p className="font-bold">{tier.name}</p><p className="mt-1 font-display text-[9px] text-pixel">{kes(tier.price_kes)}</p></div>
                  <span className={`pixel-badge ${stockLeft(tier) < 10 ? "text-arcade" : "text-mint"}`}>{stockLeft(tier)} LEFT</span>
                </div>)}
                {tiers.length === 0 && <p className="text-muted">Tickets are not available yet.</p>}
              </div>
            </section>
            {hasAvailableTickets ? <CheckoutForm event={event} tiers={tiers} userEmail={user.email ?? ""} fullName={profile?.full_name ?? ""} settings={settings} /> : <div className={`border-2 bg-void p-5 ${tiers.length === 0 ? "border-pixel" : "border-arcade"}`}><p className={`font-display text-[9px] ${tiers.length === 0 ? "text-pixel" : "text-arcade"}`}>{tiers.length === 0 ? "TICKETS COMING SOON" : "SOLD OUT"}</p><p className="mt-3 text-sm text-muted">{tiers.length === 0 ? "Ticket tiers will be announced soon." : "All tickets for this event have been reserved or sold."}</p></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
