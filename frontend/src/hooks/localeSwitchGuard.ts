'use client'

import { createContext, useContext } from 'react'

/** Decides about a language switch, which loads the page again: call `proceed` to let it happen. */
export type LocaleSwitchGuard = (proceed: () => void) => void

const LocaleSwitchGuardContext = createContext<LocaleSwitchGuard | null>(null)

/** Lets a page ask before the language menus inside it leave the page. */
export const LocaleSwitchGuardProvider = LocaleSwitchGuardContext.Provider

export function useLocaleSwitchGuard() {
  return useContext(LocaleSwitchGuardContext)
}
