import type FitParser from 'fit-file-parser'

export type OriginalParsedFit = Awaited<ReturnType<InstanceType<typeof FitParser>['parseAsync']>>
export type ParsedRecord = Omit<NonNullable<OriginalParsedFit['records']>[number], 'timestamp'> & {
  // fit-file-package has wrong type for time.
  // Optional: GPX route files (planned routes) carry no timestamps.
  timestamp?: Date;
}
type OriginalSession = NonNullable<OriginalParsedFit['sessions']>[number]
export type ParsedSession = Partial<Omit<OriginalSession, 'start_time'>> & {
  start_time?: Date; // typed as string by fit-file-parser, actually a Date
}

// Partial: GPX-derived data only provides records and sessions (no device / profile / zones info)
export type ParsedFit = Partial<Omit<OriginalParsedFit, 'records' | 'sessions'>> & {
  records?: ParsedRecord[];
  sessions?: ParsedSession[];
}
