interface StatusPillProps {
  value: string;
}

function toClassSuffix(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function StatusPill({ value }: StatusPillProps) {
  return <span className={`pill pill-${toClassSuffix(value)}`}>{value}</span>;
}
