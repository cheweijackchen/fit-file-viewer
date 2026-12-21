/** Replaces characters that are invalid in file names; falls back to `activity` when nothing is left. */
export function sanitizeFileName(name: string | null | undefined): string {
  return (name ?? '').replace(/[\\/:*?"<>|%]/g, '_').trim() || 'activity'
}
