/** Why a route file was refused; the UI translates these. */
export type TrailRouteErrorCode = 'unsupported-format' | 'too-large' | 'too-many-points' | 'parse-failed' | 'no-track'

export class TrailRouteError extends Error {
  constructor(public readonly code: TrailRouteErrorCode, options?: ErrorOptions) {
    super(`Trail Story route could not be loaded: ${code}`, options)
    this.name = 'TrailRouteError'
  }
}
