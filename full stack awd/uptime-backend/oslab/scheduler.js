/* ------------------------------------------------------------------
   CPU scheduling algorithms (simulation on a single CPU).
   Times are in milliseconds.
   A job is { id, name, arrival, burst, priority }.
   Lower priority number = more important (1 is the highest).
------------------------------------------------------------------- */

const ALGORITHMS = [
  { key: "fcfs", label: "First Come First Served (FCFS)" },
  { key: "sjf", label: "Shortest Job First (SJF)" },
  { key: "priority", label: "Priority Scheduling" },
  { key: "rr", label: "Round Robin (RR)" },
];

function prepare(jobs) {
  return jobs.map((j, idx) => ({
    idx,
    id: j.id,
    name: j.name,
    arrival: j.arrival || 0,
    burst: Math.max(1, Math.round(j.burst)),
    priority: j.priority || 2,
  }));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function finish(algorithm, jobs, gantt, firstStart, completion) {
  const rows = jobs.map((j) => {
    const turnaround = completion[j.idx] - j.arrival;
    return {
      id: j.id,
      name: j.name,
      arrival: j.arrival,
      burst: j.burst,
      priority: j.priority,
      completion: completion[j.idx],
      turnaround,
      waiting: turnaround - j.burst,
      response: firstStart[j.idx] - j.arrival,
    };
  });
  const avg = (key) => round2(rows.reduce((s, r) => s + r[key], 0) / (rows.length || 1));
  return {
    algorithm,
    gantt,
    jobs: rows,
    averages: { waiting: avg("waiting"), turnaround: avg("turnaround"), response: avg("response") },
    totalTime: gantt.length ? gantt[gantt.length - 1].end : 0,
  };
}

const byArrival = (a, b) => a.arrival - b.arrival || a.idx - b.idx;

// FCFS, SJF and Priority differ only in how the next job is chosen
function nonPreemptive(algorithm, input, better) {
  const jobs = prepare(input);
  const pending = [...jobs];
  const gantt = [];
  const firstStart = {};
  const completion = {};
  let time = 0;

  while (pending.length) {
    let ready = pending.filter((j) => j.arrival <= time);
    if (ready.length === 0) {
      time = Math.min(...pending.map((j) => j.arrival)); // CPU idle until next arrival
      ready = pending.filter((j) => j.arrival <= time);
    }
    ready.sort(better);
    const job = ready[0];
    pending.splice(pending.indexOf(job), 1);

    firstStart[job.idx] = time;
    gantt.push({ id: job.id, name: job.name, start: time, end: time + job.burst });
    time += job.burst;
    completion[job.idx] = time;
  }
  return finish(algorithm, jobs, gantt, firstStart, completion);
}

const fcfs = (jobs) => nonPreemptive("FCFS", jobs, byArrival);
const sjf = (jobs) => nonPreemptive("SJF", jobs, (a, b) => a.burst - b.burst || byArrival(a, b));
const priority = (jobs) => nonPreemptive("Priority", jobs, (a, b) => a.priority - b.priority || byArrival(a, b));

// Round Robin is preemptive: each job runs for at most one time quantum
function roundRobin(input, quantum = 500) {
  const q = Math.max(1, Math.round(quantum));
  const jobs = prepare(input).map((j) => ({ ...j, remaining: j.burst }));
  const pending = [...jobs].sort(byArrival);
  const queue = [];
  const gantt = [];
  const firstStart = {};
  const completion = {};
  let time = 0;
  let done = 0;

  const admit = () => {
    while (pending.length && pending[0].arrival <= time) queue.push(pending.shift());
  };
  admit();

  while (done < jobs.length) {
    if (queue.length === 0) {
      time = pending[0].arrival;
      admit();
      continue;
    }
    const job = queue.shift();
    if (firstStart[job.idx] === undefined) firstStart[job.idx] = time;

    const run = Math.min(q, job.remaining);
    gantt.push({ id: job.id, name: job.name, start: time, end: time + run });
    time += run;
    job.remaining -= run;

    admit(); // jobs that arrived during this slice join the queue first
    if (job.remaining > 0) {
      queue.push(job); // back to the end of the queue
    } else {
      completion[job.idx] = time;
      done++;
    }
  }
  return finish(`Round Robin (q=${q}ms)`, jobs, gantt, firstStart, completion);
}

function run(key, jobs, quantum) {
  switch (key) {
    case "fcfs": return fcfs(jobs);
    case "sjf": return sjf(jobs);
    case "priority": return priority(jobs);
    case "rr": return roundRobin(jobs, quantum);
    default: throw new Error("Unknown algorithm: " + key);
  }
}

// Order in which jobs are first given the CPU
function dispatchOrder(schedule) {
  const seen = [];
  for (const g of schedule.gantt) if (!seen.includes(g.id)) seen.push(g.id);
  return seen;
}

// Sample workload used when the user has no monitors yet
function sampleJobs() {
  return [
    { id: "P1", name: "Google", arrival: 0, burst: 1500, priority: 3 },
    { id: "P2", name: "GitHub", arrival: 0, burst: 900, priority: 1 },
    { id: "P3", name: "My App", arrival: 0, burst: 50, priority: 2 },
    { id: "P4", name: "Slow API", arrival: 0, burst: 4200, priority: 2 },
    { id: "P5", name: "Blog", arrival: 0, burst: 700, priority: 3 },
  ];
}

module.exports = { ALGORITHMS, run, fcfs, sjf, priority, roundRobin, dispatchOrder, sampleJobs };
