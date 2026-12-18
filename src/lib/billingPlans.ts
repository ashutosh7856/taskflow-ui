export const offers = [
  {
    plan: "free",
    name: "Free",
    price: 0,
    yearlyPrice: 0,
    line: "Try it with your next client",
    features: [
      "1 client project page",
      "3 priced extras a month",
      "3 invoices a month",
      "Approvals with pinned feedback on designs",
      "Client file uploads · 250 MB storage",
      "Revision rounds the client can see",
      "3 boards · AI project planner",
      "10 AI actions / month",
    ],
  },
  {
    plan: "pro",
    name: "Pro",
    price: 19,
    yearlyPrice: 190,
    line: "For freelancers with several clients",
    features: [
      "Unlimited client project pages",
      "Unlimited priced extras and invoices",
      "Your logo, name & colors",
      "Reminders for unanswered prices and approvals",
      "AI weekly client updates, sent from Danto",
      "10 GB file storage · 50 MB per file",
      "3 teammates · unlimited boards",
      "300 AI actions / month",
    ],
  },
  {
    plan: "business",
    name: "Team",
    price: 49,
    yearlyPrice: 490,
    line: "For studios and small agencies",
    features: [
      "Everything in Pro",
      "White-label portals (no Danto badge)",
      "10 teammates across all workspaces",
      "Workspace Pulse: every client at a glance",
      "50 GB file storage",
      "1,500 AI actions / month",
      "Priority support",
    ],
  },
] as const;

export type BillingInterval = "month" | "year";

/** Price shown per month for the chosen interval (yearly is billed upfront). */
export function displayPrice(
  offer: { price: number; yearlyPrice: number },
  interval: BillingInterval,
) {
  if (!offer.price) return { amount: 0, suffix: "forever", note: "" };
  if (interval === "year") {
    const monthly = offer.yearlyPrice / 12;
    return {
      amount: Number.isInteger(monthly) ? monthly : Number(monthly.toFixed(2)),
      suffix: "/ month",
      note: `$${offer.yearlyPrice} billed yearly · save $${offer.price * 12 - offer.yearlyPrice}`,
    };
  }
  return { amount: offer.price, suffix: "/ month", note: "Billed monthly" };
}
