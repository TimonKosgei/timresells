"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "signup" | "login" | "admin";

export function AuthForm({ mode, next = "/" }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const supabase = createClient();
    if (mode === "signup") {
      const { error: authError } = await supabase.auth.signUp({
        email, password, options: { data: { full_name: fullName, phone } },
      });
      if (authError) setError(authError.message);
      else setNotice("Check your email to confirm your account, then log in.");
      setBusy(false); return;
    }

    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) { setError(authError.message); setBusy(false); return; }
    if (mode === "admin") {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
      if (profile?.role !== "admin") {
        await supabase.auth.signOut();
        setError("This account does not have administrator access.");
        setBusy(false); return;
      }
    }
    const destination = next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/my-orders";
    router.replace(mode === "admin" ? "/admin" : destination);
    router.refresh();
  }

  const isSignup = mode === "signup";
  return <form onSubmit={submit} className="panel mx-auto w-full max-w-md space-y-5 p-5 sm:p-7">
    <div><p className="font-display text-[9px] text-pixel">{mode === "admin" ? "OPERATOR ACCESS" : "PLAYER ACCOUNT"}</p><h1 className="mt-3 text-2xl font-bold">{isSignup ? "Create your account" : mode === "admin" ? "Admin login" : "Welcome back"}</h1></div>
    {isSignup && <><div><label htmlFor="full-name">Full name</label><input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} minLength={2} autoComplete="name" required /></div><div><label htmlFor="phone">Phone number</label><input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required /></div></>}
    <div><label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
    <div><label htmlFor="password">Password</label><input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isSignup ? "new-password" : "current-password"} minLength={8} required /></div>
    {isSignup && <label className="flex items-start gap-3 text-sm font-normal"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#00F5A0]" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required /><span>I agree to the <Link className="text-pixel underline" href="/terms">Terms of Service</Link> and <Link className="text-pixel underline" href="/privacy">Privacy Policy</Link>.</span></label>}
    {error && <p role="alert" className="border border-arcade bg-arcade/10 p-3 text-sm text-arcade">{error}</p>}
    {notice && <p role="status" className="border border-mint bg-mint/10 p-3 text-sm text-mint">{notice}</p>}
    <button className="arcade-button w-full" disabled={busy || (isSignup && !agreed)}>{busy ? "One moment..." : isSignup ? "Create account" : "Log in"}</button>
    {mode !== "admin" && <div className="flex flex-wrap justify-between gap-2 text-sm"><Link href={isSignup ? "/login" : "/signup"} className="text-pixel underline">{isSignup ? "Already have an account?" : "Create account"}</Link>{!isSignup && <Link href="/forgot-password" className="text-muted underline">Forgot password?</Link>}</div>}
  </form>;
}
