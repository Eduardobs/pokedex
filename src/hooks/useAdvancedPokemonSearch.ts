import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  defaultAdvancedSearchDeps,
  executeAdvancedSearch,
  hasActiveCriteria,
  serializeAdvancedSearchParams,
  type AdvancedSearchDeps,
  type AdvancedSearchQuery,
  type AdvancedSearchResult,
} from '../lib/advanced-search'
import { pokemonSortNeedsDetails } from '../lib/pokemon-sort'

const EMPTY_RESULT: AdvancedSearchResult = {
  items: [],
  sortDetails: null,
  evaluations: [],
  suggestions: [],
}

export function useAdvancedPokemonSearch(
  query: AdvancedSearchQuery,
  deps: AdvancedSearchDeps = defaultAdvancedSearchDeps,
) {
  const active = hasActiveCriteria(query)
  const needsSortDetails = pokemonSortNeedsDetails(query.sort)
  const querySignature = useMemo(() => {
    const filterOnly = serializeAdvancedSearchParams({
      ...query,
      sort: needsSortDetails ? 'total' : 'number',
      order: 'asc',
      shiny: false,
    })
    return filterOnly.toString()
  }, [needsSortDetails, query])

  const [state, setState] = useState<{
    signature: string
    result: AdvancedSearchResult
    loading: boolean
    error: Error | null
  }>({
    signature: '',
    result: EMPTY_RESULT,
    loading: false,
    error: null,
  })
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (!active) {
      setState({ signature: '', result: EMPTY_RESULT, loading: false, error: null })
      return
    }

    const controller = new AbortController()
    setState((current) => ({
      signature: querySignature,
      result: current.signature === querySignature ? current.result : EMPTY_RESULT,
      loading: true,
      error: null,
    }))

    executeAdvancedSearch(query, deps, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setState({ signature: querySignature, result, loading: false, error: null })
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        if (reason instanceof Error && reason.name === 'AbortError') return
        setState({
          signature: querySignature,
          result: EMPTY_RESULT,
          loading: false,
          error: reason instanceof Error ? reason : new Error('Advanced search failed.'),
        })
      })

    return () => controller.abort()
    // querySignature captures every filter field and whether sort details are needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, deps, querySignature, retryToken])

  const retry = useCallback(() => setRetryToken((count) => count + 1), [])

  return {
    active,
    items: state.result.items,
    sortDetails: state.result.sortDetails,
    evaluations: state.result.evaluations,
    suggestions: state.result.suggestions,
    loading: active && (state.loading || state.signature !== querySignature),
    error: state.error,
    retry,
  }
}
