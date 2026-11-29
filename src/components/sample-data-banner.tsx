export function SampleDataBanner({ label, detail }: { label: string; detail: string }) {
  return (
    <p
      role="note"
      data-sample-banner=""
      className="mb-6 rounded-lg border border-line bg-sand-muted px-4 py-3 text-sm text-ink"
    >
      <strong className="font-display font-semibold">{label}</strong>
      <span className="mt-1 block text-ink-secondary">{detail}</span>
    </p>
  );
}
