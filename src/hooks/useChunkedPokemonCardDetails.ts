import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchPokemonCardDetails, type PokemonCardDetails } from '../lib/pokemon-card-catalog'

const DEFAULT_BATCH_SIZE = 20

/**
 * Loads lightweight Pokémon card details sequentially in bounded chunks so large
 * static lists reuse the shared card cache without exceeding batch or concurrency limits.
 */
export function useChunkedPokemonCardDetails(names: string[], batchSize = DEFAULT_BATCH_SIZE) {
  const key = names.join(',')
  const stableNames = useMemo(() => (key ? [...new Set(key.split(','))].sort() : []), [key])
  const [data, setData] = useState<Record<string, PokemonCardDetails>>({})
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(false)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (stableNames.length === 0) {
      setLoading(false)
      setError(null)
      return
    }

    const controller = new AbortController()
    let active = true
    setError(null)
    setLoading(true)

    const loadChunks = async () => {
      const safeBatchSize = Math.max(1, Math.min(32, batchSize))
      for (let index = 0; index < stableNames.length; index += safeBatchSize) {
        if (controller.signal.aborted) return
        const chunk = stableNames.slice(index, index + safeBatchSize)
        const details = await fetchPokemonCardDetails(chunk, 'pokemon', controller.signal)
        if (!active || controller.signal.aborted) return
        setData((current) => ({ ...current, ...details }))
      }
    }

    loadChunks()
      .catch((reason: unknown) => {
        if (!active || controller.signal.aborted) return
        if (reason instanceof Error && reason.name !== 'AbortError') setError(reason)
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [batchSize, retryToken, stableNames])

  const retry = useCallback(() => setRetryToken((value) => value + 1), [])
  return { data, error, loading, retry }
}
