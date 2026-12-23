const mongoose = require("mongoose");

const checkLogSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
  status: { type: String, required: true },
  responseTime: { type: Number },
  checkedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("CheckLog", checkLogSchema);