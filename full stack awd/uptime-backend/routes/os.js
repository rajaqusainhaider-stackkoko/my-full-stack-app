const express = require("express");
const auth = require("../middleware/auth");
const Monitor = require("../models/Monitor");
const scheduler = require("../oslab/scheduler");
const { runRaceDemo } = require("../oslab/raceDemo");
const { engine } = require("../oslab/engine");

const router = express.Router();
router.use(auth);

// Jobs for the scheduler: the user's monitors, or a sample workload if there are none
async function loadJobs(userId, useSample) {
  if (!useSample) {
    const monitors = await Monitor.find({ user: userId });
    if (monitors.length > 0) {
      return {
        source: "your monitors",
        jobs: monitors.map((m) => ({
          id: String(m._id),
          name: m.name,
          arrival: 0,
          burst: m.avgResponse || 1000,
          priority: m.priority || 2,
        })),
      };
    }
  }
  return { source: "sample workload", jobs: scheduler.sampleJobs() };
}

router.get("/algorithms", (req, res) => {
  res.json(scheduler.ALGORITHMS);
});

// One algorithm
router.get("/schedule", async (req, res) => {
  try {
    const algo = req.query.algo || "fcfs";
    const quantum = Number(req.query.quantum) || 500;
    const { source, jobs } = await loadJobs(req.userId, req.query.sample === "1");
    res.json({ source, quantum, ...scheduler.run(algo, jobs, quantum) });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// All four algorithms side by side
router.get("/compare", async (req, res) => {
  try {
    const quantum = Number(req.query.quantum) || 500;
    const { source, jobs } = await loadJobs(req.userId, req.query.sample === "1");
    const results = scheduler.ALGORITHMS.map((a) => scheduler.run(a.key, jobs, quantum));
    res.json({ source, quantum, results });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Race condition demo: threads with and without a mutex
router.get("/race", async (req, res) => {
  try {
    const threads = Math.min(Math.max(Number(req.query.threads) || 4, 2), 8);
    const iterations = Math.min(Math.max(Number(req.query.iterations) || 100000, 1000), 500000);
    res.json(await runRaceDemo({ threads, iterations }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Thread pool and semaphore state
router.get("/status", (req, res) => {
  res.json(engine.status());
});

module.exports = router;
