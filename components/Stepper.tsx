// Progress indicator for multi-step flows. Completed and reachable steps are
// buttons so a user can jump back without losing anything they entered.

export interface StepperStep {
  id: string;
  label: string;
}

export function Stepper({
  steps,
  current,
  reachable,
  onSelect,
  label = "Progress",
}: {
  steps: readonly StepperStep[];
  current: number;
  /// Highest step index the user may jump to.
  reachable: number;
  onSelect?: (index: number) => void;
  label?: string;
}) {
  return (
    <nav aria-label={label}>
      <p className="mb-2 text-xs text-neutral-400">
        Step {current + 1} of {steps.length}
      </p>
      <ol className="flex gap-2">
        {steps.map((step, i) => {
          const done = i < current;
          const active = i === current;
          const canJump = onSelect && i !== current && i <= reachable;
          const bar = done ? "bg-emerald-500" : active ? "bg-white" : "bg-neutral-800";
          const text = active ? "text-neutral-100" : done ? "text-emerald-300" : "text-neutral-500";
          const content = (
            <>
              <span className={`block h-1 rounded-full ${bar}`} />
              <span className={`mt-2 block text-[11px] leading-tight ${text}`}>
                <span className="sr-only">{done ? "Completed: " : active ? "Current: " : ""}</span>
                {step.label}
              </span>
            </>
          );
          return (
            <li key={step.id} className="flex-1" aria-current={active ? "step" : undefined}>
              {canJump ? (
                <button
                  type="button"
                  onClick={() => onSelect(i)}
                  className="block w-full text-left hover:opacity-80"
                >
                  {content}
                </button>
              ) : (
                <div>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
