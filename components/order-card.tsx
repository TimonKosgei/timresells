"use client";

import { useEffect, useState } from "react";
import type { OrderRecord } from "@/lib/types";
import { kes, supportLinks } from "@/lib/utils";

const descriptions: Record<OrderRecord["status"], string> = {
  pending_verification: "Payment under review. We'll confirm and transfer your ticket shortly.",
  confirmed: "Payment confirmed! We are transferring your ticket. Please check your inbox (and spam folder).",
  transferred: "Ticket transferred! Accept the official transfer email to access your ticket.",
  rejected: "This payment could not be verified.",
};

export function OrderCard({ order, buyerName, buyerEmail, phone, whatsapp }: {
  order: OrderRecord;
  buyerName: string;
  buyerEmail: string;
  phone: string;
  whatsapp: string;
}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    return () => { window.clearInterval(timer); window.clearTimeout(initial); };
  }, []);
  const age = now - new Date(order.created_at).getTime();
  const overdue = age >= 10 * 60 * 1000;
  const eventTitle = order.ticket_tiers?.events?.title ?? "Event";
  const tierName = order.ticket_tiers?.name ?? "Ticket";
  const active = order.status === "pending_verification" || order.status === "confirmed";
  const supportText = `Hi, I'm ${buyerName} (${buyerEmail}). I need help with order ${order.id}: ${eventTitle}, ${tierName}, quantity ${order.quantity}, M-Pesa code ${order.mpesa_code || "not provided"}.`;
  const links = supportLinks(phone, whatsapp, supportText);
  const statusClass = order.status === "transferred" || order.status === "confirmed" ? "text-mint" : order.status === "rejected" ? "text-arcade" : "text-pixel";

  return <article className={`panel p-5 ${active && overdue ? "border-arcade" : ""}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs text-muted">{new Date(order.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</p><h2 className="mt-1 text-lg font-bold">{eventTitle}</h2><p className="text-sm text-muted">{tierName} · {order.quantity} ticket{order.quantity === 1 ? "" : "s"}</p></div>
      <div className="flex gap-2"><span className={`pixel-badge ${statusClass}`}>{order.status.replaceAll("_", " ")}</span>{active && overdue && <span className="pixel-badge bg-arcade text-white">OVER 10 MIN</span>}</div>
    </div>
    <div className="mt-4 border-t border-white/10 pt-4">
      <p className={`text-sm ${order.status === "rejected" ? "text-arcade" : "text-ink"}`}>{order.status === "confirmed" ? `Payment confirmed! We are transferring your ticket to ${order.recipient_name} (${order.recipient_email}). Please check your inbox (and spam folder).` : order.status === "transferred" ? `Ticket transferred to ${order.recipient_name} (${order.recipient_email})! Accept the official transfer email to access your ticket.` : descriptions[order.status]}</p>
      {order.status === "rejected" && order.rejection_reason && <p className="mt-2 text-sm text-muted">Reason: {order.rejection_reason}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"><span>Total: <strong>{kes(order.total_kes)}</strong></span><span className="text-muted">Recipient: {order.recipient_name} ({order.recipient_email})</span></div>
      {active && <div className="mt-4 border-t border-white/10 pt-4">
        <p className="mb-3 text-sm text-muted">If you haven&apos;t received a response within 10 minutes, please call or message us directly.</p>
        <div className="flex flex-wrap gap-3">
          {phone ? <a href={links.call} className={`border-2 px-4 py-2 font-bold ${overdue ? "border-arcade bg-arcade text-white" : "border-mint text-mint"}`}>Call Support Now</a> : <span className="text-sm text-muted">Call support number is not configured.</span>}
          {whatsapp ? <a href={links.whatsapp} target="_blank" rel="noreferrer" className="border-2 border-mint bg-mint px-4 py-2 font-bold text-void">Chat on WhatsApp</a> : <span className="text-sm text-muted">WhatsApp support is not configured.</span>}
        </div>
      </div>}
    </div>
  </article>;
}
