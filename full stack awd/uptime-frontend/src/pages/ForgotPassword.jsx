import { useState } from "react";
import { Form, Button, Alert } from "react-bootstrap";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";

function ForgotPassword() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const sendCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await axios.post("http://localhost:3000/api/auth/forgot-password", { email });
      setMessage(res.data.message);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Is the server running?");
    }
    setLoading(false);
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await axios.post("http://localhost:3000/api/auth/reset-password", { email, otp, newPassword });
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.message || "Could not reset password");
    }
    setLoading(false);
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-side">
          <h2>Forgot your password?</h2>
          <p className="mb-4">No problem. We will email you a 6-digit code.</p>
          <ul className="list-unstyled">
            <li>✔ Step 1: enter your email</li>
            <li>✔ Step 2: enter the code and a new password</li>
            <li>✔ The code is valid for 10 minutes</li>
          </ul>
        </div>
        <div className="auth-form">
          <h3 className="page-title">Reset password</h3>
          <p className="page-sub">{step === 1 ? "Enter your account email" : "Check your inbox for the code"}</p>
          {error && <Alert variant="danger">{error}</Alert>}
          {message && step === 2 && <Alert variant="success">{message}</Alert>}

          {step === 1 ? (
            <Form onSubmit={sendCode}>
              <Form.Group className="mb-4">
                <Form.Label>Email</Form.Label>
                <Form.Control type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </Form.Group>
              <Button type="submit" className="btn-brand w-100 py-2" disabled={loading}>
                {loading ? "Sending..." : "Send code"}
              </Button>
            </Form>
          ) : (
            <Form onSubmit={resetPassword}>
              <Form.Group className="mb-3">
                <Form.Label>6-digit code</Form.Label>
                <Form.Control value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" maxLength={6} required />
              </Form.Group>
              <Form.Group className="mb-4">
                <Form.Label>New password</Form.Label>
                <Form.Control type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required />
              </Form.Group>
              <Button type="submit" className="btn-brand w-100 py-2" disabled={loading}>
                {loading ? "Updating..." : "Reset password"}
              </Button>
            </Form>
          )}

          <p className="mt-4 mb-0 text-center text-muted">
            <Link to="/login">Back to login</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;