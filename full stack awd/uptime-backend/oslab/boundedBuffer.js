/* ------------------------------------------------------------------
   Bounded buffer = the classic Producer-Consumer problem.
   Three semaphores:
     empty : counts free slots   (starts at capacity)
     full  : counts used slots   (starts at 0)
     mutex : protects the array  (binary semaphore, starts at 1)
------------------------------------------------------------------- */
const { Semaphore } = require("./semaphore");

class BoundedBuffer {
  constructor(capacity) {
    this.capacity = capacity;
    this.items = [];
    this.empty = new Semaphore(capacity, "empty");
    this.full = new Semaphore(0, "full");
    this.mutex = new Semaphore(1, "mutex");
  }

  // Producer
  async produce(item) {
    await this.empty.wait();   // wait for a free slot
    await this.mutex.wait();   // enter critical section
    this.items.push(item);
    this.mutex.signal();       // leave critical section
    this.full.signal();        // one more item available
  }

  // Consumer
  async consume() {
    await this.full.wait();    // wait for an item
    await this.mutex.wait();   // enter critical section
    const item = this.items.shift();
    this.mutex.signal();       // leave critical section
    this.empty.signal();       // one more free slot
    return item;
  }
}

module.exports = BoundedBuffer;
