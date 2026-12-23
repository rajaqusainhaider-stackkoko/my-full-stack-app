const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  domain: { type: String, required: true },
  title: { type: String },
  startedAt: { type: Date, required: true },
  seconds: { type: Number, required: true },
}, { timestamps: true });

module.exports = mongoose.model("Activity", activitySchema);