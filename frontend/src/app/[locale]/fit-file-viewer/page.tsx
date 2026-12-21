'use client'

import { Card, Center, Container, Loader, Stack, useMantineTheme } from '@mantine/core'
import dynamic from 'next/dynamic'
import { AltitudeTrendCard } from '@/components/AltitudeTrendCard'
import { FitFileUploader } from '@/components/FitFileUploader'
import { HeartRateZoneCard } from '@/components/HeartRateZoneCard'
import { RecordsCard } from '@/components/RecordsCard'
import { type TrackData } from '@/model/map'
import { useFitDataStore } from '@/store/app/useFitDataStore'
import { ActivityTitleBar } from './components/ActivityTitleBar'
import { Banner } from './components/Banner'
import { FileSourceGuide } from './components/FileSourceGuide'
import { SummarySection } from './components/SummarySection'

const MapNoSSR = dynamic(() => import('@/components/FitTrackMap').then((mod) => mod.FitTrackMap), {
  ssr: false,
  loading: () => (
    <Card
      radius="md"
      className="w-full h-125 lg:h-full"
    >
      <Loader className="m-auto" />
    </Card>
  )
})

export default function FitFileViewerPage() {
  const theme = useMantineTheme()

  const fitData = useFitDataStore.use.fitData()
  const hasFitData = !!fitData

  return (
    <>
      {hasFitData
        ? (
          <Container
            size="xxl"
            className="py-4"
            px={24}
          >
            <ActivityTitleBar />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4">
              <div className="lg:col-span-7 2xl:col-span-6">
                <Stack gap="md">
                  <SummarySection></SummarySection>
                  <HeartRateZoneCard fitData={fitData}></HeartRateZoneCard>
                </Stack>
              </div>
              <div className="lg:col-span-5 2xl:col-span-6">
                <MapNoSSR
                  className="z-0 h-125 lg:h-full lg:min-h-170"
                  tracks={{
                    id: 'the-only-track',
                    ...fitData,
                    records: fitData.records ?? []
                  } as TrackData}
                  trackColors={[theme.colors.yellow[5]]}
                  borderedTrack={true}
                />
              </div>
              <div className="lg:col-span-12">
                <AltitudeTrendCard records={fitData.records ?? []}></AltitudeTrendCard>
              </div>
              <div className="lg:col-span-12">
                <RecordsCard records={fitData.records ?? []}></RecordsCard>
              </div>
            </div>
          </Container>
        )
        : (
          <Container
            size="xxl"
            px={0}
          >
            <Banner className="pt-20 px-6 pb-12"></Banner>
            <Center className="pt-6 pb-4 px-6">
              <FitFileUploader className="w-full"></FitFileUploader>
            </Center>
            <FileSourceGuide className="pb-20 px-6"></FileSourceGuide>
          </Container>
        )}
    </>
  )
}
