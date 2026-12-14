const METRO_PREFIX = ['110', '400', '560', '600', '700', '500', '411', '380'];

export interface DeliveryEstimate {
  days: number;
  dateLabel: string;
  zone: 'Metro' | 'Rest of India';
}

/** Demo estimate based on pincode prefix; replace with a real courier API when available. */
export function estimateDelivery(pincode: string): DeliveryEstimate | null {
  if (!/^[1-9]\d{5}$/.test(pincode)) return null;
  const metro = METRO_PREFIX.some((p) => pincode.startsWith(p));
  const days = metro ? 2 : 4;
  const d = new Date();
  d.setDate(d.getDate() + days);
  return {
    days,
    zone: metro ? 'Metro' : 'Rest of India',
    dateLabel: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
  };
}
