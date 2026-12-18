"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const { error: updateError } = await createClient().auth.updateUser({ password });
    if (updateError) setError(updateError.message);
    else { setMessage("Password updated. You can now sign in."); setTimeout(() => router.replace("/login"), 1200); }
    setBusy(false);
  }
  return <div className="px-4 py-12"><form onSubmit={submit} className="panel mx-auto max-w-md space-y-5 p-6">
    <h1 className="text-2xl font-bold">Choose a new password</h1>
    <div><label htmlFor="password">New password</label><input id="password" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
    {error && <p role="alert" className="text-arcade">{error}</p>}{message && <p role="status" className="text-mint">{message}</p>}
    <button className="arcade-button w-full" disabled={busy}>{busy ? "Updating..." : "Update password"}</button>
  </form></div>;
}
