/** Once around: turns a card over. */
export function Around() {
  return (
    <svg className="around" viewBox="0 0 20 16" aria-hidden="true">
      <path d="M17.5 8.5A7.6 4.6 0 1 1 13 4.2M9.6 1l3.8 3.2-3.6 3.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg className="arrow" viewBox="0 0 20 12" aria-hidden="true" style={down ? { rotate: "90deg" } : undefined}>
      <path d="M0 6h18M13 1l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
