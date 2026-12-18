"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const { error: resetError } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (resetError) setError(resetError.message); else setSent(true);
    setBusy(false);
  }
  return <div className="px-4 py-12"><form onSubmit={submit} className="panel mx-auto max-w-md space-y-5 p-6">
    <h1 className="text-2xl font-bold">Reset your password</h1>
    {sent ? <p className="text-mint">If an account exists for that email, a reset link is on its way.</p> : <>
      <div><label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
      {error && <p role="alert" className="text-arcade">{error}</p>}
      <button className="arcade-button w-full" disabled={busy}>{busy ? "Sending..." : "Send reset link"}</button>
    </>}
    <Link href="/login" className="block text-sm text-pixel underline">Back to login</Link>
  </form></div>;
}
