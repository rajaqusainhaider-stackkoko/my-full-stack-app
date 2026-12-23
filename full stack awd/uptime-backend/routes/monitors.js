const express = require("express");
const auth = require("../middleware/auth");
const Monitor = require("../models/Monitor");
const CheckLog = require("../models/CheckLog");

const router = express.Router();
router.use(auth);

// Add monitor
router.post("/", async (req, res) => {
  try {
    const { name, url, interval } = req.body;
    const monitor = await Monitor.create({ name, url, interval, user: req.userId });
    res.status(201).json(monitor);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// List my monitors
router.get("/", async (req, res) => {
  try {
    const monitors = await Monitor.find({ user: req.userId }).sort({ createdAt: -1 });
    res.json(monitors);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get one monitor with its check history
router.get("/:id", async (req, res) => {
  try {
    const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
    if (!monitor) return res.status(404).json({ message: "Monitor not found" });

    const logs = await CheckLog.find({ monitor: monitor._id }).sort({ checkedAt: -1 }).limit(50);
    res.json({ monitor, logs });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Edit monitor
router.put("/:id", async (req, res) => {
  try {
    const monitor = await Monitor.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true }
    );
    if (!monitor) return res.status(404).json({ message: "Monitor not found" });
    res.json(monitor);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete monitor
router.delete("/:id", async (req, res) => {
  try {
    const monitor = await Monitor.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!monitor) return res.status(404).json({ message: "Monitor not found" });
    await CheckLog.deleteMany({ monitor: monitor._id });
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;