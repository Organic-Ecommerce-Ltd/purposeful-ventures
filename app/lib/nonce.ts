import {createContext, useContext} from 'react'

/**
 * The nonce of this response's content security policy: inline scripts carry it, so the browser runs them
 * and nothing else (see security.server.ts). On the server app/entry.server.tsx provides it; in the browser
 * the root loader's data carries the same value, so hydration matches.
 */
const NonceContext = createContext<string | undefined>(undefined)

export const NonceProvider = NonceContext.Provider

export const useNonce = () => useContext(NonceContext)
