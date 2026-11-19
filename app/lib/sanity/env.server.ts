import {createHmac} from 'node:crypto'
import {EnvError, getPublicEnv, type PublicEnv} from '../../../sanity/env'

export interface ServerEnv extends PublicEnv {
  /** Viewer-role token. Server only: never import this from code that reaches the browser. */
  readToken: string
  /** Signs the draft-mode cookie. */
  sessionSecret: string
}

function loadServerEnv(): ServerEnv {
  const problems: string[] = []

  let publicEnv: PublicEnv | undefined
  try {
    publicEnv = getPublicEnv()
  } catch (error) {
    if (!(error instanceof EnvError)) throw error
    problems.push(...error.problems)
  }

  const readToken = process.env.SANITY_API_READ_TOKEN
  if (!readToken) {
    problems.push(
      'SANITY_API_READ_TOKEN is not set (create a Viewer token at https://www.sanity.io/manage, under API > Tokens).',
    )
  }

  if (problems.length > 0 || !publicEnv || !readToken) throw new EnvError(problems)

  // The cookie only holds "draft mode on" and a perspective, but it is still signed. Deriving the
  // secret from the token keeps it stable across serverless cold starts and instances without
  // adding another variable. Set SESSION_SECRET to override.
  const sessionSecret =
    process.env.SESSION_SECRET || createHmac('sha256', readToken).update('sanity-draft-mode-cookie').digest('hex')

  return {...publicEnv, readToken, sessionSecret}
}

/** Validated once, when the server starts (entry.server.tsx imports this module). */
export const serverEnv = loadServerEnv()
