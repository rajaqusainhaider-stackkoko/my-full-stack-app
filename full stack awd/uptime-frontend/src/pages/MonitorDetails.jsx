import StatusPill from "../components/StatusPill";
import StatCard from "../components/StatCard";
import { useState, useEffect } from "react";
import { Container, Table, Button, Row, Col } from "react-bootstrap";
import { useParams, useNavigate, Link } from "react-router-dom";
import axios from "axios";

function MonitorDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [monitor, setMonitor] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  const loadData = async () => {
    try {
      const res = await axios.get(`http://localhost:3000/api/monitors/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMonitor(res.data.monitor);
      setLogs(res.data.logs);
    } catch (err) {
      setError("Could not load this monitor");
    }
  };

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    loadData();
    const timer = setInterval(loadData, 30000);
    return () => clearInterval(timer);
  }, []);

  if (error) return <Container className="py-4"><p className="text-danger">{error}</p></Container>;
  if (!monitor) return <Container className="py-4"><p>Loading...</p></Container>;

  const upCount = logs.filter((l) => l.status === "up").length;
  const uptime = logs.length ? ((upCount / logs.length) * 100).toFixed(1) : "0";
  const times = logs.filter((l) => l.responseTime != null).map((l) => l.responseTime);
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
  const stripLogs = [...logs].slice(0, 40).reverse();

  return (
    <Container className="py-4">
      <Button as={Link} to="/dashboard" variant="link" className="px-0 mb-2 text-decoration-none">
        ← Back to Dashboard
      </Button>

      <div className="card-soft p-4 mb-4 d-flex justify-content-between align-items-start flex-wrap">
        <div>
          <h3 className="page-title">{monitor.name}</h3>
          <a href={monitor.url} target="_blank" rel="noreferrer" className="url-text">{monitor.url}</a>
        </div>
        <StatusPill status={monitor.status} large />
      </div>

      <Row className="g-3 mb-4">
        <Col xs={6} md={3}><StatCard value={`${uptime}%`} label="Uptime" /></Col>
        <Col xs={6} md={3}><StatCard value={logs.length} label="Checks" /></Col>
        <Col xs={6} md={3}><StatCard value={avg} unit="ms" label="Avg response" /></Col>
        <Col xs={6} md={3}><StatCard value={monitor.interval} unit="min" label="Interval" /></Col>
      </Row>

      <div className="card-soft p-4 mb-4">
        <h6 className="mb-3">Recent checks</h6>
        {stripLogs.length === 0 ? (
          <p className="text-muted mb-0">No checks yet. The first one arrives within a minute.</p>
        ) : (
          <div className="strip">
            {stripLogs.map((l) => (
              <div
                key={l._id}
                className={`bar bar-${l.status}`}
                title={`${l.status} - ${new Date(l.checkedAt).toLocaleString()}`}
              ></div>
            ))}
          </div>
        )}
      </div>

      <div className="card-soft p-3">
        <h6 className="mb-3">Check history</h6>
        <Table responsive hover size="sm" className="monitor-table mb-0">
          <thead>
            <tr>
              <th>Time</th>
              <th>Status</th>
              <th>Response</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l._id}>
                <td>{new Date(l.checkedAt).toLocaleString()}</td>
                <td><StatusPill status={l.status} /></td>
                <td>{l.responseTime ?? "-"} ms</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr><td colSpan="3" className="text-center text-muted">No checks yet</td></tr>
            )}
          </tbody>
        </Table>
      </div>
    </Container>
  );
}

export default MonitorDetails;