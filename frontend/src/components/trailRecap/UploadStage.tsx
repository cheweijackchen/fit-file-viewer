'use client'

import { Alert, Button, FileButton, Loader, Title, UnstyledButton } from '@mantine/core'
import { Dropzone } from '@mantine/dropzone'
import { IconUpload } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import { MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import { useTrailRecapRouteLoader } from '@/hooks/trailRecap/useTrailRecapRouteLoader'
import { PhoneFrame } from './PhoneFrame'
import { ShowcaseShot } from './ShowcaseShot'

/** The first page: pick (or drop) a route file, or try the demo route. */
export function UploadStage() {
  const t = useTranslations('trail-recap.upload')
  const loader = useTrailRecapRouteLoader()
  const resetRef = useRef<() => void>(null)

  function handleFile(file: File | null | undefined) {
    if (file) {
      void loader.loadFile(file)
      // So picking the same file again (after an error) is noticed.
      resetRef.current?.()
    }
  }

  const icon = loader.loading
    ? (
      <Loader
        size={24}
        color="currentColor"
      />
    )
    : (
      <IconUpload
        aria-hidden
        size={24}
      />
    )

  return (
    // No `accept`: a wrong file should reach the loader, which says why it is refused.
    <Dropzone
      enablePointerEvents
      activateOnClick={false}
      activateOnKeyboard={false}
      useFsAccessApi={false}
      classNames={{
        root: 'flex flex-1 flex-col rounded-none! border-0! bg-transparent! p-0! cursor-default!',
        inner: 'flex flex-1 flex-col',
      }}
      onDrop={files => handleFile(files[0])}
    >
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-between justify-items-center gap-4 px-6 py-5 lg:grid-cols-2 lg:grid-rows-[auto_auto] lg:content-center lg:justify-items-stretch lg:gap-x-20 lg:gap-y-7 lg:px-8">
        <div className="flex flex-col gap-2 text-center lg:gap-3 lg:self-end lg:text-left">
          <Title
            order={1}
            className="text-2xl! leading-snug! whitespace-pre-line lg:text-[min(2.75rem,calc(4.4vw_-_6px))]!"
          >
            {t.rich('heading', {
              highlight: chunks => <span className="text-(--mantine-color-yellow-6) dark:text-(--mantine-color-yellow-5)">{chunks}</span>,
            })}
          </Title>
          <p className="m-0 text-sm leading-relaxed text-balance break-keep text-(--mantine-color-dimmed) lg:text-base">{t('tagline')}</p>
        </div>

        <PhoneFrame className="w-[clamp(8rem,28dvh,13rem)] self-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:w-[clamp(15rem,36dvh,19rem)] lg:justify-self-center">
          <ShowcaseShot />
        </PhoneFrame>

        <div className="flex w-full max-w-md flex-col gap-3 lg:max-w-none lg:gap-5 lg:self-start">
          {loader.errorMessage && (
            <Alert
              color="red"
              role="alert"
            >
              {loader.errorMessage}
            </Alert>
          )}

          <FileButton
            resetRef={resetRef}
            accept=".fit,.gpx,.zip"
            onChange={handleFile}
          >
            {props => (
              <>
                <Button
                  {...props}
                  size="lg"
                  className="h-14! shrink-0 text-white! lg:hidden!"
                  leftSection={icon}
                >
                  {t('choose')}
                </Button>
                <UnstyledButton
                  {...props}
                  className="group hidden! min-h-55 flex-col items-center justify-center gap-3.5 rounded-2xl! border-2! border-dashed! border-(--mantine-color-default-border)! bg-(--mantine-color-default)! transition-colors duration-200 hover:border-(--mantine-color-yellow-5)! hover:bg-(--mantine-color-yellow-light)! lg:flex!"
                >
                  <span className="flex transition duration-200 group-hover:-translate-y-1 group-hover:text-(--mantine-color-yellow-6) motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
                    {icon}
                  </span>
                  <span className="text-lg font-bold">{t('drop')}</span>
                  <span className="text-sm text-(--mantine-color-dimmed)">{t('formats', { maxSize: MAX_FILE_SIZE_IN_MB })}</span>
                </UnstyledButton>
              </>
            )}
          </FileButton>

          <div className="flex flex-col items-center gap-1 lg:flex-row lg:flex-wrap lg:justify-between lg:gap-x-5">
            <Button
              variant="transparent"
              className="h-11! px-0! text-(--mantine-color-text)! underline underline-offset-4 transition-colors duration-200 hover:text-(--mantine-color-yellow-7)! dark:hover:text-(--mantine-color-yellow-5)!"
              onClick={loader.loadDemo}
            >
              {t('useDemo')}
            </Button>
            <p className="m-0 text-center text-[13px] leading-relaxed text-(--mantine-color-dimmed)">
              <span className="block lg:hidden">{t('formats', { maxSize: MAX_FILE_SIZE_IN_MB })}</span>
              {t('privacy')}
            </p>
          </div>
        </div>
      </main>
    </Dropzone>
  )
}
