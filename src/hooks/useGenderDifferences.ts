import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchGenderDifferenceCatalog,
  fetchGenderSpriteBatch,
  type GenderDifferenceEntry,
  type GenderDifferenceSpriteSet,
} from '../lib/gender-differences'

const SPRITE_CHUNK_SIZE = 24

export function useGenderDifferenceCatalog() {
  const [data, setData] = useState<GenderDifferenceEntry[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    fetchGenderDifferenceCatalog(controller.signal)
      .then((entries) => {
        if (!controller.signal.aborted) setData(entries)
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError' && !controller.signal.aborted) {
          setError(reason)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [retryToken])

  const retry = useCallback(() => setRetryToken((value) => value + 1), [])
  return { data, loading, error, retry }
}

export function useGenderDifferenceSprites(pokemonNames: string[]) {
  const key = pokemonNames.join(',')
  const stableNames = useMemo(() => (key ? key.split(',') : []), [key])
  const [data, setData] = useState<Record<string, GenderDifferenceSpriteSet>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (stableNames.length === 0) return
    const controller = new AbortController()
    setError(null)
    setLoading(true)

    const loadChunks = async () => {
      for (let index = 0; index < stableNames.length; index += SPRITE_CHUNK_SIZE) {
        if (controller.signal.aborted) return
        const chunk = stableNames.slice(index, index + SPRITE_CHUNK_SIZE)
        const batch = await fetchGenderSpriteBatch(chunk, controller.signal)
        if (!controller.signal.aborted) {
          setData((current) => ({ ...current, ...batch }))
        }
      }
    }

    loadChunks()
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError' && !controller.signal.aborted) {
          setError(reason)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [retryToken, stableNames])

  const retry = useCallback(() => setRetryToken((value) => value + 1), [])
  return { data, loading, error, retry }
}
