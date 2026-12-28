import { GRAPHQL_API_URL, NETWORK, POKEAPI_ALTERNATE_POKEMON_ID_START } from '../config/app'
import type { NamedResource, Species } from '../types'
import { apiFetch, idFromUrl } from './api'
import { ApiError, readBoundedJsonResponse } from './api-client'
import { withNetworkSlot } from './network-limits'
import { defaultPokemonNameForSpecies } from './pokemon-species'
import { parseEggGroup, parseMoveLearners, parsePokemon } from './rest-validation'

const NAME_PATTERN = /^[a-z0-9-]{1,100}$/
const MAX_GRAPHQL_CANDIDATES = 400
const MAX_REST_FALLBACK_CANDIDATES = 24

const NON_BREEDING_FORM_PATTERN =
  /(?:^|-)(?:mega|gmax|totem|eternamax|primal|cap|rock-star|belle|pop-star|phd|libre|cosplay|starter|crowned|origin|busted|hangry|school|complete|ash|stellar|terastal|hero)(?:-|$)/

const DIRECT_METHOD_ORDER = ['level-up', 'machine', 'tutor'] as const
const EGG_LEARN_METHODS = new Set(['egg', 'light-ball-egg'])

const EGG_MOVE_PARENT_LEARN_METHODS_QUERY = `query EggMoveParentLearnMethods($moveName: String!, $pokemonNames: [String!]!) {
  pokemon(where: { name: { _in: $pokemonNames } }) {
    id
    name
    pokemonmoves(where: { move: { name: { _eq: $moveName } } }) {
      movelearnmethod { name }
      versiongroup { name }
    }
  }
}`

export type EggGroupDetail = {
  id: number
  name: string
  pokemon_species: NamedResource[]
}

export type MoveLearnersDetail = {
  id: number
  name: string
  learned_by_pokemon: NamedResource[]
}

export type EggBreedingStatus = 'breedable' | 'undiscovered' | 'undiscovered-baby' | 'ditto'

export type EggMoveParentCandidate = {
  id: number
  pokemonName: string
  speciesName: string
  sharedEggGroups: string[]
}

export type EggMoveParentEntry = {
  id: number
  pokemonName: string
  speciesName: string
  sharedEggGroups: string[]
  methods: string[]
  category: 'direct' | 'chain'
}

export type EggMoveParentsResult = {
  status: EggBreedingStatus
  eggGroups: string[]
  directParents: EggMoveParentEntry[]
  chainParents: EggMoveParentEntry[]
  methodDataSource: 'graphql' | 'rest' | 'none'
}

export type LearnMethodsByVersionGroup = Record<string, string[]>
export type LearnMethodsByPokemon = Record<string, LearnMethodsByVersionGroup>

type UnknownRecord = Record<string, unknown>

type InFlightMethodRequest = {
  controller: AbortController
  consumers: number
  promise: Promise<LearnMethodsByPokemon>
  settled: boolean
}

const learnMethodCache = new Map<string, LearnMethodsByPokemon>()
const inFlightLearnMethods = new Map<string, InFlightMethodRequest>()

const isRecord = (value: unknown): value is UnknownRecord =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export function clearEggMoveParentsCache() {
  learnMethodCache.clear()
}

export function isUndiscoveredEggGroup(name: string): boolean {
  return name === 'no-eggs' || name === 'undiscovered'
}

export function getEggBreedingStatus(
  species: Pick<Species, 'name' | 'egg_groups' | 'is_baby'> | null | undefined,
): EggBreedingStatus {
  if (!species) return 'breedable'
  const groupNames = species.egg_groups.map((group) => group.name)
  if (species.name === 'ditto' || groupNames.includes('ditto')) return 'ditto'
  if (groupNames.length === 0 || groupNames.every(isUndiscoveredEggGroup)) {
    return species.is_baby ? 'undiscovered-baby' : 'undiscovered'
  }
  return 'breedable'
}

export function getBreedableEggGroupNames(eggGroups: readonly NamedResource[]): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const group of eggGroups) {
    if (isUndiscoveredEggGroup(group.name) || group.name === 'ditto') continue
    if (!NAME_PATTERN.test(group.name) || seen.has(group.name)) continue
    seen.add(group.name)
    names.push(group.name)
  }
  return names
}

/**
 * Intersects the species belonging to the current Pokémon's Egg Groups with the
 * Pokémon returned by `move/:name`'s `learned_by_pokemon` list.
 */
export function intersectEggGroupMoveLearners(options: {
  currentPokemonName: string
  currentSpeciesName: string
  eggGroups: readonly EggGroupDetail[]
  learnedByPokemon: readonly NamedResource[]
}): EggMoveParentCandidate[] {
  const { currentPokemonName, currentSpeciesName, eggGroups, learnedByPokemon } = options
  if (eggGroups.length === 0 || learnedByPokemon.length === 0) return []

  type SpeciesRecord = { id: number; name: string; defaultPokemonName: string; eggGroups: Set<string> }
  const speciesByName = new Map<string, SpeciesRecord>()
  const speciesById = new Map<number, SpeciesRecord>()
  const speciesByDefaultPokemon = new Map<string, SpeciesRecord>()

  for (const group of eggGroups) {
    if (isUndiscoveredEggGroup(group.name) || group.name === 'ditto') continue
    for (const species of group.pokemon_species) {
      const speciesId = idFromUrl(species.url)
      let record = speciesByName.get(species.name)
      if (!record) {
        record = {
          id: Number.isInteger(speciesId) && speciesId > 0 ? speciesId : 0,
          name: species.name,
          defaultPokemonName: defaultPokemonNameForSpecies(species.name),
          eggGroups: new Set<string>(),
        }
        speciesByName.set(species.name, record)
        speciesByDefaultPokemon.set(record.defaultPokemonName, record)
        if (record.id > 0 && record.id < POKEAPI_ALTERNATE_POKEMON_ID_START) {
          speciesById.set(record.id, record)
        }
      }
      record.eggGroups.add(group.name)
    }
  }

  if (speciesByName.size === 0) return []

  const speciesPrefixOrder = [...speciesByName.values()].sort((left, right) => right.name.length - left.name.length)
  const currentDefaultName = defaultPokemonNameForSpecies(currentSpeciesName)
  const matched = new Map<string, EggMoveParentCandidate>()

  for (const learner of learnedByPokemon) {
    if (!NAME_PATTERN.test(learner.name)) continue
    const learnerId = idFromUrl(learner.url)
    const validLearnerId = Number.isInteger(learnerId) && learnerId > 0 ? learnerId : 0

    if (validLearnerId >= POKEAPI_ALTERNATE_POKEMON_ID_START && NON_BREEDING_FORM_PATTERN.test(learner.name)) {
      continue
    }

    let speciesRecord =
      speciesByName.get(learner.name) ??
      speciesByDefaultPokemon.get(learner.name) ??
      (validLearnerId > 0 && validLearnerId < POKEAPI_ALTERNATE_POKEMON_ID_START
        ? speciesById.get(validLearnerId)
        : undefined)

    if (!speciesRecord && validLearnerId >= POKEAPI_ALTERNATE_POKEMON_ID_START) {
      speciesRecord = speciesPrefixOrder.find((candidate) => learner.name.startsWith(`${candidate.name}-`))
    }

    if (!speciesRecord) continue

    // Exclude the current Pokémon itself from being listed as its own parent.
    if (
      learner.name === currentPokemonName ||
      (speciesRecord.name === currentSpeciesName && learner.name === currentDefaultName)
    ) {
      continue
    }

    if (matched.has(learner.name)) continue

    matched.set(learner.name, {
      id: validLearnerId || speciesRecord.id,
      pokemonName: learner.name,
      speciesName: speciesRecord.name,
      sharedEggGroups: [...speciesRecord.eggGroups],
    })
  }

  return [...matched.values()].sort(
    (left, right) => left.id - right.id || left.pokemonName.localeCompare(right.pokemonName),
  )
}

function sortDirectMethods(methods: readonly string[]): string[] {
  return [...methods].sort((left, right) => {
    const leftIndex = DIRECT_METHOD_ORDER.indexOf(left as (typeof DIRECT_METHOD_ORDER)[number])
    const rightIndex = DIRECT_METHOD_ORDER.indexOf(right as (typeof DIRECT_METHOD_ORDER)[number])
    const leftRank = leftIndex === -1 ? DIRECT_METHOD_ORDER.length : leftIndex
    const rightRank = rightIndex === -1 ? DIRECT_METHOD_ORDER.length : rightIndex
    return leftRank - rightRank || left.localeCompare(right)
  })
}

/**
 * Classifies compatible parent candidates into direct parents (level-up, machine, tutor)
 * and chain-breeding parents (egg-only) for the selected version group.
 */
export function classifyEggMoveParents(
  candidates: readonly EggMoveParentCandidate[],
  learnMethodsByPokemon: LearnMethodsByPokemon,
  versionGroup?: string,
): { directParents: EggMoveParentEntry[]; chainParents: EggMoveParentEntry[] } {
  const directParents: EggMoveParentEntry[] = []
  const chainParents: EggMoveParentEntry[] = []

  for (const candidate of candidates) {
    const byVersion = learnMethodsByPokemon[candidate.pokemonName]
    if (!byVersion) continue

    const rawMethods = versionGroup ? (byVersion[versionGroup] ?? []) : [...new Set(Object.values(byVersion).flat())]

    if (rawMethods.length === 0) continue

    const uniqueMethods = [...new Set(rawMethods)]
    const directMethods = uniqueMethods.filter((method) => !EGG_LEARN_METHODS.has(method))

    if (directMethods.length > 0) {
      directParents.push({
        ...candidate,
        methods: sortDirectMethods(directMethods),
        category: 'direct',
      })
    } else if (uniqueMethods.some((method) => EGG_LEARN_METHODS.has(method))) {
      chainParents.push({
        ...candidate,
        methods: ['egg'],
        category: 'chain',
      })
    }
  }

  return { directParents, chainParents }
}

export function parseEggMoveParentLearnMethods(
  payload: unknown,
  expectedNames: readonly string[],
): LearnMethodsByPokemon {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemon) ||
    payload.data.pokemon.length > MAX_GRAPHQL_CANDIDATES
  ) {
    throw new ApiError('PokéAPI returned invalid egg move parent data.', undefined, 'invalid-response')
  }

  const expected = new Set(expectedNames)
  const result: LearnMethodsByPokemon = Object.create(null) as LearnMethodsByPokemon

  for (const entry of payload.data.pokemon) {
    if (
      !isRecord(entry) ||
      typeof entry.name !== 'string' ||
      !NAME_PATTERN.test(entry.name) ||
      !expected.has(entry.name) ||
      !Array.isArray(entry.pokemonmoves)
    ) {
      throw new ApiError('PokéAPI returned invalid egg move parent data.', undefined, 'invalid-response')
    }

    const byVersion: LearnMethodsByVersionGroup = Object.create(null) as LearnMethodsByVersionGroup
    for (const moveEntry of entry.pokemonmoves) {
      if (
        !isRecord(moveEntry) ||
        !isRecord(moveEntry.movelearnmethod) ||
        typeof moveEntry.movelearnmethod.name !== 'string' ||
        !NAME_PATTERN.test(moveEntry.movelearnmethod.name) ||
        !isRecord(moveEntry.versiongroup) ||
        typeof moveEntry.versiongroup.name !== 'string' ||
        !NAME_PATTERN.test(moveEntry.versiongroup.name)
      ) {
        throw new ApiError('PokéAPI returned invalid egg move learning methods.', undefined, 'invalid-response')
      }

      const versionName = moveEntry.versiongroup.name
      const methodName = moveEntry.movelearnmethod.name
      const list = byVersion[versionName] ?? (byVersion[versionName] = [])
      if (!list.includes(methodName)) list.push(methodName)
    }

    result[entry.name] = byVersion
  }

  return result
}

function observeInFlightRequest(entry: InFlightMethodRequest, key: string, signal?: AbortSignal) {
  if (signal?.aborted) return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))
  entry.consumers += 1

  return new Promise<LearnMethodsByPokemon>((resolve, reject) => {
    let settled = false
    const release = () => {
      if (settled) return false
      settled = true
      signal?.removeEventListener('abort', abort)
      entry.consumers -= 1
      queueMicrotask(() => {
        if (!entry.settled && entry.consumers === 0 && inFlightLearnMethods.get(key) === entry) {
          entry.controller.abort()
        }
      })
      return true
    }
    const abort = () => {
      if (!release()) return
      reject(new DOMException('The operation was aborted.', 'AbortError'))
    }

    signal?.addEventListener('abort', abort, { once: true })
    entry.promise.then(
      (value) => {
        if (release()) resolve(value)
      },
      (error: unknown) => {
        if (release()) reject(error)
      },
    )
  })
}

async function fetchLearnMethodsViaGraphQL(
  moveName: string,
  pokemonNames: readonly string[],
  signal?: AbortSignal,
): Promise<LearnMethodsByPokemon> {
  const sortedNames = [...new Set(pokemonNames)].sort().slice(0, MAX_GRAPHQL_CANDIDATES)
  const key = `gql:${moveName}:${sortedNames.join(',')}`
  const cached = learnMethodCache.get(key)
  if (cached) return cached

  let entry = inFlightLearnMethods.get(key)
  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController()
    let timedOut = false
    const timeout = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, NETWORK.requestTimeoutMs)

    const current: InFlightMethodRequest = {
      controller,
      consumers: 0,
      promise: Promise.resolve(Object.create(null) as LearnMethodsByPokemon),
      settled: false,
    }
    current.promise = withNetworkSlot(async () => {
      const response = await fetch(GRAPHQL_API_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: EGG_MOVE_PARENT_LEARN_METHODS_QUERY,
          variables: { moveName, pokemonNames: sortedNames },
          operationName: 'EggMoveParentLearnMethods',
        }),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
      if (!response.ok) {
        await response.body?.cancel()
        throw new ApiError('PokéAPI did not respond as expected.', response.status)
      }
      const parsed = parseEggMoveParentLearnMethods(await readBoundedJsonResponse(response), sortedNames)
      if (learnMethodCache.size >= NETWORK.cacheMaxEntries) {
        learnMethodCache.delete(learnMethodCache.keys().next().value as string)
      }
      learnMethodCache.set(key, parsed)
      return parsed
    }, controller.signal)
      .catch((error: unknown) => {
        if (timedOut) throw new ApiError('PokéAPI took too long to respond.', undefined, 'timeout')
        throw error
      })
      .finally(() => {
        window.clearTimeout(timeout)
        current.settled = true
        if (inFlightLearnMethods.get(key) === current) inFlightLearnMethods.delete(key)
      })
    inFlightLearnMethods.set(key, current)
    entry = current
  }

  return observeInFlightRequest(entry, key, signal)
}

async function fetchLearnMethodsViaRestFallback(
  moveName: string,
  pokemonNames: readonly string[],
  signal?: AbortSignal,
): Promise<LearnMethodsByPokemon> {
  const limitedNames = [...new Set(pokemonNames)].slice(0, MAX_REST_FALLBACK_CANDIDATES)
  const key = `rest:${moveName}:${[...limitedNames].sort().join(',')}`
  const cached = learnMethodCache.get(key)
  if (cached) return cached

  const results = await Promise.allSettled(
    limitedNames.map(async (pokemonName) => {
      const raw = await apiFetch<unknown>(`pokemon/${encodeURIComponent(pokemonName)}`, signal)
      const parsed = parsePokemon(raw)
      const moveRecord = parsed.moves.find((entry) => entry.move.name === moveName)
      const byVersion: LearnMethodsByVersionGroup = Object.create(null) as LearnMethodsByVersionGroup
      if (moveRecord) {
        for (const detail of moveRecord.version_group_details) {
          const versionName = detail.version_group.name
          const methodName = detail.move_learn_method.name
          const list = byVersion[versionName] ?? (byVersion[versionName] = [])
          if (!list.includes(methodName)) list.push(methodName)
        }
      }
      return [pokemonName, byVersion] as const
    }),
  )

  if (signal?.aborted) {
    throw new DOMException('The operation was aborted.', 'AbortError')
  }

  const byPokemon: LearnMethodsByPokemon = Object.create(null) as LearnMethodsByPokemon
  let fulfilledCount = 0
  for (const result of results) {
    if (result.status === 'fulfilled') {
      fulfilledCount += 1
      const [pokemonName, byVersion] = result.value
      byPokemon[pokemonName] = byVersion
    }
  }

  if (fulfilledCount === 0 && limitedNames.length > 0) {
    throw new ApiError('Could not load parent learning methods.', undefined, 'http')
  }

  if (learnMethodCache.size >= NETWORK.cacheMaxEntries) {
    learnMethodCache.delete(learnMethodCache.keys().next().value as string)
  }
  learnMethodCache.set(key, byPokemon)
  return byPokemon
}

/**
 * Loads and classifies compatible breeding parents for an Egg Move on demand.
 * Uses cached REST `egg-group/:name` and `move/:name` intersection first, then
 * resolves learning methods with one focused GraphQL query (with bounded REST fallback).
 */
export async function fetchEggMoveParents(options: {
  moveName: string
  moveUrl?: string
  versionGroup?: string
  currentPokemonName: string
  species: Pick<Species, 'name' | 'egg_groups' | 'is_baby'>
  signal?: AbortSignal
}): Promise<EggMoveParentsResult> {
  const { moveName, moveUrl, versionGroup, currentPokemonName, species, signal } = options
  if (!NAME_PATTERN.test(moveName)) {
    throw new ApiError('Invalid move name.', undefined, 'invalid-response')
  }

  const status = getEggBreedingStatus(species)
  const eggGroupNames = getBreedableEggGroupNames(species.egg_groups)

  if (status !== 'breedable' || eggGroupNames.length === 0) {
    return {
      status,
      eggGroups: species.egg_groups.map((group) => group.name),
      directParents: [],
      chainParents: [],
      methodDataSource: 'none',
    }
  }

  const [moveRaw, ...eggGroupRaws] = await Promise.all([
    apiFetch<unknown>(moveUrl || `move/${encodeURIComponent(moveName)}`, signal),
    ...eggGroupNames.map((groupName) => apiFetch<unknown>(`egg-group/${encodeURIComponent(groupName)}`, signal)),
  ])

  const moveDetail = parseMoveLearners(moveRaw)
  const eggGroups = eggGroupRaws.map(parseEggGroup)

  const candidates = intersectEggGroupMoveLearners({
    currentPokemonName,
    currentSpeciesName: species.name,
    eggGroups,
    learnedByPokemon: moveDetail.learned_by_pokemon,
  })

  if (candidates.length === 0) {
    return {
      status,
      eggGroups: eggGroupNames,
      directParents: [],
      chainParents: [],
      methodDataSource: 'none',
    }
  }

  const candidateNames = candidates.map((candidate) => candidate.pokemonName)
  let learnMethodsByPokemon: LearnMethodsByPokemon
  let methodDataSource: 'graphql' | 'rest'

  try {
    learnMethodsByPokemon = await fetchLearnMethodsViaGraphQL(moveName, candidateNames, signal)
    methodDataSource = 'graphql'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    learnMethodsByPokemon = await fetchLearnMethodsViaRestFallback(moveName, candidateNames, signal)
    methodDataSource = 'rest'
  }

  const { directParents, chainParents } = classifyEggMoveParents(candidates, learnMethodsByPokemon, versionGroup)

  return {
    status,
    eggGroups: eggGroupNames,
    directParents,
    chainParents,
    methodDataSource,
  }
}
