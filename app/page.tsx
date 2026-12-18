import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { EventRecord } from "@/lib/types";
import { kes, stockLeft } from "@/lib/utils";

export const revalidate = 0;

export default async function HomePage() {
  let events: EventRecord[] = [];
  let loadError = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("events").select("*, ticket_tiers(*)")
      .eq("active", true).order("starts_at", { ascending: true });
    if (error) throw error;
    events = (data ?? []) as EventRecord[];
  } catch {
    loadError = true;
  }

  const featured = events[0];
  const featuredTiers = featured?.ticket_tiers ?? [];
  const featuredStock = featuredTiers.reduce((sum, tier) => sum + stockLeft(tier), 0);
  const featuredPrice = featuredTiers.length ? Math.min(...featuredTiers.map((tier) => tier.price_kes)) : null;
  const featuredSoldOut = featuredTiers.length > 0 && featuredStock === 0;

  return (
    <>
      <section className="hero-crt border-b-2 border-pixel/50 bg-[radial-gradient(ellipse_at_68%_30%,_#25294a,_#0D0E1B_65%)]">
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[1.05fr_.95fr] lg:gap-14 lg:py-20">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 border-2 border-mint/50 bg-void/80 px-3 py-2 font-display text-[8px] text-mint sm:text-[9px]">
              <span className="h-2 w-2 animate-pulse bg-mint" /> YOUR NIGHT STARTS HERE
            </p>
            <h1 className="max-w-3xl font-display text-[20px] leading-[1.8] sm:text-3xl sm:leading-[1.8] xl:text-4xl">
              MAKE PLANS.<br />MAKE MEMORIES.<br /><span className="text-blaze">GET IN.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
              Find your next live show, big game or unforgettable night out. Pay with M-Pesa, then get your ticket through the official transfer platform.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a href="#events" className="arcade-button">Find your event <span aria-hidden="true" className="ml-2">↘</span></a>
              <span className="text-sm text-muted">Real tickets. Real people. No guesswork.</span>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-xs font-bold uppercase tracking-wider text-ink/80">
              <span><span className="mr-2 text-mint">01</span> M-Pesa checkout</span>
              <span><span className="mr-2 text-pixel">02</span> Official transfer</span>
              <span><span className="mr-2 text-blaze">03</span> You&apos;re in</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
            <div className="absolute -left-3 top-8 z-20 hidden -rotate-6 border-2 border-blaze bg-blaze px-3 py-2 font-display text-[8px] text-white shadow-arcade sm:block">MAKE IT A NIGHT</div>
            <div className="relative aspect-[4/4.3] overflow-hidden border-2 border-pixel/70 bg-[radial-gradient(ellipse_at_50%_30%,_#ff4d00_0%,_#70265f_30%,_#171a30_65%,_#0d0e1b_100%)] shadow-[8px_8px_0px_#000] sm:aspect-[4/3.5]">
              {featured?.cover_image_url && <Image src={featured.cover_image_url} alt="" fill unoptimized sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-t from-void via-void/35 to-void/10" />
              <div className="absolute left-5 top-5 flex items-center gap-2 border-2 border-white/60 bg-void/75 px-3 py-2 font-display text-[8px] text-white backdrop-blur-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-arcade" /> LIVE EXPERIENCES
              </div>
              {!featured?.cover_image_url && (
                <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                  <div className="relative h-44 w-44 rotate-[-12deg] border-[3px] border-white/20 sm:h-56 sm:w-56">
                    <div className="absolute inset-3 border-2 border-dashed border-white/30" />
                    <span className="absolute inset-0 flex items-center justify-center font-display text-4xl text-white/20 sm:text-5xl">TR</span>
                    <span className="absolute -right-4 top-1/2 -translate-y-1/2 bg-void px-2 py-4 font-display text-[8px] text-pixel">ADMIT ONE</span>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
                <p className="font-display text-[8px] text-mint">UP NEXT / YOUR CITY</p>
                {featured ? <>
                  <h2 className="mt-3 max-w-lg text-2xl font-bold leading-tight text-white sm:text-3xl">{featured.title}</h2>
                  <p className="mt-2 text-sm text-white/75">{new Date(featured.starts_at).toLocaleDateString("en-KE", { dateStyle: "long" })} <span className="mx-1 text-blaze">/</span> {featured.venue}</p>
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/25 pt-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">{featuredSoldOut ? "Ticket status" : "Tickets from"}</p>
                      <p className={`mt-1 font-display text-[9px] ${featuredStock > 0 ? "text-blaze" : featuredSoldOut ? "text-arcade" : "text-pixel"}`}>{featuredTiers.length === 0 ? "COMING SOON" : featuredSoldOut ? "SOLD OUT" : kes(featuredPrice ?? 0)}</p>
                    </div>
                    {featuredStock > 0 && <Link href={`/events/${featured.id}`} className="arcade-button !px-4 !py-2 text-sm">Get tickets</Link>}
                  </div>
                </> : <div className="mt-3"><h2 className="font-display text-base leading-[1.8] text-white sm:text-xl">THE NEXT GREAT NIGHT IS WAITING</h2><p className="mt-2 text-sm text-white/75">Fresh events are on the way. Check back soon.</p></div>}
              </div>
            </div>
            <div className="absolute -bottom-4 -right-3 -z-10 h-full w-full border-2 border-blaze/60" />
          </div>
        </div>
      </section>

      <section id="events" className="mx-auto max-w-7xl scroll-mt-6 px-4 py-14 sm:py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="font-display text-[8px] text-pixel sm:text-[9px]">PICK YOUR NEXT MEMORY</p><h2 className="mt-3 font-display text-sm leading-7 sm:text-lg">UPCOMING EVENTS</h2></div>
          <p className="max-w-sm text-sm leading-6 text-muted">Good nights don&apos;t book themselves. Find your event and lock in your tickets.</p>
        </div>
        {loadError ? <div className="panel p-6 text-muted">Events are temporarily unavailable. Please try again shortly.</div> :
          events.length === 0 ? <div className="panel p-8 text-center text-muted">No events are listed right now. Check back soon.</div> :
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const tiers = event.ticket_tiers ?? [];
              const available = tiers.reduce((sum, tier) => sum + stockLeft(tier), 0);
              const minPrice = tiers.length ? Math.min(...tiers.map((tier) => tier.price_kes)) : 0;
              return (
                <article key={event.id} className="panel group overflow-hidden transition-transform duration-200 hover:-translate-y-1">
                  <div className="relative h-52 overflow-hidden bg-[linear-gradient(135deg,#25294a,#171a30)]">
                    {event.cover_image_url && <Image src={event.cover_image_url} alt="" fill unoptimized sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
                    <div className="absolute inset-0 bg-gradient-to-t from-void/80 via-transparent to-transparent" />
                    <span className={`pixel-badge absolute right-3 top-3 ${tiers.length === 0 ? "bg-void text-pixel" : available === 0 || available < 10 ? "bg-arcade text-white" : "bg-void text-mint"}`}>{tiers.length === 0 ? "COMING SOON" : available === 0 ? "SOLD OUT" : available < 10 ? `ONLY ${available} LEFT` : `${available} AVAILABLE`}</span>
                    <span className="absolute bottom-3 left-4 font-display text-[8px] text-white/80">{new Date(event.starts_at).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" }).toUpperCase()}</span>
                  </div>
                  <div className="p-5">
                    <h3 className="text-xl font-bold">{event.title}</h3>
                    <p className="mt-1 text-sm text-muted">{event.venue}</p>
                    <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                      <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Tickets from</p><p className="mt-1 font-display text-[9px] text-ink">{tiers.length ? kes(minPrice) : "COMING SOON"}</p></div>
                      <Link href={`/events/${event.id}`} className="arcade-button !px-3 !py-2 text-sm">{available > 0 ? "Get tickets" : "Event info"}</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>}
      </section>

      <section className="border-y-2 border-pixel/30 bg-surface/70">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-14">
          <div className="mb-7"><p className="font-display text-[8px] text-mint">EASY AS 1-2-3</p><h2 className="mt-3 text-2xl font-bold">From “I&apos;m going” to “I&apos;m in.”</h2></div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["01", "Choose your event", "Pick your night and ticket tier. Add your name and email—or send the ticket to someone else."],
              ["02", "Pay with M-Pesa", "Send payment using the details at checkout, then paste in the confirmation message."],
              ["03", "Accept your transfer", "We verify your order and send the ticket through the official ticketing platform."],
            ].map(([step, title, copy]) => <article key={step} className="border-2 border-white/10 bg-void p-5">
              <span className="font-display text-[9px] text-blaze">{step} / HOW TO GO</span><h3 className="mt-3 text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted">{copy}</p>
            </article>)}
          </div>
          <p className="mt-6 text-xs text-muted">Every ticket is transferred by a real person. No automated payment gateway or surprise checkout fees.</p>
        </div>
      </section>
    </>
  );
}
