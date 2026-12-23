/** The three holes of a ticket, for something that is on its way. */
export function Holes({ small, label }: { small?: boolean; label?: string }) {
  const size = small ? 6 : 13;
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center" style={{ gap: size * 0.7 }}>
      {[0, 1, 2].map((i) => (
        <span key={i} aria-hidden className="animate-hole rounded-full bg-current" style={{ width: size, height: size, animationDelay: `${i * 130}ms` }} />
      ))}
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

