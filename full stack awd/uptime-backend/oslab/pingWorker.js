/* A worker THREAD that checks one website and sends the result back. */
const { parentPort, threadId } = require("worker_threads");

parentPort.on("message", async ({ id, url }) => {
  const start = Date.now();
  let status = "down";
  let code = null;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    code = res.status;
    status = res.status < 400 ? "up" : "down";
    try { await res.body?.cancel(); } catch (e) { /* ignore */ }
  } catch (err) {
    status = "down";
  }

  parentPort.postMessage({ id, status, code, responseTime: Date.now() - start, threadId });
});
