import type { Position } from '../types/queue'

/** A new reading, never a cached one. Rejects with a GeolocationPositionError. */
export function readPosition(): Promise<Position> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      reject,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 },
    ),
  )
}

/** GeolocationPositionError.PERMISSION_DENIED */
export function isPermissionDenied(error: unknown): boolean {
  return (error as GeolocationPositionError | null)?.code === 1
}
