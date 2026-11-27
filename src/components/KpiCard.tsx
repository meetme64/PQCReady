interface KpiCardProps {
  label: string;
  value: string;
  caption?: string;
}

export function KpiCard({ label, value, caption }: KpiCardProps) {
  return (
    <div className="card kpi-card">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {caption && <div className="kpi-caption">{caption}</div>}
    </div>
  );
}
