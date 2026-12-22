type StageBarsProps = {
  stages: Array<{ label: string; count: number }>;
};

/** One bar per stage, on a shared scale, with the count always printed beside it. */
export function StageBars({ stages }: StageBarsProps) {
  const max = Math.max(...stages.map((stage) => stage.count), 1);

  return (
    <dl className="stage-bars">
      {stages.map((stage) => (
        <div key={stage.label}>
          <dt>{stage.label}</dt>
          <dd>
            <span aria-hidden="true" className="stage-track">
              {stage.count > 0 ? <span className="stage-fill" style={{ width: `${(stage.count / max) * 100}%` }} /> : null}
            </span>
            <span className="stage-count">{stage.count}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
