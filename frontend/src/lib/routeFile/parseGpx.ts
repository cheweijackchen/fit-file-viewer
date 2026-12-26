import { parseGPXWithCustomParser, type ParsedGPX } from '@we-gold/gpxjs'
import { GpxMalformedError } from '@/lib/gpxToParsedFit'
import { TrailRouteError } from './routeError'
import { isPlausibleTime } from './sanitizeRoute'

/** About 41 hours at one point per second. A file within the upload limit can hold more, so this is checked too. */
export const MAX_GPX_POINTS = 150_000

const POINT_PARENTS: Readonly<Record<string, string>> = {
  trkpt: 'trk',
  rtept: 'rte',
}
/** An xsd:dateTime is far shorter. */
const MAX_TIME_LENGTH = 64
const CONTAINERS: ReadonlySet<string> = new Set(['trk', 'rte', 'wpt', 'trkpt', 'rtept'])
const POINTS: ReadonlySet<string> = new Set(['wpt', 'trkpt', 'rtept'])

/**
 * A `time` holds text only. Elements inside it are refused unread: reading `textContent` of every level of a deep nest
 * costs depth x text length.
 */
function isUsableTime(element: Element): boolean {
  if (element.firstElementChild) {
    return false
  }
  const value = element.textContent?.trim() ?? ''
  return value.length <= MAX_TIME_LENGTH && isPlausibleTime(new Date(value))
}

/**
 * One pass over the document before gpxjs: it searches the whole subtree of every track and point,
 * so nesting them makes its work quadratic (and counts points twice). Implausible `time`
 * elements are removed here so that no derived duration can use them.
 */
function sanitizeDocument(doc: Document, maxPoints: number): void {
  const stack: { element: Element; container: string | null; }[] = [{
    element: doc.documentElement,
    container: null
  }]
  const badTimes: Element[] = []
  let points = 0

  while (stack.length > 0) {
    const { element, container } = stack.pop()!
    const name = element.localName
    let inner = container

    if (CONTAINERS.has(name)) {
      if (container !== null && POINT_PARENTS[name] !== container) {
        throw new TrailRouteError('parse-failed', { cause: new Error(`GPX <${name}> nested in <${container}>`) })
      }
      inner = name
      if (POINTS.has(name) && ++points > maxPoints) {
        throw new TrailRouteError('too-many-points')
      }
    } else if (name === 'time') {
      if (!isUsableTime(element)) {
        badTimes.push(element)
      }
      continue
    }

    for (let child = element.firstElementChild; child; child = child.nextElementSibling) {
      stack.push({
        element: child,
        container: inner
      })
    }
  }
  badTimes.forEach(element => element.remove())
}

/** `parseGpxSource` with structure checks between XML parsing and GPX extraction. */
export function parseTrailGpx(source: string, maxPoints = MAX_GPX_POINTS): ParsedGPX {
  const [gpx, error] = parseGPXWithCustomParser(source, (text) => {
    const doc = new DOMParser().parseFromString(text, 'text/xml')
    if (doc.getElementsByTagName('parsererror').length > 0) {
      return null
    }
    sanitizeDocument(doc, maxPoints)
    return doc
  })
  if (error || !gpx) {
    throw new GpxMalformedError()
  }
  return gpx
}
