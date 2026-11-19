import {useEffect, useState, type CSSProperties, type FormEvent} from 'react'
import {getPublishedId, useClient, useDocumentStore} from 'sanity'
import {IntentLink} from 'sanity/router'
import type {UserViewComponent} from 'sanity/structure'
import {getPublicEnv} from '../env'
import {API_VERSION} from '../siteConfig'
import {
  ADDRESSES_QUERY,
  addAddress,
  checkNewAddress,
  removeAddress,
  toAddresses,
  type Address,
  type AddressRow,
} from '../shortAddresses'

/**
 * The "Addresses" tab on pages and posts: the other addresses that lead here (short ones editors add, old
 * ones from when it moved), and a form to add one. Each is a redirect document (../shortAddresses.ts), so
 * they also appear under Redirects. Plain elements only (no @sanity/ui): this file is bundled into the
 * Studio, which loads its own copy of the UI library from Sanity's CDN. Colours come from the Studio's
 * theme variables, so it reads in light and dark.
 */
export const AddressesView: UserViewComponent = ({documentId, document, schemaType}) => {
  const id = getPublishedId(documentId)
  const client = useClient({apiVersion: API_VERSION})
  const addresses = useAddresses(id)
  const [value, setValue] = useState('')
  const [permanent, setPermanent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{error: boolean; text: string} | null>(null)
  const noun = schemaType.name === 'post' ? 'post' : 'page'

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true)
    setStatus(null)
    try {
      const done = await work()
      if (done) setStatus({error: false, text: done})
    } catch (error) {
      setStatus({error: true, text: `That didn’t work: ${error instanceof Error ? error.message : String(error)}`})
    } finally {
      setBusy(false)
    }
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const checked = await checkNewAddress(client, value)
      if (checked.path === undefined) {
        setStatus({error: true, text: checked.problem})
        return null
      }
      await addAddress(client, {path: checked.path, id, permanent})
      setValue('')
      return `${checked.path} now leads to this ${noun}.`
    })
  }

  const remove = (address: Address) => {
    if (!window.confirm(`Remove ${address.from}? Anyone who uses it will get “page not found”.`)) return
    void run(async () => {
      await removeAddress(client, address.id)
      return `${address.from} removed.`
    })
  }

  return (
    <div style={{padding: '1.5rem', maxWidth: '40rem', fontSize: '0.875rem', lineHeight: 1.5}}>
      <h2 style={{fontSize: '1rem', margin: '0 0 0.25rem'}}>Other addresses for this {noun}</h2>
      <p style={{...muted, margin: '0 0 1rem'}}>
        Each sends visitors here: short addresses for print or campaigns, and old addresses kept from when the {noun}{' '}
        moved. They’re redirects, so they also appear under Redirects.
      </p>
      {!document.published && (
        <p style={{...note, margin: '0 0 1rem'}}>
          This {noun} isn’t published yet, so these addresses lead to “page not found” until it is.
        </p>
      )}

      <AddressList addresses={addresses} busy={busy} onRemove={remove} />

      <form onSubmit={add} style={{marginTop: '1.5rem', display: 'grid', gap: '0.5rem'}}>
        <label htmlFor="new-address" style={{fontWeight: 600}}>
          Add a short address
        </label>
        <div style={{display: 'flex', gap: '0.5rem'}}>
          <input
            id="new-address"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="/give"
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            style={input}
          />
          <button type="submit" disabled={busy || !value.trim()} style={button}>
            Add
          </button>
        </div>
        <label style={{display: 'flex', gap: '0.5rem', alignItems: 'flex-start'}}>
          <input
            type="checkbox"
            checked={permanent}
            onChange={(event) => setPermanent(event.target.checked)}
            disabled={busy}
            style={{marginTop: '0.2rem'}}
          />
          <span>
            Permanent (301)
            <span style={{...muted, display: 'block'}}>
              Leave off for addresses you might point elsewhere later: browsers remember a permanent one for a long
              time. Addresses are case-sensitive, so use lower case.
            </span>
          </span>
        </label>
        {status && (
          <p
            role="status"
            style={{margin: 0, color: status.error ? 'var(--card-badge-critical-fg-color, #c4314b)' : undefined}}
          >
            {status.text}
          </p>
        )}
        <p style={{...muted, margin: 0}}>It works as soon as it’s added: there’s nothing to publish.</p>
      </form>
    </div>
  )
}

function AddressList({
  addresses,
  busy,
  onRemove,
}: {
  addresses: Address[] | null
  busy: boolean
  onRemove: (address: Address) => void
}) {
  if (!addresses) return <p style={muted}>Loading…</p>
  if (!addresses.length) return <p style={muted}>None yet.</p>

  const origin = siteOrigin()
  return (
    <ul style={{listStyle: 'none', margin: 0, padding: 0, borderTop: border}}>
      {addresses.map((address) => (
        <li
          key={address.id}
          style={{display: 'flex', gap: '0.75rem', alignItems: 'baseline', padding: '0.625rem 0', borderBottom: border}}
        >
          <div style={{flex: 1, minWidth: 0}}>
            {address.live ? (
              <a href={`${origin}${address.from}`} target="_blank" rel="noreferrer" style={{wordBreak: 'break-all'}}>
                {address.from}
              </a>
            ) : (
              <span style={{wordBreak: 'break-all'}}>{address.from}</span>
            )}
            {address.anchor && <span style={muted}> → #{address.anchor}</span>}
            <div style={muted}>{describe(address)}</div>
          </div>
          <IntentLink intent="edit" params={{id: address.id, type: 'redirect'}} style={{whiteSpace: 'nowrap'}}>
            Edit
          </IntentLink>
          <button type="button" onClick={() => onRemove(address)} disabled={busy} style={linkButton}>
            Remove
          </button>
        </li>
      ))}
    </ul>
  )
}

/** What kind of address it is, in a few words. */
function describe(address: Address): string {
  const kind =
    address.origin === 'moved'
      ? 'Old address, kept when this moved'
      : address.origin === 'imported'
        ? 'Imported'
        : 'Added by an editor'
  const parts = [kind, address.permanent ? 'permanent (301)' : 'temporary (302)']
  if (!address.live) parts.push('draft: not live until published under Redirects')
  else if (address.draft) parts.push('has unpublished changes')
  return parts.join(' · ')
}

/** Where the site is, to link each address: the preview URL if set, else the Studio's own origin. */
function siteOrigin(): string {
  try {
    return getPublicEnv().previewUrl?.replace(/\/+$/, '') ?? window.location.origin
  } catch {
    return window.location.origin
  }
}

/** The redirects pointing at `id`, kept up to date as they change; null while loading. */
function useAddresses(id: string): Address[] | null {
  const documentStore = useDocumentStore()
  const [addresses, setAddresses] = useState<Address[] | null>(null)

  useEffect(() => {
    const subscription = documentStore
      .listenQuery(
        {fetch: ADDRESSES_QUERY, listen: `*[_type == "redirect"]`},
        {id},
        {perspective: 'raw', tag: 'page-addresses', throttleTime: 1_000},
      )
      .subscribe({
        next: (rows) => setAddresses(toAddresses(rows as AddressRow[] | null)),
        error: () => setAddresses([]),
      })
    return () => subscription.unsubscribe()
  }, [documentStore, id])

  return addresses
}

const border = '1px solid var(--card-border-color, rgba(128, 128, 128, 0.3))'
const muted: CSSProperties = {color: 'var(--card-muted-fg-color, #6e7683)', fontSize: '0.8125rem'}
const note: CSSProperties = {padding: '0.625rem 0.875rem', borderRadius: '0.25rem', border, borderLeftWidth: '0.25rem'}
const input: CSSProperties = {
  flex: 1,
  font: 'inherit',
  padding: '0.5rem 0.625rem',
  border,
  borderRadius: '0.25rem',
  background: 'transparent',
  color: 'inherit',
}
const button: CSSProperties = {
  font: 'inherit',
  fontWeight: 600,
  padding: '0.5rem 1rem',
  border,
  borderRadius: '0.25rem',
  background: 'var(--card-code-bg-color, rgba(128, 128, 128, 0.12))',
  color: 'inherit',
  cursor: 'pointer',
}
const linkButton: CSSProperties = {
  font: 'inherit',
  padding: 0,
  border: 0,
  background: 'none',
  color: 'inherit',
  textDecoration: 'underline',
  cursor: 'pointer',
}
