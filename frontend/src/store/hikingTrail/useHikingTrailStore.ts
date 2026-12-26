import { get, set, del } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import createHikingTrailSlice, { type HikingTrailSlice } from './hikingTrailSlice'
import { createSelectors } from '../utils'

const idbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: (name, value) => set(name, value),
  removeItem: (name) => del(name),
}

// Kept outside the persisted store: setting state there would write over the plans that could not be read
let hydrationFailed = false
const hydrationErrorListeners = new Set<() => void>()

function setHydrationFailed(failed: boolean) {
  hydrationFailed = failed
  hydrationErrorListeners.forEach((listener) => listener())
}

const useHikingTrailStoreBase = create<HikingTrailSlice>()(
  persist(
    (...rest) => ({
      ...createHikingTrailSlice(...rest),
    }),
    {
      name: 'hiking-trail-planner',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({ plans: state.plans }),
      onRehydrateStorage: () => {
        setHydrationFailed(false)
        return (_state, error) => {
          // The server has no IndexedDB, so reading always fails there
          if (error && typeof window !== 'undefined') {
            console.error('Failed to read hiking plans from IndexedDB', error)
            setHydrationFailed(true)
          }
        }
      },
    },
  ),
)

export const useHikingTrailStore = createSelectors(useHikingTrailStoreBase)

export const useHikingTrailActions = useHikingTrailStore.use.actions

export type HydrationStatus = 'loading' | 'ready' | 'error'

function subscribeHydration(listener: () => void) {
  hydrationErrorListeners.add(listener)
  const unsubscribe = useHikingTrailStoreBase.persist.onFinishHydration(listener)
  return () => {
    hydrationErrorListeners.delete(listener)
    unsubscribe()
  }
}

function getHydrationStatus(): HydrationStatus {
  if (hydrationFailed) {
    return 'error'
  }
  return useHikingTrailStoreBase.persist.hasHydrated() ? 'ready' : 'loading'
}

/** Whether the saved plans have been read; do not edit them before this is 'ready'. */
export function useHikingTrailHydration(): HydrationStatus {
  return useSyncExternalStore(subscribeHydration, getHydrationStatus, () => 'loading')
}
