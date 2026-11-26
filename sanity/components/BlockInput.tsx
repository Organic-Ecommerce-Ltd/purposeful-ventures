import {useCallback} from 'react'
import {FormCallbacksProvider, PatchEvent, set, useFormCallbacks, type FormPatch, type ObjectInputProps} from 'sanity'

/** Fields whose changes don't change what a block says, so they don't count as an edit. */
const NOT_EDITS = new Set(['lifespan', 'enabled', 'editedAt'])

/** The patches, plus the time in `editedAt` when any of them edits the block (rather than its status). */
export function withEditStamp(patches: FormPatch[], now: string): FormPatch[] {
  const edits = patches.some((patch) => !NOT_EDITS.has(String(patch.path[0] ?? '')))
  return edits ? [...patches, set(now, ['editedAt'])] : patches
}

const DAY = 24 * 60 * 60 * 1000
const dateFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric'})
const ago = new Intl.RelativeTimeFormat('en-GB', {numeric: 'auto'})

/** "Last edited 3 Nov 2026, 23 days ago." */
export function lastEditedNote(editedAt: string | undefined, today = new Date()): string {
  const edited = editedAt ? new Date(editedAt) : null
  if (!edited || Number.isNaN(edited.getTime())) {
    return 'No edit recorded yet: the date is kept from the next change to this block.'
  }
  const startOf = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  const days = Math.round((startOf(today) - startOf(edited)) / DAY)
  const when = days < 60 ? ago.format(-days, 'day') : ago.format(-Math.round(days / 30.44), 'month')
  return `Last edited ${dateFormat.format(edited)}, ${when}.`
}

/**
 * A block's form. Every change made in it stamps the time in the block's hidden `editedAt`, and a
 * time-sensitive block says at the top when that was, so an editor can tell whether it is still current.
 *
 * Fields inside the block send their changes through the form's callbacks (not this input's `onChange`), so
 * this wraps those: here they are relative to the block. The on/off switch in the list of blocks goes round it,
 * and choosing a lifespan isn't counted (`withEditStamp`). Plain elements only: see GlobalBlockInput.tsx.
 */
export function BlockInput(props: ObjectInputProps) {
  const callbacks = useFormCallbacks()
  const {onChange: parentChange} = callbacks
  const {onChange: inputChange} = props

  const onChange = useCallback(
    (event: PatchEvent) => parentChange(PatchEvent.from(withEditStamp(event.patches, new Date().toISOString()))),
    [parentChange],
  )
  const onInputChange = useCallback(
    (patch: FormPatch | FormPatch[] | PatchEvent) =>
      inputChange(withEditStamp(PatchEvent.from(patch).patches, new Date().toISOString())),
    [inputChange],
  )

  const value = props.value as {lifespan?: string; editedAt?: string} | undefined

  return (
    <FormCallbacksProvider {...callbacks} onChange={onChange}>
      {value?.lifespan === 'timeSensitive' ? (
        <div
          role="note"
          style={{
            margin: '0 0 1.25rem',
            padding: '0.75rem 1rem',
            borderRadius: '0.25rem',
            borderLeft: '0.375rem solid #b45309',
            background: '#fdf0dc',
            color: '#4a2a05',
            fontSize: '0.875rem',
            lineHeight: 1.45,
          }}
        >
          <strong>Time-sensitive.</strong> {lastEditedNote(value.editedAt)} Check it is still right, or switch it off in
          the list of blocks.
        </div>
      ) : null}
      {props.renderDefault({...props, onChange: onInputChange})}
    </FormCallbacksProvider>
  )
}
