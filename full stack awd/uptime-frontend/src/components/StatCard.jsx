function StatCard({ value, label, color, unit }) {
  return (
    <div className="card-soft stat-card">
      <div className="num" style={color ? { color } : undefined}>
        {value}
        {unit && <small className="fs-6"> {unit}</small>}
      </div>
      <div className="label">{label}</div>
    </div>
  );
}

export default StatCard;