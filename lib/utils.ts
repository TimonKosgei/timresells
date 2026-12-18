export function kes(value: number) {
  return `KES ${new Intl.NumberFormat("en-KE").format(value)}`;
}

export function stockLeft(tier: {
  stock_total: number;
  reserved_count: number;
  sold_count: number;
}) {
  return Math.max(0, tier.stock_total - tier.reserved_count - tier.sold_count);
}

export function supportLinks(phone: string, whatsapp: string, message: string) {
  const digits = (value: string) => value.replace(/\D/g, "");
  return {
    call: `tel:${digits(phone)}`,
    whatsapp: `https://wa.me/${digits(whatsapp)}?text=${encodeURIComponent(message)}`,
  };
}
