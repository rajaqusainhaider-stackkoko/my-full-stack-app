/* A worker THREAD that increments a counter in memory shared with the other threads. */
const { parentPort, workerData } = require("worker_threads");

const { buffer, iterations, useLock } = workerData;
const shared = new Int32Array(buffer); // shared[0] = counter, shared[1] = lock (0 free, 1 taken)

// Mutex built on atomic instructions (the same idea as a binary semaphore)
function lock() {
  while (Atomics.compareExchange(shared, 1, 0, 1) !== 0) {
    Atomics.wait(shared, 1, 1); // sleep until the lock is released
  }
}

function unlock() {
  Atomics.store(shared, 1, 0);
  Atomics.notify(shared, 1, 1); // wake one sleeping thread
}

for (let i = 0; i < iterations; i++) {
  if (useLock) lock();       // entry section
  const value = shared[0];   // read   |
  shared[0] = value + 1;     // write  | critical section (read-modify-write)
  if (useLock) unlock();     // exit section
}

parentPort.postMessage("done");
