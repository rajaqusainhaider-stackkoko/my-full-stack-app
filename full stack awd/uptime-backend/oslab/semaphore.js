/* ------------------------------------------------------------------
   Counting semaphore (for the main thread, async code).
   wait()   : take one permit, or sleep in a queue if none is free
   signal() : give a permit back, or wake the first sleeping waiter
------------------------------------------------------------------- */
class Semaphore {
  constructor(count = 1, name = "semaphore") {
    this.count = count;
    this.name = name;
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
      next(); // hand the permit straight to the next waiter
    } else {
      this.count++;
    }
  }

  get value() {
    return this.count;
  }
}

module.exports = { Semaphore };
