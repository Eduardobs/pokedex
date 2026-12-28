import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchEvolutionChainsBatch,
  fetchPokemonEvolutionIndex,
  MAX_EVOLUTION_CHAIN_BATCH_SIZE,
  type PokemonEvolutionIndex,
} from '../lib/evolution-line-catalog'
import type { EvolutionChain } from '../types'

export function usePokemonEvolutionIndex(enabled: boolean) {
  const [data, setData] = useState<PokemonEvolutionIndex | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      setError(false)
      return
    }
    if (data) {
      setLoading(false)
      return
    }

    const controller = new AbortController()
    setLoading(true)
    setError(false)
    fetchPokemonEvolutionIndex(controller.signal)
      .then((index) => {
        if (!controller.signal.aborted) setData(index)
      })
      .catch((reason: unknown) => {
        if (!(reason instanceof Error && reason.name === 'AbortError') && !controller.signal.aborted) {
          setError(true)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [data, enabled, retryToken])

  const retry = useCallback(() => {
    setData(null)
    setRetryToken((value) => value + 1)
  }, [])

  return { data, loading, error, retry }
}

export function useEvolutionChainsBatch(chainIds: number[], enabled: boolean) {
  const key = enabled
    ? [...new Set(chainIds.filter((id) => Number.isInteger(id) && id > 0))].sort((a, b) => a - b).join(',')
    : ''
  const stableIds = useMemo(() => (key ? key.split(',').map(Number) : []), [key])
  const [data, setData] = useState<Record<number, EvolutionChain>>({})
  const [failedIds, setFailedIds] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(false)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (!enabled || stableIds.length === 0) {
      setLoading(false)
      return
    }

    const controller = new AbortController()
    setLoading(true)

    const batches: number[][] = []
    for (let index = 0; index < stableIds.length; index += MAX_EVOLUTION_CHAIN_BATCH_SIZE) {
      batches.push(stableIds.slice(index, index + MAX_EVOLUTION_CHAIN_BATCH_SIZE))
    }

    void (async () => {
      try {
        for (const batch of batches) {
          if (controller.signal.aborted) return
          const chains = await fetchEvolutionChainsBatch(batch, controller.signal)
          if (controller.signal.aborted) return
          setData((current) => ({ ...current, ...chains }))
          setFailedIds((current) => {
            const next = { ...current }
            for (const id of batch) delete next[id]
            return next
          })
        }
      } catch (reason: unknown) {
        if (reason instanceof Error && reason.name === 'AbortError') return
        if (!controller.signal.aborted) {
          setFailedIds((current) => {
            const next = { ...current }
            for (const id of stableIds) {
              if (!data[id]) next[id] = true
            }
            return next
          })
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `data` is read only on error to mark missing IDs
  }, [enabled, retryToken, stableIds])

  const retry = useCallback(() => {
    setFailedIds({})
    setRetryToken((value) => value + 1)
  }, [])

  return { data, failedIds, loading, retry }
}
