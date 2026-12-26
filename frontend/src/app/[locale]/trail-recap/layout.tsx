import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

type Props = { params: Promise<{ locale: string; }>; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: 'trail-recap',
  })
  return {
    title: `${t('title')} | TrailKit`,
    description: t('description'),
  }
}

export default function TrailRecapLayout({ children }: { children: React.ReactNode; }) {
  return children
}
