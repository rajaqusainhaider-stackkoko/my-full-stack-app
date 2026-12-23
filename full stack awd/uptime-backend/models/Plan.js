const mongoose = require("mongoose");

const planSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 }, // USD dollars
    icon: { type: String, default: "⚡" },
    badge: { type: String, default: "" },
    features: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Plan", planSchema);
