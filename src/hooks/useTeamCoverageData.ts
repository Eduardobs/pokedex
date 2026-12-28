import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '../lib/api'
import { evictApiCache } from '../lib/api-client'
import { moveIdentifier, parseComparisonMove } from '../lib/move-comparison'
import { array, record, reference } from '../lib/resource-data'
import { isTeamPokemonEligible } from '../lib/team-pokemon-eligibility'
import { parseTeamPokemon, type TeamMember, type TeamPokemon } from '../lib/teams'

export interface CoverageMoveDetails {
  name: string
  type: string
  damageClass: string
  power: number | null
}

export interface CoverageTypeResource {
  pokemon: string[]
  moves: string[]
}

export function parseCoverageTypeResource(value: unknown): CoverageTypeResource {
  const data = record(value)
  const pokemon = [
    ...new Set(
      array(data.pokemon, 2000)
        .map((entry) => reference(record(entry).pokemon)?.name)
        .filter((name): name is string => Boolean(name && isTeamPokemonEligible(name))),
    ),
  ]
  const moves = [
    ...new Set(
      array(data.moves, 2000)
        .map((entry) => reference(entry)?.name)
        .filter((name): name is string => Boolean(name && moveIdentifier(name) === name)),
    ),
  ]
  return { pokemon, moves }
}

function parseCoverageMove(value: unknown): CoverageMoveDetails {
  const data = parseComparisonMove(value)
  const type = reference(data.type)!.name
  const damageClass = reference(data.damage_class)!.name
  const power = typeof data.power === 'number' ? data.power : null
  return {
    name: String(data.name),
    type,
    damageClass,
    power,
  }
}

export function useTeamCoverageData(members: readonly TeamMember[]) {
  const [pokemonByName, setPokemonByName] = useState<Record<string, TeamPokemon>>({})
  const [movesByName, setMovesByName] = useState<Record<string, CoverageMoveDetails>>({})
  const [loadingPokemon, setLoadingPokemon] = useState(false)
  const [loadingMoves, setLoadingMoves] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const pokemonRef = useRef(pokemonByName)
  const movesRef = useRef(movesByName)

  useEffect(() => {
    pokemonRef.current = pokemonByName
  }, [pokemonByName])

  useEffect(() => {
    movesRef.current = movesByName
  }, [movesByName])

  const pokemonNames = useMemo(() => [...new Set(members.map((member) => member.pokemon).filter(Boolean))], [members])
  const moveNames = useMemo(
    () => [
      ...new Set(
        members.flatMap((member) => member.moves.filter((move) => Boolean(move) && moveIdentifier(move) === move)),
      ),
    ],
    [members],
  )

  const pokemonSignature = pokemonNames.join('\0')
  const moveSignature = moveNames.join('\0')

  useEffect(() => {
    const missing = pokemonNames.filter((name) => !pokemonRef.current[name])
    if (!missing.length) {
      setLoadingPokemon(false)
      return
    }

    const controller = new AbortController()
    setLoadingPokemon(true)
    setHasError(false)

    Promise.allSettled(
      missing.map(async (name) => {
        const path = `pokemon/${encodeURIComponent(name)}`
        const raw = await apiFetch<unknown>(path, controller.signal)
        try {
          return [name, parseTeamPokemon(raw)] as const
        } catch (error) {
          evictApiCache(path)
          throw error
        }
      }),
    ).then((results) => {
      if (controller.signal.aborted) return
      const loaded: Record<string, TeamPokemon> = {}
      let failed = false
      for (const result of results) {
        if (result.status === 'fulfilled') {
          const [name, data] = result.value
          loaded[name] = data
        } else if (!(result.reason instanceof Error && result.reason.name === 'AbortError')) {
          failed = true
        }
      }
      if (Object.keys(loaded).length) {
        setPokemonByName((prev) => ({ ...prev, ...loaded }))
      }
      if (failed) setHasError(true)
      setLoadingPokemon(false)
    })

    return () => controller.abort()
    // pokemonSignature captures the exact list of unique pokemon names
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pokemonSignature, retryCount])

  useEffect(() => {
    const missing = moveNames.filter((name) => !movesRef.current[name])
    if (!missing.length) {
      setLoadingMoves(false)
      return
    }

    const controller = new AbortController()
    setLoadingMoves(true)
    setHasError(false)

    Promise.allSettled(
      missing.map(async (name) => {
        const path = `move/${encodeURIComponent(name)}`
        const raw = await apiFetch<unknown>(path, controller.signal)
        try {
          return [name, parseCoverageMove(raw)] as const
        } catch (error) {
          evictApiCache(path)
          throw error
        }
      }),
    ).then((results) => {
      if (controller.signal.aborted) return
      const loaded: Record<string, CoverageMoveDetails> = {}
      let failed = false
      for (const result of results) {
        if (result.status === 'fulfilled') {
          const [name, data] = result.value
          loaded[name] = data
        } else if (!(result.reason instanceof Error && result.reason.name === 'AbortError')) {
          failed = true
        }
      }
      if (Object.keys(loaded).length) {
        setMovesByName((prev) => ({ ...prev, ...loaded }))
      }
      if (failed) setHasError(true)
      setLoadingMoves(false)
    })

    return () => controller.abort()
    // moveSignature captures the exact list of unique move names
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moveSignature, retryCount])

  const retry = useCallback(() => {
    setHasError(false)
    setRetryCount((count) => count + 1)
  }, [])

  return {
    pokemonByName,
    movesByName,
    loading: loadingPokemon || loadingMoves,
    loadingPokemon,
    loadingMoves,
    hasError,
    retry,
  }
}
