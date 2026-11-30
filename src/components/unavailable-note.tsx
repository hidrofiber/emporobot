/** Quiet text for a control that does not exist yet. Not a link and not a button. */
export function UnavailableNote({
  label,
  soon,
  className,
}: {
  label: string;
  soon: string;
  className?: string;
}) {
  return (
    <span className={className ? `is-soon ${className}` : "is-soon"}>
      <span className="is-soon-label">{label}</span>
      <span className="soon-tag">
        <span className="sr">, </span>
        {soon}
      </span>
    </span>
  );
}
