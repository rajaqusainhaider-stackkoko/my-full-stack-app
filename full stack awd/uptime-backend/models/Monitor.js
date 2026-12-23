const mongoose = require("mongoose");

const monitorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  url: { type: String, required: true },
  interval: { type: Number, default: 5 },
  status: { type: String, default: "pending" },
    lastChecked: { type: Date },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

module.exports = mongoose.model("Monitor", monitorSchema);