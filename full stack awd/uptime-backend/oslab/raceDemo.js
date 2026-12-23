/* Runs the same counter job on several threads, first WITHOUT a lock, then WITH a mutex. */
const path = require("path");
const { Worker } = require("worker_threads");

function runOnce(threads, iterations, useLock) {
  const buffer = new SharedArrayBuffer(8); // two 32-bit integers
  const shared = new Int32Array(buffer);
  const jobs = [];

  for (let i = 0; i < threads; i++) {
    jobs.push(
      new Promise((resolve, reject) => {
        const worker = new Worker(path.join(__dirname, "raceWorker.js"), {
          workerData: { buffer, iterations, useLock },
        });
        worker.once("message", resolve);
        worker.once("error", reject);
      })
    );
  }
  return Promise.all(jobs).then(() => shared[0]);
}

async function runRaceDemo({ threads = 4, iterations = 100000 } = {}) {
  // A race is timing dependent. If no update was lost, run again with more work.
  let attempts = 0;
  let withoutLock;
  let expected;
  do {
    attempts++;
    expected = threads * iterations;
    withoutLock = await runOnce(threads, iterations, false);
    if (withoutLock === expected && attempts < 4) iterations *= 2;
    else break;
  } while (true);

  const withLock = await runOnce(threads, iterations, true);
  return {
    threads,
    iterations,
    attempts,
    expected,
    withoutLock,
    lostWithoutLock: expected - withoutLock,
    withLock,
    lostWithLock: expected - withLock,
  };
}

module.exports = { runRaceDemo };
