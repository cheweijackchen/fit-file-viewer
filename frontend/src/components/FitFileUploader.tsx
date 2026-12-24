'use client'

import { Stack, Text } from '@mantine/core'
import { Dropzone, type FileWithPath } from '@mantine/dropzone'
import { notifications } from '@mantine/notifications'
import { IconBike, IconUpload, IconX } from '@tabler/icons-react'
import FitParser from 'fit-file-parser'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { FIT_PARSER_LENGTH_UNIT, FIT_PARSER_SPEED_UNIT, MAX_FILE_SIZE_IN_BYTES, MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import { extractFitFromZip, ZipEntryTooLargeError, ZipNoFitFileError, ZipUnreadableError } from '@/lib/extractFitFromZip'
import { GpxMalformedError, GpxNoPointsError, gpxToParsedFit, parseGpxSource } from '@/lib/gpxToParsedFit'
import { type ParsedFit } from '@/model/fitParser'
import { useFitDataActions } from '@/store/app/useFitDataStore'

interface Props {
  className?: string;
  onSuccess?: () => void;
}

const FIT_EXTENSION = '.fit'
const GPX_EXTENSION = '.gpx'
// Deliberately undocumented fallback: Garmin Connect exports a .zip wrapping the .fit, so we
// quietly unpack it for users who don't know how to unzip. Never mention it in any UI text.
const ZIP_EXTENSION = '.zip'
// .fit has no registered MIME type, so match by extension; handleFile re-validates the extension.
const ACCEPTED_FILE_TYPES = {
  'application/octet-stream': [FIT_EXTENSION],
  'application/gpx+xml': [GPX_EXTENSION],
  'application/zip': [ZIP_EXTENSION],
  'application/x-zip-compressed': [ZIP_EXTENSION],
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
    if (error instanceof ZipNoFitFileError || error instanceof ZipUnreadableError) {
      return t('upload.unsupportedFormat')
    }
    if (error instanceof ZipEntryTooLargeError) {
      return t('upload.rejectedMessage', { maxSize: MAX_FILE_SIZE_IN_MB })
    }
    if (error instanceof GpxNoPointsError) {
      return t('upload.gpxNoPoints')
    }
    if (error instanceof GpxMalformedError) {
      return t('upload.gpxInvalid')
    }
    if (error instanceof Error && error.message) {
      return error.message
    }
    return typeof error === 'string' ? error : t('upload.gpxInvalid')
  }

  async function parseFitBuffer(buffer: ArrayBuffer | Uint8Array): Promise<ParsedFit> {
    const fitParser = new FitParser({
      force: true,
      mode: 'list',
      speedUnit: FIT_PARSER_SPEED_UNIT,
      lengthUnit: FIT_PARSER_LENGTH_UNIT
    })
    const arrayBuffer = buffer instanceof Uint8Array
      ? buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
      : buffer
    return await fitParser.parseAsync(arrayBuffer) as ParsedFit
  }

  async function parseGpxFile(file: File): Promise<ParsedFit> {
    return gpxToParsedFit(parseGpxSource(await file.text()))
  }

  async function handleFile(file: File) {
    const name = file.name.toLowerCase()
    const isFit = name.endsWith(FIT_EXTENSION)
    const isGpx = name.endsWith(GPX_EXTENSION)
    const isZip = name.endsWith(ZIP_EXTENSION)
    if (!isFit && !isGpx && !isZip) {
      showErrorNotification(t('upload.unsupportedFormat'))
      return
    }

    try {
      setParseLoading(true)
      let data: ParsedFit
      let displayName = file.name
      if (isZip) {
        const extracted = extractFitFromZip(new Uint8Array(await file.arrayBuffer()))
        data = await parseFitBuffer(extracted.data)
        displayName = extracted.fileName
      } else if (isFit) {
        data = await parseFitBuffer(await file.arrayBuffer())
      } else {
        data = await parseGpxFile(file)
      }
      setFitData(data)
      setFileName(displayName)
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
      message: t('upload.rejectedMessage', { maxSize: MAX_FILE_SIZE_IN_MB }),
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
            {t('upload.hint', { maxSize: MAX_FILE_SIZE_IN_MB })}
          </Text>
        </Stack>
      </Stack>
    </Dropzone >
  )
}
