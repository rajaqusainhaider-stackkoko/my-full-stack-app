/* ------------------------------------------------------------------
   The OS engine of the uptime monitor.

   PRODUCER  : runCycle() puts check jobs into the bounded buffer, in the
               order chosen by the CPU scheduling algorithm.
   BUFFER    : bounded buffer protected by the semaphores empty, full, mutex.
   CONSUMERS : one consumer loop per worker THREAD. Each takes a job from
               the buffer, runs the website check on its thread, and
               returns the result.
------------------------------------------------------------------- */
const path = require("path");
const { Worker } = require("worker_threads");
const BoundedBuffer = require("./boundedBuffer");
const scheduler = require("./scheduler");

class Engine {
  constructor({ workers = 3, bufferSize = 5 } = {}) {
    this.size = workers;
    this.buffer = new BoundedBuffer(bufferSize);
    this.workers = [];
    this.completedByThread = {};
    this.started = false;
  }

  spawn() {
    const worker = new Worker(path.join(__dirname, "pingWorker.js"));
    worker.unref(); // do not keep the process alive just for the workers
    return worker;
  }

  start() {
    if (this.started) return;
    this.started = true;
    for (let i = 0; i < this.size; i++) {
      this.workers[i] = this.spawn();
      this.consumerLoop(i);
    }
  }

  runOnWorker(index, job) {
    const worker = this.workers[index];
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        worker.off("message", onMessage);
        worker.off("error", onFail);
        worker.off("exit", onFail);
      };
      const onMessage = (msg) => { cleanup(); resolve(msg); };
      const onFail = (err) => { cleanup(); reject(err instanceof Error ? err : new Error("worker exited")); };
      worker.on("message", onMessage);
      worker.on("error", onFail);
      worker.on("exit", onFail);
      worker.postMessage(job);
    });
  }

  // CONSUMER: runs forever, one loop per worker thread
  async consumerLoop(index) {
    while (true) {
      const task = await this.buffer.consume();
      task.startedAt = Date.now();
      let result;
      try {
        result = await this.runOnWorker(index, task.job);
      } catch (err) {
        result = { id: task.job.id, status: "down", code: null, responseTime: 0, threadId: -1 };
        this.workers[index] = this.spawn(); // replace a crashed thread
      }
      task.finishedAt = Date.now();
      this.completedByThread[result.threadId] = (this.completedByThread[result.threadId] || 0) + 1;
      task.resolve(result);
    }
  }

  // PRODUCER: put one job into the buffer (waits if the buffer is full)
  async enqueue(job) {
    const task = { job };
    task.done = new Promise((resolve) => { task.resolve = resolve; });
    await this.buffer.produce(task);
    return task;
  }

  /* Check a list of monitors.
     1. build jobs, 2. let the scheduler decide the order, 3. produce the jobs,
     4. consumers check them on the worker threads, 5. call onResult for each. */
  async runCycle(monitors, { algorithm = "sjf", quantum = 500, onResult } = {}) {
    this.start();

    const jobs = monitors.map((m) => ({
      id: String(m._id),
      name: m.name,
      url: m.url,
      arrival: 0,
      burst: m.avgResponse || 1000, // predicted CPU burst
      priority: m.priority || 2,
      monitor: m,
    }));

    const schedule = scheduler.run(
      algorithm,
      jobs.map((j) => ({ id: j.id, name: j.name, arrival: j.arrival, burst: j.burst, priority: j.priority })),
      quantum
    );
    const order = scheduler.dispatchOrder(schedule);
    const byId = new Map(jobs.map((j) => [j.id, j]));

    const cycleStart = Date.now();
    const pending = [];

    for (const id of order) {
      const job = byId.get(id);
      const task = await this.enqueue({ id: job.id, url: job.url });
      pending.push(
        task.done.then(async (result) => {
          if (onResult) await onResult(job.monitor, result);
          return {
            name: job.name,
            status: result.status,
            thread: result.threadId,
            startedAtMs: task.startedAt - cycleStart,
            tookMs: task.finishedAt - task.startedAt,
          };
        })
      );
    }

    const results = await Promise.all(pending);
    return { schedule, order, results, totalMs: Date.now() - cycleStart };
  }

  status() {
    return {
      workerThreads: this.size,
      bufferCapacity: this.buffer.capacity,
      bufferItems: this.buffer.items.length,
      semaphores: {
        empty: this.buffer.empty.value,
        full: this.buffer.full.value,
        mutex: this.buffer.mutex.value,
      },
      completedByThread: this.completedByThread,
    };
  }
}

const engine = new Engine({ workers: Number(process.env.WORKERS) || 3, bufferSize: 5 });

module.exports = { Engine, engine };
