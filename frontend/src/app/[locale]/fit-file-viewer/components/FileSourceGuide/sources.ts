import type { StaticImageData } from 'next/image'
import garminConnectImage from '@/assets/instructions/where-to-get-fit-file-in-garmin-connect.jpg'

export interface FileSource {
  /** 對應翻譯 key：sourceGuide.<id>.* */
  id: string;
  image: StaticImageData;
  stepCount: number;
}

export const FILE_SOURCES: readonly FileSource[] = [
  {
    id: 'garmin-connect',
    image: garminConnectImage,
    stepCount: 5 
  }
]
