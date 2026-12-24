export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg className="arrow" viewBox="0 0 20 12" aria-hidden="true" style={down ? { rotate: "90deg" } : undefined}>
      <path d="M0 6h18M13 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function Crosshair() {
  return (
    <svg className="crosshair" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="24" cy="24" r="17" />
      <path d="M24 0v14M24 34v14M0 24h14M34 24h14" />
      <circle cx="24" cy="24" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}
