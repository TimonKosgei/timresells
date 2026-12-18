import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { OrderRecord } from "@/lib/types";
import { OrderCard } from "@/components/order-card";

export const revalidate = 0;

export default async function MyOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/my-orders");
  const [{ data: orderData }, { data: profile }, { data: settings }] = await Promise.all([
    supabase.from("orders").select("*, ticket_tiers(name, events(title))").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.from("store_settings").select("admin_support_phone, admin_whatsapp_number").eq("id", 1).maybeSingle(),
  ]);
  const orders = (orderData ?? []) as OrderRecord[];
  return <section className="mx-auto max-w-4xl px-4 py-10">
    <p className="font-display text-[9px] text-pixel">PLAYER INVENTORY</p><h1 className="mt-3 text-3xl font-bold">My orders</h1>
    <p className="mt-2 text-sm text-muted">Track payment verification and official ticket transfers. Support is always available below an active order.</p>
    <div className="mt-7 space-y-4">{orders.map((order) => <OrderCard key={order.id} order={order} buyerName={profile?.full_name ?? "Customer"} buyerEmail={user.email ?? ""} phone={settings?.admin_support_phone ?? ""} whatsapp={settings?.admin_whatsapp_number ?? ""} />)}
      {orders.length === 0 && <div className="panel p-8 text-center text-muted">No orders yet. Your next great night is waiting.</div>}
    </div>
  </section>;
}
