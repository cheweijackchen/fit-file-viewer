import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import AppLayout from '../../components/AppLayout'
import { ToolsOverview } from '../../components/tools/ToolsOverview'

type Props = { params: Promise<{ locale: string; }>; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: 'tools',
  })
  return {
    title: `${t('title')} | TrailKit`,
    description: t('intro'),
  }
}

export default function ToolsPage() {
  return (
    <AppLayout>
      <ToolsOverview />
    </AppLayout>
  )
}
