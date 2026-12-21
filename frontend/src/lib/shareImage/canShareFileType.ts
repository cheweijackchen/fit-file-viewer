type ShareCapableNavigator = Pick<Navigator, 'share' | 'canShare'>

/** Whether the Web Share API can share a file of this MIME type (probed with an empty file). */
export function canShareFileType(nav: Partial<ShareCapableNavigator> | undefined, mimeType: string): boolean {
  if (!nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function') {
    return false
  }
  const extension = mimeType.split('/')[1] || 'bin'
  try {
    return nav.canShare({ files: [new File([], `probe.${extension}`, { type: mimeType })] })
  } catch {
    return false
  }
}
