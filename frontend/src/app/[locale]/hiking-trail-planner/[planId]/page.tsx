'use client'

import { use } from 'react'
import { useHikingTrailHydration } from '@/store/hikingTrail/useHikingTrailStore'
import { PlanDetailContent } from './components/PlanDetailContent'
import { PlanLoadError } from './components/PlanLoadError'
import { PlanLoading } from './components/PlanLoading'

interface Props {
  params: Promise<{ planId: string; }>;
  searchParams: Promise<{ edit?: string; }>;
}

export default function PlanDetailPage({ params, searchParams }: Props) {
  const { planId } = use(params)
  const { edit } = use(searchParams)
  const hydration = useHikingTrailHydration()

  if (hydration === 'loading') {
    return <PlanLoading />
  }
  if (hydration === 'error') {
    return <PlanLoadError />
  }
  return (
    <PlanDetailContent
      planId={planId}
      edit={edit}
    />
  )
}
