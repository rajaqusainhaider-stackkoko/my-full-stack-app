// d:\uptime-backend\os\scheduler.js
// CPU Scheduling Algorithms applied to Uptime Monitor check tasks.
// Burst time (BT) = estimated website check duration (ms, scaled to units)
// Arrival time (AT) = when the monitor becomes due for checking
// Priority = lower number means higher priority (1 = DOWN site, 2 = 1-min interval, etc.)

function computeMetrics(timeline, tasks) {
  const completion = new Map();
  for (const slice of timeline) {
    completion.set(slice.name, slice.end);
  }

  const rows = tasks.map((t) => {
    const ct = completion.get(t.name);
    const tat = ct - t.arrival;
    const wt = tat - t.burst;
    return {
      name: t.name,
      arrival: t.arrival,
      burst: t.burst,
      priority: t.priority,
      ct,
      tat,
      wt,
    };
  });

  const avgTAT = (rows.reduce((s, r) => s + r.tat, 0) / rows.length).toFixed(2);
  const avgWT = (rows.reduce((s, r) => s + r.wt, 0) / rows.length).toFixed(2);
  return { rows, avgTAT, avgWT };
}

function scheduleFCFS(tasks) {
  const ordered = [...tasks].sort((a, b) => a.arrival - b.arrival);
  const timeline = [];
  let time = 0;

  for (const t of ordered) {
    if (time < t.arrival) time = t.arrival;
    timeline.push({ name: t.name, start: time, end: time + t.burst });
    time += t.burst;
  }
  return { name: "FCFS (First-Come, First-Served)", timeline, ...computeMetrics(timeline, tasks) };
}

function scheduleSJF(tasks) {
  const remaining = tasks.map((t) => ({ ...t }));
  const timeline = [];
  let time = 0;

  while (remaining.length > 0) {
    const ready = remaining.filter((t) => t.arrival <= time);
    if (ready.length === 0) {
      time = Math.min(...remaining.map((t) => t.arrival));
      continue;
    }
    ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival);
    const chosen = ready[0];
    timeline.push({ name: chosen.name, start: time, end: time + chosen.burst });
    time += chosen.burst;
    remaining.splice(remaining.indexOf(chosen), 1);
  }
  return { name: "SJF (Shortest Job First - Non-Preemptive)", timeline, ...computeMetrics(timeline, tasks) };
}

function schedulePriority(tasks) {
  const remaining = tasks.map((t) => ({ ...t }));
  const timeline = [];
  let time = 0;

  while (remaining.length > 0) {
    const ready = remaining.filter((t) => t.arrival <= time);
    if (ready.length === 0) {
      time = Math.min(...remaining.map((t) => t.arrival));
      continue;
    }
    // Lower priority value runs first (1 = highest urgency, e.g., currently DOWN monitor)
    ready.sort((a, b) => a.priority - b.priority || a.arrival - b.arrival);
    const chosen = ready[0];
    timeline.push({ name: chosen.name, start: time, end: time + chosen.burst });
    time += chosen.burst;
    remaining.splice(remaining.indexOf(chosen), 1);
  }
  return { name: "Priority Scheduling (DOWN sites first)", timeline, ...computeMetrics(timeline, tasks) };
}

function scheduleRoundRobin(tasks, quantum = 2) {
  const queue = [];
  const remaining = tasks
    .map((t) => ({ ...t, left: t.burst }))
    .sort((a, b) => a.arrival - b.arrival);
  const timeline = [];
  let time = 0;
  let i = 0;

  while (queue.length > 0 || i < remaining.length) {
    if (queue.length === 0 && i < remaining.length && time < remaining[i].arrival) {
      time = remaining[i].arrival;
    }
    while (i < remaining.length && remaining[i].arrival <= time) {
      queue.push(remaining[i]);
      i += 1;
    }
    const current = queue.shift();
    const slice = Math.min(quantum, current.left);
    timeline.push({ name: current.name, start: time, end: time + slice });
    time += slice;
    current.left -= slice;

    // Enqueue newly arrived tasks before re-queueing current
    while (i < remaining.length && remaining[i].arrival <= time) {
      queue.push(remaining[i]);
      i += 1;
    }
    if (current.left > 0) {
      queue.push(current);
    }
  }
  return { name: `Round Robin (Quantum = ${quantum})`, timeline, ...computeMetrics(timeline, tasks) };
}

function formatGantt(timeline) {
  return timeline.map((s) => `[${s.start} ${s.name} ${s.end}]`).join(" -> ");
}

function printScheduleResult(result) {
  console.log(`\n  --- ${result.name} ---`);
  console.log(`  Gantt: ${formatGantt(result.timeline)}`);
  console.log("  Monitor          AT  BT  PR  CT  TAT  WT");
  for (const r of result.rows) {
    console.log(
      `  ${r.name.padEnd(16)} ${String(r.arrival).padEnd(3)} ${String(r.burst).padEnd(3)} ${String(r.priority).padEnd(3)} ${String(r.ct).padEnd(3)} ${String(r.tat).padEnd(4)} ${r.wt}`
    );
  }
  console.log(`  Avg Turnaround Time: ${result.avgTAT} | Avg Waiting Time: ${result.avgWT}`);
}

module.exports = {
  scheduleFCFS,
  scheduleSJF,
  schedulePriority,
  scheduleRoundRobin,
  printScheduleResult,
};
