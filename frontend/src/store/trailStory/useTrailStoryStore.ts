import { create } from 'zustand'
import { createTrailStorySlice, type TrailStorySlice } from './trailStorySlice'
import { createSelectors } from '../utils'

const useTrailStoryStoreBase = create<TrailStorySlice>()(createTrailStorySlice)

export const useTrailStoryStore = createSelectors(useTrailStoryStoreBase)

export const useTrailStoryActions = useTrailStoryStore.use.actions
