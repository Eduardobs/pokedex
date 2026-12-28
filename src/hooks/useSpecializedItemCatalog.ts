import { useCallback, useEffect, useState } from 'react'
import { apiFetch, localizedName, localizedTextResult, prettyName } from '../lib/api'
import { parseResourceList } from '../lib/rest-validation'
import {
  BERRY_FLAVORS,
  ITEM_CATALOG_CONCURRENCY,
  MACHINE_PAGE_SIZE,
  mapWithConcurrency,
  parseBerryDetail,
  parseItemCategory,
  parseItemDetail,
  parseMachineDetail,
  parseMachineMove,
  type BerryFlavor,
  type MachineRow,
  type ParsedBerryDetail,
  type ParsedItemDetail,
} from '../lib/item-catalogs'
import {
  getMachineHistoricalNotice,
  machineMatchesVersionGroup,
  parseMachineItemSlug,
  type MachineHistoricalNotice,
  type MachineKind,
} from '../data/machine-versions'
import {
  getEvolutionItemLinks,
  getMegaStoneLink,
  getZCrystalLink,
  normalizeZCrystalSlug,
  type EvolutionItemGroup,
} from '../data/evolution-form-items'
import type { NamedResource } from '../types'

const POKEBALL_CATEGORIES = ['standard-balls', 'special-balls', 'apricorn-balls'] as const

export interface PokeballEntry {
  slug: string
  resource: NamedResource
  detail: ParsedItemDetail
}

export function usePokeballCatalog(enabled: boolean) {
  const [retryCount, setRetryCount] = useState(0)
  const [state, setState] = useState<{
    data: PokeballEntry[]
    loading: boolean
    error: Error | null
  }>({ data: [], loading: enabled, error: null })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    setState((prev) => ({ data: prev.data, loading: true, error: null }))

    Promise.all(
      POKEBALL_CATEGORIES.map((category) =>
        apiFetch<unknown>(`item-category/${category}`, controller.signal).then(parseItemCategory),
      ),
    )
      .then(async (categories) => {
        const unique = new Map<string, NamedResource>()
        for (const category of categories) {
          for (const item of category.items) {
            if (!unique.has(item.name)) unique.set(item.name, item)
          }
        }
        const resources = [...unique.values()]
        const details = await mapWithConcurrency(
          resources,
          ITEM_CATALOG_CONCURRENCY,
          async (resource, _index, signal) => {
            const detail = parseItemDetail(await apiFetch<unknown>(resource.url, signal))
            return { slug: resource.name, resource, detail }
          },
          controller.signal,
        )
        if (!controller.signal.aborted) {
          setState({ data: details, loading: false, error: null })
        }
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return
        if (!controller.signal.aborted) {
          setState({ data: [], loading: false, error: reason instanceof Error ? reason : new Error(String(reason)) })
        }
      })

    return () => controller.abort()
  }, [enabled, retryCount])

  const retry = useCallback(() => setRetryCount((value) => value + 1), [])
  return { ...state, retry }
}

export interface BerryCatalogEntry {
  detail: ParsedBerryDetail
  flavors: Record<BerryFlavor, number>
}

export function useBerryCatalog(enabled: boolean) {
  const [retryCount, setRetryCount] = useState(0)
  const [state, setState] = useState<{
    data: BerryCatalogEntry[]
    loading: boolean
    error: Error | null
  }>({ data: [], loading: enabled, error: null })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    setState((prev) => ({ data: prev.data, loading: true, error: null }))

    apiFetch<unknown>('berry?limit=100&offset=0', controller.signal)
      .then(parseResourceList)
      .then(async (list) => {
        const details = await mapWithConcurrency(
          list.results,
          ITEM_CATALOG_CONCURRENCY,
          async (resource, _index, signal) => {
            const detail = parseBerryDetail(await apiFetch<unknown>(resource.url, signal))
            const flavors = Object.fromEntries(BERRY_FLAVORS.map((flavor) => [flavor, 0])) as Record<
              BerryFlavor,
              number
            >
            for (const entry of detail.flavors) {
              if ((BERRY_FLAVORS as readonly string[]).includes(entry.flavor.name)) {
                flavors[entry.flavor.name as BerryFlavor] = entry.potency
              }
            }
            return { detail, flavors }
          },
          controller.signal,
        )
        if (!controller.signal.aborted) {
          setState({ data: details, loading: false, error: null })
        }
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return
        if (!controller.signal.aborted) {
          setState({ data: [], loading: false, error: reason instanceof Error ? reason : new Error(String(reason)) })
        }
      })

    return () => controller.abort()
  }, [enabled, retryCount])

  const retry = useCallback(() => setRetryCount((value) => value + 1), [])
  return { ...state, retry }
}

export function useBerryBattleEffects(itemResources: readonly NamedResource[], apiLanguage: 'pt-br' | 'en' | 'es') {
  const key = `${apiLanguage}:${itemResources.map((item) => item.name).join(',')}`
  const [effects, setEffects] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!itemResources.length) {
      setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)

    mapWithConcurrency(
      itemResources,
      ITEM_CATALOG_CONCURRENCY,
      async (resource, _index, signal) => {
        try {
          const item = parseItemDetail(await apiFetch<unknown>(resource.url, signal))
          const shortEffect = localizedTextResult(item.effect_entries, ['short_effect', 'effect'], apiLanguage).text
          const flavorText = localizedTextResult(item.flavor_text_entries, ['text', 'flavor_text'], apiLanguage).text
          return [resource.name, shortEffect || flavorText || ''] as const
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') throw error
          return [resource.name, ''] as const
        }
      },
      controller.signal,
    )
      .then((entries) => {
        if (controller.signal.aborted) return
        setEffects((previous) => {
          const next = { ...previous }
          for (const [name, text] of entries) next[name] = text
          return next
        })
        setLoading(false)
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { effects, loading }
}

export interface MachineCatalogState {
  rows: MachineRow[]
  totalCount: number
  loading: boolean
  error: Error | null
  historicalNotice: MachineHistoricalNotice
  retry: () => void
}

export function useMachineCatalog(
  enabled: boolean,
  versionGroup: string,
  kind: MachineKind | 'all',
  page: number,
  codeQuery: string,
  apiLanguage: 'pt-br' | 'en' | 'es',
): MachineCatalogState {
  const [retryCount, setRetryCount] = useState(0)
  const historicalNotice = getMachineHistoricalNotice(versionGroup, kind)
  const [state, setState] = useState<{
    rows: MachineRow[]
    totalCount: number
    loading: boolean
    error: Error | null
  }>({ rows: [], totalCount: 0, loading: enabled && !historicalNotice, error: null })

  useEffect(() => {
    if (!enabled) return
    if (historicalNotice) {
      setState({ rows: [], totalCount: 0, loading: false, error: null })
      return
    }
    const controller = new AbortController()
    setState((prev) => ({ rows: prev.rows, totalCount: prev.totalCount, loading: true, error: null }))

    apiFetch<unknown>('item-category/all-machines', controller.signal)
      .then(parseItemCategory)
      .then(async (category) => {
        const normalizedCode = codeQuery.trim().toLowerCase()
        const isMachineCodeQuery = /^(?:tm|hm|tr)\d*$/i.test(normalizedCode)

        const matchingItems = category.items
          .filter((item) => machineMatchesVersionGroup(item.name, versionGroup, kind))
          .filter((item) => (!isMachineCodeQuery ? true : item.name.includes(normalizedCode)))
          .map((item) => ({ item, parsed: parseMachineItemSlug(item.name)! }))
          .sort((left, right) => {
            const kindRank = (k: MachineKind) => (k === 'tm' ? 0 : k === 'hm' ? 1 : 2)
            return kindRank(left.parsed.kind) - kindRank(right.parsed.kind) || left.parsed.number - right.parsed.number
          })

        const totalCount = matchingItems.length
        const safePage = Math.max(1, Math.min(page, Math.max(1, Math.ceil(totalCount / MACHINE_PAGE_SIZE))))
        const start = (safePage - 1) * MACHINE_PAGE_SIZE
        const slice = matchingItems.slice(start, start + MACHINE_PAGE_SIZE)

        const resolved = await mapWithConcurrency(
          slice,
          ITEM_CATALOG_CONCURRENCY,
          async ({ item, parsed }, _index, signal): Promise<MachineRow | null> => {
            const itemDetail = parseItemDetail(await apiFetch<unknown>(item.url, signal))
            const machineEntry = itemDetail.machines.find((entry) => entry.version_group.name === versionGroup)
            if (!machineEntry) {
              return {
                itemSlug: item.name,
                itemResource: item,
                kind: parsed.kind,
                number: parsed.number,
                code: parsed.label,
                moveSlug: null,
                moveName: null,
                moveType: null,
                damageClass: null,
                power: null,
                accuracy: null,
              }
            }
            const machineDetail = parseMachineDetail(await apiFetch<unknown>(machineEntry.machine.url, signal))
            const moveDetail = parseMachineMove(await apiFetch<unknown>(machineDetail.move.url, signal))
            const damageClass =
              moveDetail.damage_class.name === 'physical' ||
              moveDetail.damage_class.name === 'special' ||
              moveDetail.damage_class.name === 'status'
                ? moveDetail.damage_class.name
                : null
            return {
              itemSlug: item.name,
              itemResource: item,
              kind: parsed.kind,
              number: parsed.number,
              code: parsed.label,
              moveSlug: moveDetail.name,
              moveName: localizedName(moveDetail.names, apiLanguage) || prettyName(moveDetail.name),
              moveType: moveDetail.type.name,
              damageClass,
              power: moveDetail.power,
              accuracy: moveDetail.accuracy,
            }
          },
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setState({
            rows: resolved.filter((row): row is MachineRow => row !== null),
            totalCount,
            loading: false,
            error: null,
          })
        }
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return
        if (!controller.signal.aborted) {
          setState({
            rows: [],
            totalCount: 0,
            loading: false,
            error: reason instanceof Error ? reason : new Error(String(reason)),
          })
        }
      })

    return () => controller.abort()
  }, [apiLanguage, codeQuery, enabled, historicalNotice, kind, page, retryCount, versionGroup])

  const retry = useCallback(() => setRetryCount((value) => value + 1), [])
  return { ...state, historicalNotice, retry }
}

const EVOLUTION_CATEGORY_MAP: readonly { category: string; group: EvolutionItemGroup }[] = [
  { category: 'evolution', group: 'evolution' },
  { category: 'mega-stones', group: 'mega' },
  { category: 'z-crystals', group: 'z-crystal' },
] as const

export interface RawEvolutionFormItem {
  slug: string
  resource: NamedResource
  group: EvolutionItemGroup
  evolutionPairs: ReturnType<typeof getEvolutionItemLinks>
  megaLink: ReturnType<typeof getMegaStoneLink>
  zCrystalLink: ReturnType<typeof getZCrystalLink>
  linkedPokemonCount: number
}

export function useEvolutionFormItemCatalog(enabled: boolean) {
  const [retryCount, setRetryCount] = useState(0)
  const [state, setState] = useState<{
    data: RawEvolutionFormItem[]
    loading: boolean
    error: Error | null
  }>({ data: [], loading: enabled, error: null })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    setState((prev) => ({ data: prev.data, loading: true, error: null }))

    Promise.all(
      EVOLUTION_CATEGORY_MAP.map(({ category, group }) =>
        apiFetch<unknown>(`item-category/${category}`, controller.signal)
          .then(parseItemCategory)
          .then((parsed) => ({ group, items: parsed.items })),
      ),
    )
      .then((groups) => {
        if (controller.signal.aborted) return
        const seen = new Set<string>()
        const items: RawEvolutionFormItem[] = []

        for (const { group, items: categoryItems } of groups) {
          for (const resource of categoryItems) {
            // PokéAPI lists Z-Crystals twice (--held and --bag); keep one canonical entry per crystal.
            const dedupeKey = group === 'z-crystal' ? normalizeZCrystalSlug(resource.name) : resource.name
            if (seen.has(`${group}:${dedupeKey}`)) continue
            seen.add(`${group}:${dedupeKey}`)

            const evolutionPairs = group === 'evolution' ? getEvolutionItemLinks(resource.name) : []
            const megaLink = group === 'mega' ? getMegaStoneLink(resource.name) : null
            const zCrystalLink = group === 'z-crystal' ? getZCrystalLink(resource.name) : null
            const linkedPokemonCount =
              group === 'evolution'
                ? evolutionPairs.length
                : group === 'mega'
                  ? megaLink
                    ? 1
                    : 0
                  : zCrystalLink?.pokemon
                    ? 1
                    : 0

            items.push({
              slug: resource.name,
              resource,
              group,
              evolutionPairs,
              megaLink,
              zCrystalLink,
              linkedPokemonCount,
            })
          }
        }
        setState({ data: items, loading: false, error: null })
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return
        if (!controller.signal.aborted) {
          setState({ data: [], loading: false, error: reason instanceof Error ? reason : new Error(String(reason)) })
        }
      })

    return () => controller.abort()
  }, [enabled, retryCount])

  const retry = useCallback(() => setRetryCount((value) => value + 1), [])
  return { ...state, retry }
}
