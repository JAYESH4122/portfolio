type StampProps = { lines: string[]; note?: string; className?: string };

/** Red rubber stamp. Only the ink layer is worn; the text stays sharp HTML. */
export function Stamp({ lines, note, className = "" }: StampProps) {
  return (
    <span className={`stamp ${className}`}>
      <span className="stamp-title">
        {lines.map((line) => (
          <span key={line}>{line} </span>
        ))}
      </span>
      {note && <span className="stamp-note">{note}</span>}
    </span>
  );
}

export function RoundStamp() {
  return (
    <svg className="round-stamp" viewBox="0 0 150 150" aria-hidden="true">
      <defs>
        <path id="round-stamp-path" d="M75 75m-52.5 0a52.5 52.5 0 1 1 105 0a52.5 52.5 0 1 1-105 0" />
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="75" cy="75" r="74" />
        <circle cx="75" cy="75" r="43" />
      </g>
      <text>
        <textPath href="#round-stamp-path" textLength="322" lengthAdjust="spacing">
          Strategy • Engineering • Code •
        </textPath>
      </text>
    </svg>
  );
}
