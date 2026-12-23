import StatusPill from "../components/StatusPill";
import StatCard from "../components/StatCard";
import { useState, useEffect } from "react";
import { Container, Table, Button, Row, Col, Form } from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";

function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "null");

  const config = { headers: { Authorization: `Bearer ${token}` } };

  const loadMonitors = async () => {
    try {
      const res = await axios.get("http://localhost:3000/api/monitors", config);
      setMonitors(res.data);
      setError("");
    } catch (err) {
      setError("Could not load monitors. Is the server running?");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    loadMonitors();
    const timer = setInterval(loadMonitors, 30000);
    return () => clearInterval(timer);
  }, []);

  const deleteMonitor = async (id) => {
    if (!window.confirm("Delete this monitor and its history?")) return;
    await axios.delete(`http://localhost:3000/api/monitors/${id}`, config);
    loadMonitors();
  };

  const upCount = monitors.filter((m) => m.status === "up").length;
  const downCount = monitors.filter((m) => m.status === "down").length;

  const filtered = monitors.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.url.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Container className="py-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap mb-4">
        <div>
          <h3 className="page-title">Dashboard</h3>
          <p className="page-sub mb-0">
            {user ? `Welcome back, ${user.name}. ` : ""}Here is how your websites are doing.
          </p>
        </div>
        <Button as={Link} to="/add-monitor" className="btn-brand">+ Add Monitor</Button>
      </div>

      <Row className="g-3 mb-4">
  <Col md={4}><StatCard value={monitors.length} label="Total monitors" /></Col>
  <Col md={4}><StatCard value={upCount} label="Up" color="var(--up)" /></Col>
  <Col md={4}><StatCard value={downCount} label="Down" color="var(--down)" /></Col>
</Row>

      <div className="card-soft p-3">
        <Form.Control
          className="mb-3"
          placeholder="Search by name or URL..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {error && <p className="text-danger">{error}</p>}

        {loading ? (
          <div className="empty-box">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-box">
            <div className="icon">📡</div>
            <p className="mb-2">{monitors.length === 0 ? "No monitors yet." : "No monitors match your search."}</p>
            {monitors.length === 0 && (
              <Button as={Link} to="/add-monitor" className="btn-brand btn-sm">Add your first website</Button>
            )}
          </div>
        ) : (
          <Table responsive hover className="monitor-table mb-0">
            <thead>
              <tr>
                <th>Name</th>
                <th>URL</th>
                <th>Status</th>
                <th>Interval</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m._id}>
                  <td className="fw-semibold">{m.name}</td>
                  <td className="url-text">{m.url}</td>
                  <td><StatusPill status={m.status} /></td>
                  <td>{m.interval} min</td>
                  <td className="text-end">
                    <Button as={Link} to={`/monitor/${m._id}`} size="sm" variant="outline-primary" className="me-2">View</Button>
                    <Button as={Link} to={`/edit-monitor/${m._id}`} size="sm" variant="outline-secondary" className="me-2">Edit</Button>
                    <Button size="sm" variant="outline-danger" onClick={() => deleteMonitor(m._id)}>Delete</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Container>
  );
}

export default Dashboard;