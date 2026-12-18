"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function Header() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    import("@/lib/supabase/client").then(({ createClient }) => {
      const supabase = createClient();
      supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        setSignedIn(Boolean(session?.user));
      });
      return () => listener.subscription.unsubscribe();
    });
  }, []);

  return (
    <header className="border-b-2 border-pixel/50 bg-void">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="font-display text-[10px] leading-5 text-pixel sm:text-xs">TIM<br className="sm:hidden" /> RESELLS</Link>
        <div className="flex items-center gap-4 text-sm font-bold">
          {signedIn ? <Link href="/my-orders" className="hover:text-mint">My orders</Link> : <Link href="/login" className="hover:text-mint">Log in</Link>}
          <Link href="/#events" className="arcade-button !px-3 !py-2 text-xs">Find tickets</Link>
        </div>
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t-2 border-pixel/30 px-4 py-8 text-center text-sm text-muted">
      <p className="mb-3">Official ticket transfers. Human support. No surprises.</p>
      <div className="flex justify-center gap-6"><Link href="/terms" className="hover:text-pixel">Terms of Service</Link><Link href="/privacy" className="hover:text-pixel">Privacy Policy</Link></div>
    </footer>
  );
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(!localStorage.getItem("pixel-cookie-choice")), 0);
    return () => window.clearTimeout(timer);
  }, []);
  function choose(value: "all" | "essential") {
    localStorage.setItem("pixel-cookie-choice", value);
    setVisible(false);
  }
  if (!visible) return null;
  return (
    <aside className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl border-2 border-pixel bg-surface p-4 shadow-arcade sm:flex sm:items-center sm:justify-between sm:gap-4">
      <p className="mb-3 text-sm text-ink sm:mb-0">We use essential cookies to keep you logged in and improve your experience. <Link className="text-pixel underline" href="/privacy">Privacy</Link></p>
      <div className="flex shrink-0 gap-2">
        <button onClick={() => choose("essential")} className="border-2 border-pixel px-3 py-2 text-xs font-bold hover:bg-pixel/10">Essential Only</button>
        <button onClick={() => choose("all")} className="border-2 border-mint bg-mint px-3 py-2 text-xs font-bold text-void hover:brightness-110">Accept All</button>
      </div>
    </aside>
  );
}
