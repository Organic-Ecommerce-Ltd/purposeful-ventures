import type {StatValue} from '~/lib/richtext'

/** A figure, its label and its source (the wireframes' stat atom). */
export function Stat({stat, className = ''}: {stat: StatValue | null | undefined; className?: string}) {
  if (!stat?.number) return null
  return (
    <div className={className}>
      <p className="type-display">{stat.number}</p>
      {stat.label ? <p className="mt-2 font-semibold">{stat.label}</p> : null}
      {stat.source ? <p className="mt-1 type-small text-muted">{stat.source}</p> : null}
    </div>
  )
}
