import {useState} from 'react'
import type {DocumentActionComponent, DocumentActionDescription, DocumentActionsContext} from 'sanity'
import {API_VERSION} from '../siteConfig'
import {describePlan, publishWithRedirects, type ConfirmRequest} from './redirectsOnPublish'

type Dialog = DocumentActionDescription['dialog']

/** What the confirmation says: plain elements, since it lives in a Studio dialog. */
export function RedirectsMessage({request}: {request: ConfirmRequest}) {
  if (request.kind === 'failed') {
    return (
      <div style={{display: 'grid', gap: 12}}>
        <p style={{margin: 0}}>The redirects for the old addresses couldn’t be made: {request.message}</p>
        <p style={{margin: 0}}>
          You can publish anyway, and add redirects by hand under Redirects (the old addresses will stop working until
          you do).
        </p>
      </div>
    )
  }
  const {headline, changes, note, left} = describePlan(request.plan)
  return (
    <div style={{display: 'grid', gap: 12}}>
      <p style={{margin: 0}}>{headline}</p>
      <ul style={{margin: 0, paddingLeft: 20}}>
        {changes.map((change) => (
          <li key={change}>{change}</li>
        ))}
      </ul>
      <p style={{margin: 0}}>{note}</p>
      {left.map((line) => (
        <p key={line} style={{margin: 0}}>
          {line}
        </p>
      ))}
    </div>
  )
}

/**
 * The Studio's Publish, extended: when publishing changes a page's or post's address, it first offers to
 * redirect the old addresses to it (see ./redirectsOnPublish.ts). Anything else publishes exactly as it
 * always did, with the same label, permissions, validation and sync state: only the click is wrapped.
 */
export function createPublishWithRedirects(
  original: DocumentActionComponent,
  context: Pick<DocumentActionsContext, 'getClient'>,
): DocumentActionComponent {
  const client = context.getClient({apiVersion: API_VERSION})

  const PublishWithRedirects: DocumentActionComponent = (props) => {
    const result = original(props)
    const [dialog, setDialog] = useState<Dialog>(null)
    const [busy, setBusy] = useState(false)
    if (!result) return result

    // Opens a confirmation, and settles when the editor answers it.
    const confirm = (request: ConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        const answer = (value: boolean) => () => {
          setDialog(null)
          resolve(value)
        }
        setDialog({
          type: 'confirm',
          tone: 'caution',
          message: <RedirectsMessage request={request} />,
          confirmButtonText: request.kind === 'failed' ? 'Publish anyway' : 'Publish and make the redirects',
          cancelButtonText: 'Cancel',
          onConfirm: answer(true),
          onCancel: answer(false),
        })
      })

    return {
      ...result,
      disabled: result.disabled || busy,
      dialog: dialog ?? result.dialog,
      onHandle: async () => {
        setBusy(true)
        try {
          await publishWithRedirects({
            client,
            target: {
              id: props.id,
              type: props.type,
              draft: props.draft,
              published: props.published,
              version: props.version,
            },
            publish: () => result.onHandle?.(),
            confirm,
          })
        } finally {
          setBusy(false)
        }
      },
    }
  }
  // So other code, and the Studio's own checks, still recognise it as the publish action.
  PublishWithRedirects.action = 'publish'
  return PublishWithRedirects
}
