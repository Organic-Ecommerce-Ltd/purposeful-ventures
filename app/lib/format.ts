import {stegaClean} from '@sanity/client/stega'

/** Fixed to UTC so the server and the browser render the same day. */
const dateFormat = new Intl.DateTimeFormat('en-GB', {dateStyle: 'long', timeZone: 'UTC'})

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(stegaClean(iso)))
}
