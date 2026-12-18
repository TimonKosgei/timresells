export type TicketTier = {
  id: string;
  event_id: string;
  name: string;
  price_kes: number;
  stock_total: number;
  reserved_count: number;
  sold_count: number;
};

export type EventRecord = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  venue: string;
  cover_image_url: string | null;
  active: boolean;
  ticket_tiers: TicketTier[];
};

export type OrderRecord = {
  id: string;
  user_id: string;
  buyer_full_name: string;
  buyer_email: string;
  buyer_phone: string;
  tier_id: string;
  quantity: number;
  unit_price_kes: number;
  total_kes: number;
  recipient_name: string;
  recipient_email: string;
  mpesa_message: string;
  mpesa_code: string | null;
  status: "pending_verification" | "confirmed" | "transferred" | "rejected";
  rejection_reason: string | null;
  created_at: string;
  ticket_tiers?: { name: string; events: { title: string } | null } | null;
};
