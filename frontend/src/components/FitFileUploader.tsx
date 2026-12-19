'use client'

import { Stack, Text } from '@mantine/core'
import { Dropzone, type FileWithPath } from '@mantine/dropzone'
import { notifications } from '@mantine/notifications'
import { IconBike, IconUpload, IconX } from '@tabler/icons-react'
import { parseGPX } from '@we-gold/gpxjs'
import FitParser from 'fit-file-parser'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { FIT_PARSER_LENGTH_UNIT, FIT_PARSER_SPEED_UNIT } from '@/constants/fitData'
import { GpxNoPointsError, gpxToParsedFit } from '@/lib/gpxToParsedFit'
import { type ParsedFit } from '@/model/fitParser'
import { useFitDataActions } from '@/store/app/useFitDataStore'

interface Props {
  className?: string;
  onSuccess?: () => void;
}

const MAX_FILE_SIZE_IN_BYTES = 5 * (1024 ** 2)
const FIT_EXTENSION = '.fit'
const GPX_EXTENSION = '.gpx'
// .fit has no registered MIME type, so match by extension; handleFile re-validates the extension.
const ACCEPTED_FILE_TYPES = {
  'application/octet-stream': [FIT_EXTENSION],
  'application/gpx+xml': [GPX_EXTENSION],
  'application/xml': [GPX_EXTENSION],
  'text/xml': [GPX_EXTENSION],
}

export function FitFileUploader({ className, onSuccess }: Props) {
  const [parseLoading, setParseLoading] = useState(false)
  const { setFileName, setFitData } = useFitDataActions()
  const t = useTranslations('fit-file-viewer')

  function onFileDrop(files: FileWithPath[]) {
    handleFile(files[0])
  }

  function showErrorNotification(message: string) {
    notifications.show({
      title: t('upload.parsingError'),
      message,
      color: 'red'
    })
  }

  function getErrorMessage(error: unknown): string {
    if (error instanceof GpxNoPointsError) {
      return t('upload.gpxNoPoints')
    }
    if (error instanceof Error && error.message) {
      return error.message
    }
    return typeof error === 'string' ? error : t('upload.gpxInvalid')
  }

  async function parseFitFile(file: File): Promise<ParsedFit> {
    const buffer = await file.arrayBuffer()
    const fitParser = new FitParser({
      force: true,
      mode: 'list',
      speedUnit: FIT_PARSER_SPEED_UNIT,
      lengthUnit: FIT_PARSER_LENGTH_UNIT
    })
    return await fitParser.parseAsync(buffer) as ParsedFit
  }

  async function parseGpxFile(file: File): Promise<ParsedFit> {
    const [gpx, error] = parseGPX(await file.text())
    if (error || !gpx) {
      throw error ?? new Error(t('upload.gpxInvalid'))
    }
    return gpxToParsedFit(gpx)
  }

  async function handleFile(file: File) {
    const name = file.name.toLowerCase()
    const isFit = name.endsWith(FIT_EXTENSION)
    const isGpx = name.endsWith(GPX_EXTENSION)
    if (!isFit && !isGpx) {
      showErrorNotification(t('upload.unsupportedFormat'))
      return
    }

    try {
      setParseLoading(true)
      const data = isFit ? await parseFitFile(file) : await parseGpxFile(file)
      setFitData(data)
      setFileName(file.name)
      onSuccess?.()
    } catch (error) {
      showErrorNotification(getErrorMessage(error))
    } finally {
      setParseLoading(false)
    }
  }

  function handleReject() {
    notifications.show({
      title: t('upload.rejectedTitle'),
      message: t('upload.rejectedMessage'),
      color: 'red'
    })
  }

  return (
    <Dropzone
      bg="yellow.4"
      bd="3px dashed yellow.2"
      className={className}
      maxSize={MAX_FILE_SIZE_IN_BYTES}
      loading={parseLoading}
      accept={ACCEPTED_FILE_TYPES}
      onDrop={onFileDrop}
      onReject={handleReject}
    >
      <Stack
        align="center"
        gap="xl"
        py="3xl"
        style={{ pointerEvents: 'none' }}
      >
        <div>
          <Dropzone.Accept>
            <IconUpload
              size={52}
              color="var(--mantine-color-yellow-8)"
              stroke={1.5}
            />
          </Dropzone.Accept>
          <Dropzone.Reject>
            <IconX
              size={52}
              color="var(--mantine-color-red-6)"
              stroke={1.5}
            />
          </Dropzone.Reject>
          <Dropzone.Idle>
            <IconBike
              size={52}
              color="white"
              stroke={1.5}
            />
          </Dropzone.Idle>
        </div>

        <Stack
          align="center"
          gap={0}
        >
          <Text
            size="xl"
            c="white"
            fw="600"
            ff="mono"
          >
            {t('upload.instruction')}
          </Text>
          <Text
            size="sm"
            c="dimmed"
            mt="xs"
            ff="mono"
            className="max-w-120"
          >
            {t('upload.hint')}
          </Text>
        </Stack>
      </Stack>
    </Dropzone >
  )
}
