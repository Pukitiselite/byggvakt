const billing = require("./_billing");

// GET /api/promo – public: is the campaign running, and how many places are left?
// Numbers come straight from the Stripe coupon, so what the page shows is true.
let cache = { at: 0, body: null };

module.exports = async function handler(req, res, deps = {}) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  res.setHeader("Cache-Control", "public, max-age=60");
  if (cache.body && Date.now() - cache.at < 60000 && !deps.stripe) return res.status(200).json(cache.body);
  let body = { active: false };
  try {
    const stripe = deps.stripe || billing.getStripe();
    const p = await billing.activePromo(stripe);
    if (p && p.amount_off && p.currency === "nok") {
      body = {
        active: true,
        price_now: Math.round((24500 - p.amount_off) / 100),
        price_after: 245,
        months: p.duration_in_months,
        until: p.redeem_by ? new Date(p.redeem_by * 1000).toISOString() : null,
        left: p.max_redemptions ? Math.max(0, p.max_redemptions - p.times_redeemed) : null,
        total: p.max_redemptions
      };
    }
  } catch (err) {
    billing.log("warn", "promo.endpoint_failed", { detail: err.message });
  }
  cache = { at: Date.now(), body };
  return res.status(200).json(body);
};
