export function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
  }).format(amount);
}

/** "$450", or "$450.50" when there are cents. */
export function formatCents(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
}

/** "$630", or "$630 + €200" when a project mixes currencies. */
export function totalsByCurrency(
  items: Array<{ amountCents: number; currency: string }>,
) {
  const totals = new Map<string, number>();
  for (const item of items)
    totals.set(
      item.currency,
      (totals.get(item.currency) || 0) + item.amountCents,
    );
  return [...totals]
    .map(([currency, cents]) => formatCents(cents, currency))
    .join(" + ");
}
