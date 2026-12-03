import {createContext, useContext} from 'react'

/**
 * This response's CSP nonce (see security.server.ts). The server provides it in entry.server.tsx; the browser reads
 * the root loader's copy, so hydration matches.
 */
const NonceContext = createContext<string | undefined>(undefined)

export const NonceProvider = NonceContext.Provider

export const useNonce = () => useContext(NonceContext)
