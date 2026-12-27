import { useEffect, useState } from 'react'
import { getAccuracy } from '../services/predictionService'
import type { PublicAccuracy } from '../types/predictions'

/** How accurate the estimates are. null while loading, and when it could not load: the page works without it. */
export function usePublicAccuracy(): PublicAccuracy | null {
  const [accuracy, setAccuracy] = useState<PublicAccuracy | null>(null)

  useEffect(() => {
    let active = true
    getAccuracy()
      .then((result) => {
        if (active) setAccuracy(result)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return accuracy
}
