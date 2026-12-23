import { useState } from "react";
import { Form, Button, Alert } from "react-bootstrap";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await axios.post("http://localhost:3000/api/auth/login", { email, password });
      login(res.data.token, res.data.user);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Is the server running?");
    }
    setLoading(false);
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-side">
          <h2>Know the moment your site goes down.</h2>
          <p className="mb-4">Monitor your websites around the clock.</p>
          <ul className="list-unstyled">
            <li>✔ Automatic checks every minute</li>
            <li>✔ Instant email alerts</li>
            <li>✔ Uptime history and response times</li>
          </ul>
        </div>
        <div className="auth-form">
          <h3 className="page-title">Welcome back</h3>
          <p className="page-sub">Log in to your dashboard</p>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </Form.Group>
            <Form.Group className="mb-4">
              <Form.Label>Password</Form.Label>
              <Form.Control type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" required />
            </Form.Group>
            <div className="text-end mb-3" style={{ marginTop: "-16px" }}>
  <Link to="/forgot-password" className="small">Forgot password?</Link>
</div>
            <Button type="submit" className="btn-brand w-100 py-2" disabled={loading}>
              {loading ? "Logging in..." : "Login"}
            </Button>
          </Form>
          <p className="mt-4 mb-0 text-center text-muted">
            New here? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;