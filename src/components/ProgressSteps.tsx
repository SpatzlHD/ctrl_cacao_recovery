import { CheckIcon } from './Icons'

const steps = ['Backup', 'Find funds', 'Recover']

export function ProgressSteps({ active }: { active: number }) {
  return (
    <ol className="progress-steps" aria-label="Recovery progress">
      {steps.map((step, index) => {
        const done = index < active
        const current = index === active
        return (
          <li
            key={step}
            className={done ? 'is-done' : current ? 'is-current' : undefined}
            aria-current={current ? 'step' : undefined}
          >
            <span className="step-marker">
              {done ? <CheckIcon width={14} height={14} /> : index + 1}
            </span>
            <span>{step}</span>
          </li>
        )
      })}
    </ol>
  )
}
