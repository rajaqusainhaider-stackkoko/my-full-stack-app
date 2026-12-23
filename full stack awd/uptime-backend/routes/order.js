const express = require("express");
const Stripe = require("stripe");
const Order = require("../models/Order");
const User = require("../models/User");
const auth = require("../middleware/auth");
const { sendEmail } = require("../mailer");
const { calculateOrderFromDB } = require("./payment");

const router = express.Router();

// Escape user-provided text before inserting into HTML emails
function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// POST /api/order/confirm - save paid order and send confirmation emails to user & admin
router.post("/confirm", auth, async (req, res) => {
  try {
    const { cartItems, paymentIntentId } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({ message: "Missing paymentIntentId" });
    }

    const user = await User.findById(req.userId).select("name email");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Avoid duplicate orders if the frontend retries confirmation
    const existing = await Order.findOne({ paymentIntentId });
    if (existing) {
      return res.status(200).json({ message: "Order already confirmed", order: existing });
    }

    // Verify with Stripe that this PaymentIntent actually succeeded and belongs to this user
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (secretKey && secretKey.startsWith("sk_") && !secretKey.includes("your_secret_key_here")) {
      const stripe = new Stripe(secretKey);
      const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
      if (intent.status !== "succeeded") {
        return res.status(400).json({ message: `Payment not completed (status: ${intent.status})` });
      }
      if (intent.metadata?.userId && intent.metadata.userId !== String(req.userId)) {
        return res.status(403).json({ message: "Payment does not belong to this user" });
      }
    }

    const { verifiedItems, total } = await calculateOrderFromDB(cartItems);

    const order = await Order.create({
      user: user._id,
      items: verifiedItems,
      total,
      currency: "usd",
      paymentIntentId,
      status: "paid",
    });

    // Build confirmation email HTML using item.qty (fixing the Lecture 29/30 NaN bug)
    const itemsHtml = verifiedItems
      .map(
        (item) =>
          `<li>${escapeHtml(item.name)} &times; ${item.qty} &mdash; $${(item.price * item.qty).toFixed(2)}</li>`
      )
      .join("");

    const userHtml = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>Hello ${escapeHtml(user.name)},</h2>
        <p>Thank you for your purchase on <strong>Uptime Monitor</strong>! Your order is confirmed.</p>
        <ul>${itemsHtml}</ul>
        <h3>Total: $${total.toFixed(2)} USD</h3>
        <p style="color:#64748b; font-size:12px;">Order ID: ${order._id}<br/>Payment Ref: ${escapeHtml(paymentIntentId)}</p>
      </div>
    `;

    const adminHtml = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>New Order Received</h2>
        <p><strong>Customer:</strong> ${escapeHtml(user.name)} (${escapeHtml(user.email)})</p>
        <ul>${itemsHtml}</ul>
        <h3>Total: $${total.toFixed(2)} USD</h3>
        <p style="color:#64748b; font-size:12px;">Order ID: ${order._id}<br/>Payment Ref: ${escapeHtml(paymentIntentId)}</p>
      </div>
    `;

    const userEmailSent = await sendEmail(
      user.email,
      "Order Confirmation - Uptime Monitor",
      userHtml
    );

    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
    const adminEmailSent = adminEmail
      ? await sendEmail(adminEmail, "New Order Received - Uptime Monitor", adminHtml)
      : false;

    res.status(201).json({
      message: "Order confirmed",
      order,
      emails: { userEmailSent, adminEmailSent },
    });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || "Could not confirm order" });
  }
});

// GET /api/order/my-orders - list logged-in user's past orders
router.get("/my-orders", auth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.userId }).sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
