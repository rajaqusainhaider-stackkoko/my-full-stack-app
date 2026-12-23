function StatusPill({ status, large }) {
  return (
    <span
      className={`status-pill status-${status}`}
      style={large ? { fontSize: "1rem" } : undefined}
    >
      {status}
    </span>
  );
}

export default StatusPill;