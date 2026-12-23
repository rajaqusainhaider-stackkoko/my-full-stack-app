// d:\uptime-backend\os\syncPrimitives.js
// Classic OS synchronization primitives implemented for Uptime Monitor:
// 1. Counting Semaphore  - bounds how many website checks run simultaneously
// 2. Mutex (Binary Lock) - protects the critical section (status update + alert)
// 3. Monitor Construct   - encapsulates shared state + lock + atomic transition

/**
 * Counting Semaphore
 * Allows up to `maxPermits` tasks/threads inside the guarded region at once.
 * Any additional caller waits in a FIFO queue until `release()` is called.
 */
class Semaphore {
  constructor(maxPermits) {
    if (maxPermits <= 0) {
      throw new Error("Semaphore permits must be greater than 0");
    }
    this.permits = maxPermits;
    this.maxPermits = maxPermits;
    this.queue = [];
    this.inUse = 0;
    this.peakInUse = 0;
  }

  acquire() {
    if (this.permits > 0) {
      this.permits -= 1;
      this.inUse += 1;
      this.peakInUse = Math.max(this.peakInUse, this.inUse);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.queue.push(resolve);
    });
  }

  release() {
    if (this.queue.length > 0) {
      // Hand the permit directly to the next waiting task (keeps count accurate)
      const nextResolve = this.queue.shift();
      nextResolve();
    } else {
      this.inUse = Math.max(0, this.inUse - 1);
      this.permits = Math.min(this.maxPermits, this.permits + 1);
    }
  }

  async runExclusive(fn) {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }
}

/**
 * Mutex (Binary Lock with FIFO wait queue)
 * Guarantees mutual exclusion: at most ONE execution inside the critical section.
 */
class Mutex {
  constructor() {
    this.locked = false;
    this.queue = [];
  }

  acquire() {
    if (!this.locked) {
      this.locked = true;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.queue.push(resolve);
    });
  }

  release() {
    if (this.queue.length > 0) {
      const nextResolve = this.queue.shift();
      nextResolve();
    } else {
      this.locked = false;
    }
  }

  async runLocked(fn) {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }
}

/**
 * KeyedMutex - holds one independent Mutex per monitor ID so checks on
 * different websites can run in parallel, while two checks on the SAME
 * website never enter the critical section together.
 */
class KeyedMutex {
  constructor() {
    this.locks = new Map();
  }

  getLock(key) {
    if (!this.locks.has(key)) {
      this.locks.set(key, new Mutex());
    }
    return this.locks.get(key);
  }

  runLocked(key, fn) {
    return this.getLock(key).runLocked(fn);
  }
}

/**
 * Monitor Construct (UptimeStateMonitor)
 * Encapsulates shared monitor records, an internal Mutex, and condition-safe
 * state transitions (read previousStatus -> update status -> decide alert).
 * Callers cannot mutate shared status directly; they must go through `recordCheck`.
 */
class UptimeStateMonitor {
  constructor() {
    this._states = new Map(); // private shared state: id -> { name, status, lastChecked, checks }
    this._mutex = new Mutex();
    this._alertsSent = [];
    this._activeReaders = 0;
  }

  register(id, name, initialStatus = "up") {
    this._states.set(id, {
      id,
      name,
      status: initialStatus,
      lastChecked: null,
      checks: 0,
    });
  }

  async recordCheck(id, newStatus, workerLabel, sendAlertFn) {
    // Entire read-modify-write + alert check is serialized by the Monitor's lock
    return this._mutex.runLocked(async () => {
      const record = this._states.get(id);
      if (!record) throw new Error(`Unknown monitor id: ${id}`);

      const previousStatus = record.status;
      record.status = newStatus;
      record.lastChecked = new Date().toISOString();
      record.checks += 1;

      const shouldAlert = newStatus === "down" && previousStatus !== "down";
      if (shouldAlert) {
        this._alertsSent.push({
          monitor: record.name,
          by: workerLabel,
          at: record.lastChecked,
        });
        await sendAlertFn(record, workerLabel);
      }

      return { previousStatus, newStatus, shouldAlert, checks: record.checks };
    });
  }

  getSnapshot(id) {
    const r = this._states.get(id);
    return r ? { ...r } : null;
  }

  getAlertsSent() {
    return [...this._alertsSent];
  }
}

module.exports = {
  Semaphore,
  Mutex,
  KeyedMutex,
  UptimeStateMonitor,
};
