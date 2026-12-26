import { Button, Card, Text, Title } from '@mantine/core'
import { IconBrandGithub } from '@tabler/icons-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import campBoots from '@/assets/camp-boots.webp'
import AppLayout from '../../components/AppLayout'

const ISSUES_URL = 'https://github.com/cheweijackchen/trail-kit/issues'

const PARAGRAPHS = ['intro', 'origin', 'peaks', 'share', 'listening'] as const

type Props = { params: Promise<{ locale: string; }>; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: 'about',
  })
  return {
    title: `${t('title')} | TrailKit`,
    description: t('paragraphs.intro'),
  }
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: 'about',
  })

  return (
    <AppLayout>
      <article className="mx-auto grid w-full max-w-2xl gap-8 px-4 py-8 md:py-14 lg:max-w-6xl lg:grid-cols-[3fr_2fr] lg:items-start lg:gap-16">
        <div className="relative aspect-3/2 overflow-hidden rounded-(--mantine-radius-lg) lg:order-last lg:aspect-9/10">
          <Image
            fill
            priority
            src={campBoots}
            alt=""
            sizes="(max-width: 672px) 100vw, 720px"
            className="object-cover object-[78%_50%]"
          />
        </div>

        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-5">
            <Title order={1}>{t('title')}</Title>
            {PARAGRAPHS.map(key => (
              <Text
                key={key}
                className="leading-loose!"
              >
                {t(`paragraphs.${key}`)}
              </Text>
            ))}
          </div>

          <Card
            withBorder
            padding="xl"
            radius="md"
          >
            <div className="flex flex-col items-start gap-3">
              <Title
                order={2}
                size="h3"
              >
                {t('feedback.title')}
              </Title>
              <Text>{t('feedback.body')}</Text>
              <Button
                component="a"
                href={ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                color="yellow"
                mt="xs"
                leftSection={<IconBrandGithub size={18} />}
              >
                {t('feedback.button')}
              </Button>
            </div>
          </Card>
        </div>
      </article>
    </AppLayout>
  )
}
