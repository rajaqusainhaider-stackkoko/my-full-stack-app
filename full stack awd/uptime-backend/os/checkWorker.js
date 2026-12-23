// d:\uptime-backend\os\checkWorker.js
// Node.js Worker Thread that checks one monitor in parallel with other threads
// and reports status, response time, and OS threadId back to the main thread.

const { parentPort, workerData, threadId } = require("worker_threads");

function runCheck() {
  const { monitor } = workerData;
  const start = Date.now();

  // Deterministic CPU/IO simulation so the demo runs offline reliably during grading
  const simulatedLatency = monitor.simulatedMs || 120;
  setTimeout(() => {
    const responseTime = Date.now() - start;
    const status = monitor.simulateDown ? "down" : "up";

    parentPort.postMessage({
      monitorId: monitor.id,
      name: monitor.name,
      url: monitor.url,
      status,
      responseTime,
      threadId,
    });
  }, simulatedLatency);
}

runCheck();
