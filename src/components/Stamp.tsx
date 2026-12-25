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
