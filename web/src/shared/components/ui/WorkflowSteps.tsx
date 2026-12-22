import { Icon } from "@/shared/components/ui/Icon";

type WorkflowStepsProps = {
  label: string;
  /** The normal path, in order. */
  steps: string[];
  status: string;
};

const stoppedStatuses = ["rejected", "cancelled"];

export function WorkflowSteps({ label, steps, status }: WorkflowStepsProps) {
  const isStopped = stoppedStatuses.includes(status);
  // A rejected record was submitted first. A cancelled one may have stopped at any stage,
  // so only the first step is certain.
  const shownSteps = isStopped ? [...steps.slice(0, status === "rejected" ? 2 : 1), status] : steps;
  const currentIndex = shownSteps.indexOf(status);
  const isFinished = currentIndex === shownSteps.length - 1;

  return (
    <ol aria-label={label} className="workflow-steps">
      {shownSteps.map((step, index) => {
        const isCurrent = index === currentIndex;
        const isDone = index < currentIndex || (isCurrent && isFinished && !isStopped);
        const state = isCurrent && isStopped ? "stopped" : isDone ? "done" : isCurrent ? "current" : "upcoming";

        return (
          <li aria-current={isCurrent ? "step" : undefined} className={`workflow-step is-${state}`} key={step}>
            <span aria-hidden="true" className="workflow-marker">
              {state === "done" ? <Icon name="check" size={14} /> : state === "stopped" ? <Icon name="close" size={14} /> : index + 1}
            </span>
            <span className="workflow-label">{step}</span>
          </li>
        );
      })}
    </ol>
  );
}
