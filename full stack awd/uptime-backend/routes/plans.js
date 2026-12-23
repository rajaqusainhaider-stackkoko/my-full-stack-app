const express = require("express");
const Plan = require("../models/Plan");

const router = express.Router();

const DEFAULT_PLANS = [
  {
    slug: "extra-monitors-pack",
    name: "Extra Monitors Pack",
    description: "Add 25 additional website & API endpoint monitors to your dashboard.",
    price: 9,
    icon: "📡",
    badge: "Popular",
    features: ["+25 website monitors", "HTTP/HTTPS status checks", "Full check history"],
  },
  {
    slug: "fast-checks-addon",
    name: "1-Minute Fast Checks",
    description: "Detect downtime faster with high-frequency 1-minute ping intervals.",
    price: 12,
    icon: "⚡",
    badge: "Fast",
    features: ["60-second check interval", "Lower alert latency", "Response time tracking"],
  },
  {
    slug: "ssl-expiry-watch",
    name: "SSL Expiry Watch",
    description: "Get alerted automatically 30, 14, and 7 days before SSL certificates expire.",
    price: 7,
    icon: "🔒",
    badge: "Security",
    features: ["Daily SSL scan", "Expiry reminders", "Chain validity check"],
  },
  {
    slug: "instant-email-alerts",
    name: "Priority Alert Pack",
    description: "Send instant downtime and recovery emails to up to 10 team members.",
    price: 15,
    icon: "🔔",
    badge: "Team",
    features: ["Up to 10 recipients", "Down & recovery alerts", "Detailed outage timestamps"],
  },
  {
    slug: "public-status-page",
    name: "Public Status Page",
    description: "Share a clean uptime status page with your customers and stakeholders.",
    price: 19,
    icon: "🌐",
    badge: "Pro",
    features: ["Live status overview", "90-day uptime strip", "Incident history log"],
  },
  {
    slug: "extended-log-retention",
    name: "1-Year Log Retention",
    description: "Keep all your check logs, response times, and incident records for 12 months.",
    price: 14,
    icon: "📊",
    badge: "Analytics",
    features: ["365-day log storage", "Historical trend review", "Audit-ready records"],
  },
];

// GET /api/plans - returns all available Uptime Monitor add-on plans (seeds defaults if empty)
router.get("/", async (req, res) => {
  try {
    const count = await Plan.countDocuments();
    if (count === 0) {
      await Plan.insertMany(DEFAULT_PLANS);
    }
    const plans = await Plan.find().sort({ price: 1 });
    res.status(200).json(plans);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
