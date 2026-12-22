export function Brand({ className = "" }: { className?: string }) {
  return (
    <div className={`brand-block ${className}`}>
      <div aria-hidden="true" className="brand-mark">PF</div>
      <div>
        <strong>ProcureFlow</strong>
        <span>Sourcing workspace</span>
      </div>
    </div>
  );
}
