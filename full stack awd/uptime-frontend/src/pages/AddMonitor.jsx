import { useState, useEffect } from "react";
import { Container, Form, Button, Alert } from "react-bootstrap";
import { useNavigate, useParams, Link } from "react-router-dom";
import axios from "axios";

function AddMonitor() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [minutes, setMinutes] = useState(5);
  const [priority, setPriority] = useState(2);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const config = { headers: { Authorization: `Bearer ${token}` } };

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (isEdit) {
      axios
        .get(`http://localhost:3000/api/monitors/${id}`, config)
        .then((res) => {
          setName(res.data.monitor.name);
          setUrl(res.data.monitor.url);
          setMinutes(res.data.monitor.interval);
          setPriority(res.data.monitor.priority || 2);
        })
        .catch(() => setError("Could not load this monitor"));
    }
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = { name, url, interval: minutes, priority };
      if (isEdit) {
        await axios.put(`http://localhost:3000/api/monitors/${id}`, data, config);
      } else {
        await axios.post("http://localhost:3000/api/monitors", data, config);
      }
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Could not save monitor");
    }
    setLoading(false);
  };

  return (
    <Container className="py-4" style={{ maxWidth: "620px" }}>
      <Button as={Link} to="/dashboard" variant="link" className="px-0 mb-2 text-decoration-none">
        ← Back to Dashboard
      </Button>
      <div className="card-soft p-4">
        <h3 className="page-title">{isEdit ? "Edit monitor" : "Add a monitor"}</h3>
        <p className="page-sub">
          {isEdit
            ? "Change the details below and save."
            : "We will check this website automatically and email you if it goes down."}
        </p>
        {error && <Alert variant="danger">{error}</Alert>}
        <Form onSubmit={handleSubmit}>
          <Form.Group className="mb-3">
            <Form.Label>Monitor name</Form.Label>
            <Form.Control value={name} onChange={(e) => setName(e.target.value)} placeholder="My Website" required />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Website URL</Form.Label>
            <Form.Control type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" required />
            <Form.Text className="text-muted">Include https:// at the start.</Form.Text>
          </Form.Group>
          <Form.Group className="mb-4">
            <Form.Label>Check every</Form.Label>
            <Form.Select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              <option value={1}>1 minute</option>
              <option value={5}>5 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={30}>30 minutes</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-4">
  <Form.Label>Priority (used by Priority scheduling)</Form.Label>
  <Form.Select value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
    <option value={1}>1 - High</option>
    <option value={2}>2 - Medium</option>
    <option value={3}>3 - Low</option>
  </Form.Select>
</Form.Group>
          <Button type="submit" className="btn-brand w-100 py-2" disabled={loading}>
            {loading ? "Saving..." : isEdit ? "Update Monitor" : "Save Monitor"}
          </Button>
        </Form>
      </div>
    </Container>
  );
}

export default AddMonitor;