const express = require("express");
const Stripe = require("stripe");
const Plan = require("../models/Plan");
const auth = require("../middleware/auth");

const router = express.Router();

// Helper: calculate authoritative order items and total from MongoDB (never trust browser prices)
async function calculateOrderFromDB(cartItems) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    const err = new Error("Cart is empty");
    err.status = 400;
    throw err;
  }

  const verifiedItems = [];
  let total = 0;

  for (const item of cartItems) {
    const qty = Number(item.qty);
    if (!item._id || !Number.isInteger(qty) || qty < 1) {
      const err = new Error("Invalid cart item or quantity");
      err.status = 400;
      throw err;
    }

    const plan = await Plan.findById(item._id);
    if (!plan) {
      const err = new Error(`Plan not found: ${item._id}`);
      err.status = 404;
      throw err;
    }

    const lineTotal = plan.price * qty;
    total += lineTotal;
    verifiedItems.push({
      planId: plan._id,
      name: plan.name,
      price: plan.price,
      qty,
    });
  }

  return { verifiedItems, total: Number(total.toFixed(2)) };
}

// POST /api/payment/create-payment-intent
router.post("/create-payment-intent", auth, async (req, res) => {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey || !secretKey.startsWith("sk_") || secretKey.includes("your_secret_key_here")) {
      return res.status(500).json({
        message: "Stripe is not configured on the backend. Add STRIPE_SECRET_KEY=sk_test_... to d:\\uptime-backend\\.env and restart the server.",
      });
    }

    const stripe = new Stripe(secretKey);
    const { cartItems } = req.body;
    const { total } = await calculateOrderFromDB(cartItems);

    // Stripe requires amount in the smallest currency unit (dollars -> cents)
    const amountInCents = Math.round(total * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: "usd",
      payment_method_types: ["card"],
      metadata: {
        userId: String(req.userId),
      },
    });

    res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      total,
    });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || "Payment setup failed" });
  }
});

module.exports = router;
module.exports.calculateOrderFromDB = calculateOrderFromDB;
