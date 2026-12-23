/* ------------------------------------------------------------------
   Run with:   node oslab/demo.js
   No database and no internet needed. Prints the output of every OS module,
   ready for screenshots.
------------------------------------------------------------------- */
const http = require("http");
const scheduler = require("./scheduler");
const { runRaceDemo } = require("./raceDemo");
const { Engine } = require("./engine");

function title(text) {
  console.log("\n" + "=".repeat(70));
  console.log(" " + text);
  console.log("=".repeat(70));
}

function ganttLine(schedule) {
  // merge neighbouring slices of the same job, only for display
  const slices = [];
  for (const g of schedule.gantt) {
    const last = slices[slices.length - 1];
    if (last && last.id === g.id && last.end === g.start) last.end = g.end;
    else slices.push({ ...g });
  }

  let names = "|";
  const marks = [{ pos: 0, text: String(slices[0].start) }];
  for (const g of slices) {
    const width = Math.max(g.name.length + 2, String(g.end).length + 2);
    names += (" " + g.name).padEnd(width) + "|";
    marks.push({ pos: names.length - 1, text: String(g.end) });
  }

  let times = "";
  for (const m of marks) {
    times = times.padEnd(m.pos) + m.text;
  }
  return names + "\n" + times;
}

function showSchedule(schedule) {
  console.log("\n--- " + schedule.algorithm + " ---");
  console.log("Gantt chart (ms):");
  console.log(ganttLine(schedule));
  console.table(
    schedule.jobs.map((j) => ({
      Job: j.name,
      Burst: j.burst,
      Priority: j.priority,
      Completion: j.completion,
      Turnaround: j.turnaround,
      Waiting: j.waiting,
      Response: j.response,
    }))
  );
  const a = schedule.averages;
  console.log(`Average waiting = ${a.waiting} ms | turnaround = ${a.turnaround} ms | response = ${a.response} ms`);
}

async function part1() {
  title("PART 1: CPU SCHEDULING (monitor check queue)");
  const jobs = scheduler.sampleJobs();
  console.log("Jobs (monitors) waiting to be checked:");
  console.table(jobs.map((j) => ({ Job: j.name, Arrival: j.arrival, "Burst (predicted ms)": j.burst, Priority: j.priority })));

  const results = [];
  for (const key of ["fcfs", "sjf", "priority", "rr"]) {
    const s = scheduler.run(key, jobs, 500);
    showSchedule(s);
    results.push(s);
  }
  title("COMPARISON");
  console.table(
    results.map((s) => ({
      Algorithm: s.algorithm,
      "Avg waiting (ms)": s.averages.waiting,
      "Avg turnaround (ms)": s.averages.turnaround,
      "Avg response (ms)": s.averages.response,
    }))
  );
}

async function part2() {
  title("PART 2: RACE CONDITION and MUTEX (4 threads, shared counter)");
  const r = await runRaceDemo({ threads: 4, iterations: 100000 });
  console.log(`Each of ${r.threads} threads adds 1 to a shared counter ${r.iterations} times.`);
  console.log(`Expected final value        : ${r.expected}`);
  console.log(`WITHOUT lock (race)         : ${r.withoutLock}   (lost updates: ${r.lostWithoutLock})`);
  console.log(`WITH mutex (synchronized)   : ${r.withLock}   (lost updates: ${r.lostWithLock})`);
}

async function part3() {
  title("PART 3: THREAD POOL + PRODUCER-CONSUMER (bounded buffer + semaphores)");

  // a small local web server so this demo works without internet
  const server = http.createServer((req, res) => {
    const delays = { "/fast": 20, "/medium": 300, "/slow": 900 };
    if (req.url === "/broken") { res.statusCode = 500; return res.end("error"); }
    setTimeout(() => res.end("ok"), delays[req.url] || 100);
  });
  await new Promise((resolve) => server.listen(4777, resolve));

  const base = "http://localhost:4777";
  const monitors = [
    { _id: "m1", name: "Blog", url: base + "/slow", avgResponse: 900, priority: 3 },
    { _id: "m2", name: "My App", url: base + "/fast", avgResponse: 20, priority: 2 },
    { _id: "m3", name: "Shop", url: base + "/medium", avgResponse: 300, priority: 1 },
    { _id: "m4", name: "Old Site", url: base + "/broken", avgResponse: 50, priority: 3 },
    { _id: "m5", name: "API", url: base + "/medium", avgResponse: 320, priority: 2 },
    { _id: "m6", name: "Docs", url: base + "/fast", avgResponse: 25, priority: 1 },
  ];

  const engine = new Engine({ workers: 3, bufferSize: 4 });
  console.log("Worker threads: 3   Buffer capacity: 4   Algorithm: SJF");
  console.log("Initial semaphores:", JSON.stringify(engine.status().semaphores));

  const cycle = await engine.runCycle(monitors, { algorithm: "sjf" });
  console.log("\nDispatch order chosen by the scheduler: " + cycle.order.map((id) => monitors.find((m) => String(m._id) === id).name).join(" -> "));
  console.table(
    cycle.results.map((r, i) => ({
      Order: i + 1,
      Monitor: r.name,
      "Worker thread": r.thread,
      "Started at (ms)": r.startedAtMs,
      "Took (ms)": r.tookMs,
      Status: r.status,
    }))
  );
  console.log(`Whole cycle finished in ${cycle.totalMs} ms using 3 threads.`);
  console.log("Final semaphores :", JSON.stringify(engine.status().semaphores), "(empty = 4 free slots, full = 0, mutex = 1)");
  console.log("Checks done per thread:", JSON.stringify(engine.status().completedByThread));
  server.close();
}

(async () => {
  await part1();
  await part2();
  await part3();
  console.log("\nDemo finished.");
  process.exit(0);
})();
