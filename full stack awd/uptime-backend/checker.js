const cron = require("node-cron");
const axios = require("axios");
const Monitor = require("./models/Monitor");
const CheckLog = require("./models/CheckLog");
const { sendDownAlert } = require("./mailer");

/* ------------------------------------------------------------------
   Counting semaphore: lets at most N website checks run at the same time.
   wait()   -> take a slot (or queue up if none is free)
   signal() -> give the slot back (or hand it to the next waiting check)
------------------------------------------------------------------- */
class Semaphore {
  constructor(count) {
    this.count = count;
    this.waiting = [];
  }
  async wait() {
    if (this.count > 0) {
      this.count--;
      return;
    }
    await new Promise((resolve) => this.waiting.push(resolve));
  }
  signal() {
    if (this.waiting.length > 0) {
      const next = this.waiting.shift();
      next(); // hand the slot straight to the next waiter
    } else {
      this.count++;
    }
  }
}

const pingSlots = new Semaphore(5); // counting semaphore, value 5
const beingChecked = new Set();     // per-monitor lock (set of locked monitor ids)
let cycleRunning = false;           // mutex for the whole checking cycle

async function checkMonitor(monitor) {
  const id = monitor._id.toString();

  // ---- per-monitor lock: only one check of the same monitor at a time ----
  if (beingChecked.has(id)) return;
  beingChecked.add(id);

  await pingSlots.wait(); // ---- semaphore wait() ----
  try {
    const start = Date.now();
    let status = "down";

    try {
      const res = await axios.get(monitor.url, {
        timeout: 10000,
        validateStatus: () => true,
      });
      status = res.status < 400 ? "up" : "down";
    } catch (err) {
      status = "down";
    }

    const responseTime = Date.now() - start;
    await CheckLog.create({ monitor: monitor._id, status, responseTime });

    const now = new Date();

    if (status === "down") {
      // ---- atomic compare-and-swap done by MongoDB ----
      // The update only happens if the status is NOT already "down".
      // Only the one caller that really changed it gets the old document back,
      // so only that caller sends the alert email (exactly once).
      const before = await Monitor.findOneAndUpdate(
        { _id: monitor._id, status: { $ne: "down" } },
        { status: "down", lastChecked: now }
      );

      if (!before) {
        await Monitor.updateOne({ _id: monitor._id }, { lastChecked: now });
      } else if (monitor.user?.email) {
        await sendDownAlert(monitor.user.email, monitor);
      }
    } else {
      await Monitor.updateOne(
        { _id: monitor._id },
        { status: "up", lastChecked: now }
      );
    }

    console.log(`Checked ${monitor.url} -> ${status} (${responseTime}ms)`);
  } finally {
    pingSlots.signal();      // ---- semaphore signal() ----
    beingChecked.delete(id); // ---- release the per-monitor lock ----
  }
}

function startChecker() {
  cron.schedule("* * * * *", async () => {
    // ---- mutex: skip this tick if the previous cycle is still running ----
    // No "await" between the check and the set, so in Node this is atomic.
    if (cycleRunning) {
      console.log("Previous cycle still running - skipping this tick");
      return;
    }
    cycleRunning = true;

    try {
      const monitors = await Monitor.find().populate("user");
      const due = monitors.filter((m) => {
        if (!m.lastChecked) return true;
        const minutesPassed = (Date.now() - m.lastChecked.getTime()) / 60000;
        return minutesPassed >= m.interval - 0.1;
      });
      await Promise.all(due.map(checkMonitor));
    } catch (err) {
      console.log("Checker error:", err.message);
    } finally {
      cycleRunning = false; // release the mutex
    }
  });

  console.log("Checker started");
}

module.exports = startChecker;