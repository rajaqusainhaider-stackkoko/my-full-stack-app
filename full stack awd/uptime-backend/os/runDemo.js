// d:\uptime-backend\os\runDemo.js
// Standalone OS Concepts Demo for Uptime Monitor (works offline, zero DB needed)
// Run: node os/runDemo.js

const path = require("path");
const { Worker } = require("worker_threads");
const { Semaphore, KeyedMutex, UptimeStateMonitor } = require("./syncPrimitives");
const {
  scheduleFCFS,
  scheduleSJF,
  schedulePriority,
  scheduleRoundRobin,
  printScheduleResult,
} = require("./scheduler");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// 1. Reproduce RACE CONDITION (UNSYNCHRONIZED checker.js scenario)
// ---------------------------------------------------------------------------
async function demoRaceCondition() {
  console.log("\n============================================================");
  console.log("1. RACE CONDITION DEMO (WITHOUT MUTEX / MONITOR)");
  console.log("============================================================");

  const sharedMonitor = { id: "m1", name: "University Portal", status: "up", checks: 0 };
  let alertsSent = 0;

  async function unsafeCheck(workerName, networkDelayMs) {
    // Both workers read shared state BEFORE awaiting network response
    const previousStatus = sharedMonitor.status;
    console.log(`  [${workerName}] Read previousStatus = "${previousStatus}"`);

    await delay(networkDelayMs); // simulates axios.get() taking time
    const newStatus = "down";

    // Both write back and decide to send email using STALE previousStatus!
    sharedMonitor.status = newStatus;
    sharedMonitor.checks += 1;

    if (newStatus === "down" && previousStatus !== "down") {
      alertsSent += 1;
      console.log(`  [${workerName}] >>> SENT DOWN ALERT EMAIL #${alertsSent} for ${sharedMonitor.name}`);
    }
  }

  // Two overlapping cron/manual checks start close together
  await Promise.all([unsafeCheck("Worker-A", 80), unsafeCheck("Worker-B", 60)]);

  console.log(`  RESULT: Total alerts sent = ${alertsSent} (BUG! Expected 1, duplicate email sent!)`);
}

// ---------------------------------------------------------------------------
// 2. Fix with MONITOR + MUTEX (safe critical section)
// ---------------------------------------------------------------------------
async function demoFixedWithMonitor() {
  console.log("\n============================================================");
  console.log("2. SYNCHRONIZED DEMO (MONITOR + MUTEX PROTECTING CRITICAL SECTION)");
  console.log("============================================================");

  const stateMonitor = new UptimeStateMonitor();
  stateMonitor.register("m1", "University Portal", "up");
  const perMonitorMutex = new KeyedMutex();

  async function safeCheck(workerName, networkDelayMs) {
    // Network check happens outside the lock (fast & non-blocking),
    // OR per-monitor mutex guarantees two checks for the same site never overlap.
    await perMonitorMutex.runLocked("m1", async () => {
      const before = stateMonitor.getSnapshot("m1");
      console.log(`  [${workerName}] Acquired lock | previousStatus = "${before.status}"`);

      await delay(networkDelayMs); // simulated check
      const newStatus = "down";

      const result = await stateMonitor.recordCheck(
        "m1",
        newStatus,
        workerName,
        async (record, who) => {
          console.log(`  [${who}] >>> SENT DOWN ALERT EMAIL #1 for ${record.name}`);
        }
      );

      if (!result.shouldAlert) {
        console.log(`  [${workerName}] Saw status already "${result.previousStatus}" -> No duplicate email!`);
      }
    });
  }

  await Promise.all([safeCheck("Worker-A", 80), safeCheck("Worker-B", 60)]);

  const alerts = stateMonitor.getAlertsSent();
  console.log(`  RESULT: Total alerts sent = ${alerts.length} (SAFE! Race condition eliminated!)`);
}

// ---------------------------------------------------------------------------
// 3. Counting SEMAPHORE (limits concurrent HTTP checks to max = 3)
// ---------------------------------------------------------------------------
async function demoSemaphore() {
  console.log("\n============================================================");
  console.log("3. COUNTING SEMAPHORE DEMO (MAX 3 CONCURRENT WEBSITE CHECKS)");
  console.log("============================================================");

  const MAX_CONCURRENT = 3;
  const sem = new Semaphore(MAX_CONCURRENT);
  const sites = ["Site-1", "Site-2", "Site-3", "Site-4", "Site-5", "Site-6"];

  await Promise.all(
    sites.map(async (site, idx) => {
      await delay(idx * 10); // slight stagger so ENTER logs clearly show 1/3 -> 2/3 -> 3/3
      return sem.runExclusive(async () => {
        console.log(`  [${site}] ENTER pool (active: ${sem.inUse}/${MAX_CONCURRENT})`);
        await delay(90 + (idx % 2) * 30);
        console.log(`  [${site}] EXIT  pool`);
      });
    })
  );

  console.log(`  RESULT: Peak concurrent checks = ${sem.peakInUse}/${MAX_CONCURRENT} (Never exceeded limit!)`);
}

// ---------------------------------------------------------------------------
// 4. Real OS WORKER THREADS (Node.js worker_threads)
// ---------------------------------------------------------------------------
function runWorkerThread(monitor) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, "checkWorker.js"), {
      workerData: { monitor },
    });
    worker.on("message", resolve);
    worker.on("error", reject);
  });
}

async function demoWorkerThreads() {
  console.log("\n============================================================");
  console.log("4. WORKER THREADS DEMO (PARALLEL MONITOR CHECKING)");
  console.log("============================================================");

  const monitors = [
    { id: "m1", name: "University Portal", url: "https://portal.edu", simulatedMs: 90, simulateDown: true },
    { id: "m2", name: "Library API", url: "https://library.edu/api", simulatedMs: 50, simulateDown: false },
    { id: "m3", name: "Payment Gateway", url: "https://pay.example.com", simulatedMs: 70, simulateDown: false },
    { id: "m4", name: "Student LMS", url: "https://lms.edu", simulatedMs: 60, simulateDown: false },
  ];

  const start = Date.now();
  const results = await Promise.all(monitors.map(runWorkerThread));
  const totalElapsed = Date.now() - start;

  for (const r of results) {
    console.log(
      `  [Thread #${r.threadId}] ${r.name.padEnd(18)} -> ${r.status.toUpperCase().padEnd(4)} (${r.responseTime}ms)`
    );
  }
  const sequentialSum = monitors.reduce((s, m) => s + m.simulatedMs, 0);
  console.log(`  RESULT: Parallel time = ${totalElapsed}ms vs Sequential sum = ${sequentialSum}ms`);
}

// ---------------------------------------------------------------------------
// 5. CPU SCHEDULING ALGORITHMS (FCFS, SJF, Priority, Round Robin)
// ---------------------------------------------------------------------------
function demoScheduling() {
  console.log("\n============================================================");
  console.log("5. CPU SCHEDULING ALGORITHMS ON DUE MONITOR CHECKS");
  console.log("============================================================");

  const tasks = [
    { name: "DocsSite", arrival: 0, burst: 5, priority: 3 },
    { name: "LibraryAPI", arrival: 1, burst: 2, priority: 2 },
    { name: "Portal(DOWN)", arrival: 2, burst: 4, priority: 1 },
    { name: "StudentLMS", arrival: 3, burst: 3, priority: 2 },
  ];

  printScheduleResult(scheduleFCFS(tasks));
  printScheduleResult(scheduleSJF(tasks));
  printScheduleResult(schedulePriority(tasks));
  printScheduleResult(scheduleRoundRobin(tasks, 2));
}

async function main() {
  console.log("UPTIME MONITOR — OPERATING SYSTEM CONCEPTS DEMONSTRATION");
  await demoRaceCondition();
  await demoFixedWithMonitor();
  await demoSemaphore();
  await demoWorkerThreads();
  demoScheduling();
  console.log("\nDone.\n");
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
