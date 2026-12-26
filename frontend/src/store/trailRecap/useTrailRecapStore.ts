import { create } from 'zustand'
import { createTrailRecapSlice, type TrailRecapSlice } from './trailRecapSlice'
import { createSelectors } from '../utils'

const useTrailRecapStoreBase = create<TrailRecapSlice>()(createTrailRecapSlice)

export const useTrailRecapStore = createSelectors(useTrailRecapStoreBase)

export const useTrailRecapActions = useTrailRecapStore.use.actions
