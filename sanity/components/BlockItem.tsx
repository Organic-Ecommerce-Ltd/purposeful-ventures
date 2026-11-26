import {ClockIcon} from '@sanity/icons/Clock'
import {set, type ObjectItemProps} from 'sanity'
import {LIFESPANS} from '../schemaTypes/blocks/shared'

type BlockValue = {lifespan?: string; enabled?: boolean}

/** How each lifespan looks in the list: a coloured pill with an icon, readable in light and dark mode. */
const LOOKS: Record<string, {background: string; color: string; icon: () => React.JSX.Element}> = {
  evergreen: {background: '#1f7a4d', color: '#fff', icon: LeafIcon},
  timeSensitive: {background: '#b45309', color: '#fff', icon: () => <ClockIcon />},
}

/**
 * A block in a list of blocks (a page's content, or a global block's one block): the usual row, then its
 * lifespan (evergreen or time-sensitive) and a switch that takes it off the site without deleting it. A block
 * that's switched off is greyed out. Plain elements only (no @sanity/ui): see GlobalBlockInput.tsx.
 */
export function BlockItem(props: ObjectItemProps) {
  const value = props.value as BlockValue | undefined
  const enabled = value?.enabled !== false
  const lifespan = LIFESPANS.find((option) => option.value === value?.lifespan)
  const look = lifespan && LOOKS[lifespan.value]
  const blockName = props.schemaType.title ?? 'block'

  return (
    <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
      <div style={{flex: 1, minWidth: 0, opacity: enabled ? 1 : 0.45}}>{props.renderDefault(props)}</div>

      {/* Just the icon, in a coloured circle; its name is in the tooltip and read out by screen readers. */}
      <span
        role="img"
        aria-label={lifespan?.title ?? 'No lifespan'}
        title={
          lifespan ? `${lifespan.title}: ${lifespan.description}` : 'No lifespan set: open the block to choose one.'
        }
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxSizing: 'border-box',
          width: '1.5rem',
          height: '1.5rem',
          borderRadius: '50%',
          fontSize: '1.125rem',
          opacity: enabled ? 1 : 0.6,
          ...(look
            ? {background: look.background, color: look.color}
            : {border: '1px dashed currentColor', opacity: 0.6}),
        }}
      >
        {look ? <look.icon /> : null}
      </span>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={`Show this ${blockName.toLowerCase()} on the site`}
        title={enabled ? 'On the site. Switch off to hide it without deleting it.' : 'Switched off: not on the site.'}
        disabled={props.readOnly}
        // The item's own onChange: its paths are relative to this block, wherever the list is.
        onClick={(event) => {
          event.stopPropagation()
          props.inputProps.onChange(set(!enabled, ['enabled']))
        }}
        onPointerDown={(event) => event.stopPropagation()}
        style={{
          position: 'relative',
          flexShrink: 0,
          width: '2.25rem',
          height: '1.25rem',
          marginRight: '0.25rem',
          padding: 0,
          border: 0,
          borderRadius: '999px',
          background: enabled ? '#1f7a4d' : '#8a8f98',
          cursor: props.readOnly ? 'not-allowed' : 'pointer',
          transition: 'background 120ms',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '0.125rem',
            left: enabled ? '1.125rem' : '0.125rem',
            width: '1rem',
            height: '1rem',
            borderRadius: '50%',
            background: '#fff',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.3)',
            transition: 'left 120ms',
          }}
        />
      </button>
    </div>
  )
}

/** A leaf, for evergreen (@sanity/icons has none). Sized like the icons beside it. */
function LeafIcon() {
  return (
    <svg width="1em" height="1em" viewBox="0 0 25 25" fill="none" aria-hidden="true">
      <path
        d="M6.5 18.5C6.5 11 11 6.5 19 6c.5 8-4 12.5-11 12.5M6.5 18.5 13 12"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
