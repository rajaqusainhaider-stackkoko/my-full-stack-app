const express = require("express");
const mongoose = require("mongoose");
const auth = require("../middleware/auth");
const Activity = require("../models/Activity");

const router = express.Router();
router.use(auth);

// Save one record (the extension calls this)
router.post("/", async (req, res) => {
  try {
    const { domain, title, startedAt, seconds } = req.body;
    if (!domain || !seconds) {
      return res.status(400).json({ message: "domain and seconds are required" });
    }
    const record = await Activity.create({
      user: req.userId,
      domain,
      title,
      startedAt: startedAt || new Date(),
      seconds,
    });
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Today's summary
router.get("/today", async (req, res) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const userId = new mongoose.Types.ObjectId(req.userId);

    const totals = await Activity.aggregate([
      { $match: { user: userId, startedAt: { $gte: start } } },
      { $group: { _id: "$domain", seconds: { $sum: "$seconds" }, visits: { $sum: 1 } } },
      { $sort: { seconds: -1 } },
    ]);

    const totalSeconds = totals.reduce((sum, t) => sum + t.seconds, 0);

    const recent = await Activity.find({ user: req.userId, startedAt: { $gte: start } })
      .sort({ startedAt: -1 })
      .limit(50);

    res.json({
      totalSeconds,
      sites: totals.map((t) => ({ domain: t._id, seconds: t.seconds, visits: t.visits })),
      recent,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete all my activity (privacy control)
router.delete("/", async (req, res) => {
  try {
    await Activity.deleteMany({ user: req.userId });
    res.json({ message: "All activity deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;