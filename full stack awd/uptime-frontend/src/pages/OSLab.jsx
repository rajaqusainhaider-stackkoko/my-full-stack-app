import { useState, useEffect } from "react";
import { Container, Nav, Form, Button, Table, Row, Col, Alert } from "react-bootstrap";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";

const API = "http://localhost:3000/api/os";
const COLORS = ["#4f46e5", "#16a34a", "#d97706", "#dc2626", "#0891b2", "#9333ea", "#db2777", "#65a30d"];

function Gantt({ schedule }) {
  const names = [...new Set(schedule.gantt.map((g) => g.name))];
  const total = schedule.totalTime || 1;
  return (
    <div className="mb-4">
      <div className="d-flex" style={{ width: "100%", height: 48 }}>
        {schedule.gantt.map((g, i) => (
          <div
            key={i}
            title={`${g.name}: ${g.start} to ${g.end} ms`}
            style={{
              width: `${((g.end - g.start) / total) * 100}%`,
              background: COLORS[names.indexOf(g.name) % COLORS.length],
              color: "#fff",
              fontSize: "0.75rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              borderRight: "1px solid rgba(255,255,255,0.7)",
            }}
          >
            {g.name}
          </div>
        ))}
      </div>
      <div style={{ position: "relative", height: 20, fontSize: "0.72rem", color: "var(--muted)" }}>
        {schedule.gantt.map((g, i) => (
          <span key={i} style={{ position: "absolute", left: `${(g.start / total) * 100}%` }}>{g.start}</span>
        ))}
        <span style={{ position: "absolute", right: 0 }}>{total} ms</span>
      </div>
    </div>
  );
}

function Scheduling({ config }) {
  const [algo, setAlgo] = useState("sjf");
  const [quantum, setQuantum] = useState(500);
  const [sample, setSample] = useState(false);
  const [schedule, setSchedule] = useState(null);
  const [compare, setCompare] = useState(null);
  const [error, setError] = useState("");

  const flag = sample ? 1 : 0;

  const run = async () => {
    try {
      const res = await axios.get(`${API}/schedule?algo=${algo}&quantum=${quantum}&sample=${flag}`, config);
      setSchedule(res.data);
      setError("");
    } catch (err) {
      setError("Could not run the scheduler. Is the server running?");
    }
  };

  const runCompare = async () => {
    try {
      const res = await axios.get(`${API}/compare?quantum=${quantum}&sample=${flag}`, config);
      setCompare(res.data);
      setError("");
    } catch (err) {
      setError("Could not compare the algorithms.");
    }
  };

  const best = compare ? Math.min(...compare.results.map((r) => r.averages.waiting)) : null;

  return (
    <div>
      <div className="card-soft p-3 mb-4">
        <Row className="g-3 align-items-end">
          <Col md={4}>
            <Form.Label>Algorithm</Form.Label>
            <Form.Select value={algo} onChange={(e) => setAlgo(e.target.value)}>
              <option value="fcfs">First Come First Served (FCFS)</option>
              <option value="sjf">Shortest Job First (SJF)</option>
              <option value="priority">Priority Scheduling</option>
              <option value="rr">Round Robin (RR)</option>
            </Form.Select>
          </Col>
          <Col md={3}>
            <Form.Label>Time quantum (ms, RR only)</Form.Label>
            <Form.Control type="number" min="1" value={quantum} onChange={(e) => setQuantum(e.target.value)} />
          </Col>
          <Col md={5} className="d-flex gap-2 flex-wrap align-items-center">
            <Form.Check type="checkbox" label="Use sample workload" checked={sample} onChange={(e) => setSample(e.target.checked)} />
            <Button className="btn-brand" onClick={run}>Run</Button>
            <Button variant="outline-secondary" onClick={runCompare}>Compare all</Button>
          </Col>
        </Row>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {schedule && (
        <div className="card-soft p-4 mb-4">
          <h5>{schedule.algorithm}</h5>
          <p className="text-muted small">Workload: {schedule.source}. Burst = predicted check time of each monitor.</p>
          <Gantt schedule={schedule} />
          <Row className="g-3 mb-3">
            <Col md={4}><StatCard value={schedule.averages.waiting} unit="ms" label="Average waiting time" /></Col>
            <Col md={4}><StatCard value={schedule.averages.turnaround} unit="ms" label="Average turnaround time" /></Col>
            <Col md={4}><StatCard value={schedule.averages.response} unit="ms" label="Average response time" /></Col>
          </Row>
          <Table responsive hover size="sm" className="monitor-table mb-0">
            <thead>
              <tr>
                <th>Job</th><th>Burst</th><th>Priority</th><th>Completion</th><th>Turnaround</th><th>Waiting</th><th>Response</th>
              </tr>
            </thead>
            <tbody>
              {schedule.jobs.map((j, i) => (
                <tr key={i}>
                  <td className="fw-semibold">{j.name}</td>
                  <td>{j.burst}</td>
                  <td>{j.priority}</td>
                  <td>{j.completion}</td>
                  <td>{j.turnaround}</td>
                  <td>{j.waiting}</td>
                  <td>{j.response}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      {compare && (
        <div className="card-soft p-4">
          <h5>Comparison of all algorithms</h5>
          <Table responsive hover size="sm" className="monitor-table mb-0">
            <thead>
              <tr><th>Algorithm</th><th>Avg waiting (ms)</th><th>Avg turnaround (ms)</th><th>Avg response (ms)</th></tr>
            </thead>
            <tbody>
              {compare.results.map((r, i) => (
                <tr key={i}>
                  <td className="fw-semibold">{r.algorithm}</td>
                  <td className={r.averages.waiting === best ? "fw-bold text-success" : ""}>{r.averages.waiting}</td>
                  <td>{r.averages.turnaround}</td>
                  <td>{r.averages.response}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted small mt-2 mb-0">Green = lowest average waiting time.</p>
        </div>
      )}
    </div>
  );
}

function RaceDemo({ config }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API}/race?threads=4&iterations=100000`, config);
      setResult(res.data);
    } catch (err) {
      setError("Could not run the demo.");
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="card-soft p-4 mb-4">
        <h5>Race condition and mutex</h5>
        <p className="text-muted">
          Four worker threads each add 1 to the same shared counter 100000 times. Without a lock, two threads read
          the same value and one update is lost. With a mutex, only one thread is inside the critical section at a time.
        </p>
        <Button className="btn-brand" onClick={run} disabled={loading}>
          {loading ? "Running..." : "Run race demo"}
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {result && (
        <>
          <Row className="g-3 mb-3">
            <Col md={3}><StatCard value={result.expected} label={`Expected (${result.threads} threads x ${result.iterations})`} /></Col>
            <Col md={3}><StatCard value={result.withoutLock} color="var(--down)" label="Without lock (race)" /></Col>
            <Col md={3}><StatCard value={result.withLock} color="var(--up)" label="With mutex" /></Col>
            <Col md={3}><StatCard value={result.lostWithoutLock} color="var(--down)" label="Lost updates without lock" /></Col>
          </Row>
          <p className="text-muted small">
            The mutex is built from atomic instructions (compare-and-exchange, wait and notify), the same idea as a binary semaphore.
          </p>
        </>
      )}
    </div>
  );
}

function ThreadsView({ config }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const res = await axios.get(`${API}/status`, config);
      setStatus(res.data);
      setError("");
    } catch (err) {
      setError("Could not load the status.");
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div>
      {error && <Alert variant="danger">{error}</Alert>}
      {status && (
        <>
          <Row className="g-3 mb-4">
            <Col md={4}><StatCard value={status.workerThreads} label="Worker threads" /></Col>
            <Col md={4}><StatCard value={status.bufferCapacity} label="Buffer capacity" /></Col>
            <Col md={4}><StatCard value={status.bufferItems} label="Jobs waiting in buffer" /></Col>
          </Row>

          <div className="card-soft p-4 mb-4">
            <h5>Semaphores (producer-consumer)</h5>
            <Table responsive size="sm" className="monitor-table mb-2">
              <thead><tr><th>Semaphore</th><th>Value</th><th>Meaning</th></tr></thead>
              <tbody>
                <tr><td className="fw-semibold">empty</td><td>{status.semaphores.empty}</td><td>free slots in the buffer</td></tr>
                <tr><td className="fw-semibold">full</td><td>{status.semaphores.full}</td><td>jobs waiting in the buffer</td></tr>
                <tr><td className="fw-semibold">mutex</td><td>{status.semaphores.mutex}</td><td>1 = buffer free, 0 = in use</td></tr>
              </tbody>
            </Table>
            <p className="text-muted small mb-0">
              The scheduler (producer) puts checks into the buffer. The worker threads (consumers) take them out and check the websites.
            </p>
          </div>

          <div className="card-soft p-4">
            <h5>Checks completed per worker thread</h5>
            <Table responsive size="sm" className="monitor-table mb-0">
              <thead><tr><th>Thread id</th><th>Checks done</th></tr></thead>
              <tbody>
                {Object.keys(status.completedByThread).length === 0 && (
                  <tr><td colSpan="2" className="text-center text-muted">No checks yet. Wait for the next minute.</td></tr>
                )}
                {Object.entries(status.completedByThread).map(([id, count]) => (
                  <tr key={id}><td>{id}</td><td>{count}</td></tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}

function OSLab() {
  const { token } = useAuth();
  const [tab, setTab] = useState("sched");
  const config = { headers: { Authorization: `Bearer ${token}` } };

  return (
    <Container className="py-4">
      <h3 className="page-title">OS Lab</h3>
      <p className="page-sub">CPU scheduling, threads, semaphores and race conditions inside the uptime monitor.</p>

      <Nav variant="pills" activeKey={tab} onSelect={(k) => setTab(k)} className="mb-4">
        <Nav.Item><Nav.Link eventKey="sched">CPU Scheduling</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="race">Race Condition</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="threads">Threads and Semaphores</Nav.Link></Nav.Item>
      </Nav>

      {tab === "sched" && <Scheduling config={config} />}
      {tab === "race" && <RaceDemo config={config} />}
      {tab === "threads" && <ThreadsView config={config} />}
    </Container>
  );
}

export default OSLab;