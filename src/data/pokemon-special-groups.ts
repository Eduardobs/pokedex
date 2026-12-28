import type { PokemonRegion } from '../lib/pokemon-catalog'

export const SPECIAL_GROUPS_DATASET_VERSION = 1

export const POKEMON_SPECIAL_GROUPS = [
  'starter',
  'pseudo-legendary',
  'ultra-beast',
  'paradox',
  'paradox-past',
  'paradox-future',
  'fossil',
  'convergent',
] as const

export type PokemonSpecialGroup = (typeof POKEMON_SPECIAL_GROUPS)[number]

export const PRIMARY_SPECIAL_GROUPS = [
  'starter',
  'pseudo-legendary',
  'ultra-beast',
  'paradox',
  'fossil',
  'convergent',
] as const

export type PrimarySpecialGroup = (typeof PRIMARY_SPECIAL_GROUPS)[number]

export type ParadoxEra = 'past' | 'future'

export type FossilItemSlug =
  | 'helix-fossil'
  | 'dome-fossil'
  | 'old-amber'
  | 'root-fossil'
  | 'claw-fossil'
  | 'skull-fossil'
  | 'armor-fossil'
  | 'cover-fossil'
  | 'plume-fossil'
  | 'jaw-fossil'
  | 'sail-fossil'
  | 'fossilized-bird'
  | 'fossilized-fish'
  | 'fossilized-drake'
  | 'fossilized-dino'

export type StarterEntry = {
  slug: string
  generation: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  region: PokemonRegion
}

export type PseudoLegendaryEntry = {
  slug: string
  generation: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  region: PokemonRegion
}

export type UltraBeastEntry = {
  slug: string
  code: string
}

export type ParadoxEntry = {
  slug: string
  era: ParadoxEra
  version: 'scarlet' | 'violet'
}

export type FossilEntry = {
  slug: string
  fossils: readonly FossilItemSlug[]
}

export type ConvergentEntry = {
  slug: string
  counterpart: string
  pairId: string
}

/** First partner (starter) Pokémon by generation and region. */
export const STARTER_ENTRIES: readonly StarterEntry[] = [
  { slug: 'bulbasaur', generation: 1, region: 'kanto' },
  { slug: 'charmander', generation: 1, region: 'kanto' },
  { slug: 'squirtle', generation: 1, region: 'kanto' },
  { slug: 'chikorita', generation: 2, region: 'johto' },
  { slug: 'cyndaquil', generation: 2, region: 'johto' },
  { slug: 'totodile', generation: 2, region: 'johto' },
  { slug: 'treecko', generation: 3, region: 'hoenn' },
  { slug: 'torchic', generation: 3, region: 'hoenn' },
  { slug: 'mudkip', generation: 3, region: 'hoenn' },
  { slug: 'turtwig', generation: 4, region: 'sinnoh' },
  { slug: 'chimchar', generation: 4, region: 'sinnoh' },
  { slug: 'piplup', generation: 4, region: 'sinnoh' },
  { slug: 'snivy', generation: 5, region: 'unova' },
  { slug: 'tepig', generation: 5, region: 'unova' },
  { slug: 'oshawott', generation: 5, region: 'unova' },
  { slug: 'chespin', generation: 6, region: 'kalos' },
  { slug: 'fennekin', generation: 6, region: 'kalos' },
  { slug: 'froakie', generation: 6, region: 'kalos' },
  { slug: 'rowlet', generation: 7, region: 'alola' },
  { slug: 'litten', generation: 7, region: 'alola' },
  { slug: 'popplio', generation: 7, region: 'alola' },
  { slug: 'grookey', generation: 8, region: 'galar' },
  { slug: 'scorbunny', generation: 8, region: 'galar' },
  { slug: 'sobble', generation: 8, region: 'galar' },
  { slug: 'sprigatito', generation: 9, region: 'paldea' },
  { slug: 'fuecoco', generation: 9, region: 'paldea' },
  { slug: 'quaxly', generation: 9, region: 'paldea' },
]

/** Powerhouse (pseudo-legendary) Pokémon: 3-stage evolutionary lines with a 600 base stat total. */
export const PSEUDO_LEGENDARY_ENTRIES: readonly PseudoLegendaryEntry[] = [
  { slug: 'dragonite', generation: 1, region: 'kanto' },
  { slug: 'tyranitar', generation: 2, region: 'johto' },
  { slug: 'salamence', generation: 3, region: 'hoenn' },
  { slug: 'metagross', generation: 3, region: 'hoenn' },
  { slug: 'garchomp', generation: 4, region: 'sinnoh' },
  { slug: 'hydreigon', generation: 5, region: 'unova' },
  { slug: 'goodra', generation: 6, region: 'kalos' },
  { slug: 'kommo-o', generation: 7, region: 'alola' },
  { slug: 'dragapult', generation: 8, region: 'galar' },
  { slug: 'goodra-hisui', generation: 8, region: 'hisui' },
  { slug: 'baxcalibur', generation: 9, region: 'paldea' },
]

/** Extradimensional Ultra Beasts introduced in Generation VII. */
export const ULTRA_BEAST_ENTRIES: readonly UltraBeastEntry[] = [
  { slug: 'nihilego', code: 'UB-01' },
  { slug: 'buzzwole', code: 'UB-02' },
  { slug: 'pheromosa', code: 'UB-02' },
  { slug: 'xurkitree', code: 'UB-03' },
  { slug: 'celesteela', code: 'UB-04' },
  { slug: 'kartana', code: 'UB-04' },
  { slug: 'guzzlord', code: 'UB-05' },
  { slug: 'poipole', code: 'UB Adhesive' },
  { slug: 'naganadel', code: 'UB Stinger' },
  { slug: 'stakataka', code: 'UB Assembly' },
  { slug: 'blacephalon', code: 'UB Burst' },
]

/** Ancient (Past / Scarlet) and futuristic (Future / Violet) Paradox Pokémon. */
export const PARADOX_ENTRIES: readonly ParadoxEntry[] = [
  { slug: 'great-tusk', era: 'past', version: 'scarlet' },
  { slug: 'scream-tail', era: 'past', version: 'scarlet' },
  { slug: 'brute-bonnet', era: 'past', version: 'scarlet' },
  { slug: 'flutter-mane', era: 'past', version: 'scarlet' },
  { slug: 'slither-wing', era: 'past', version: 'scarlet' },
  { slug: 'sandy-shocks', era: 'past', version: 'scarlet' },
  { slug: 'roaring-moon', era: 'past', version: 'scarlet' },
  { slug: 'koraidon', era: 'past', version: 'scarlet' },
  { slug: 'walking-wake', era: 'past', version: 'scarlet' },
  { slug: 'gouging-fire', era: 'past', version: 'scarlet' },
  { slug: 'raging-bolt', era: 'past', version: 'scarlet' },
  { slug: 'iron-treads', era: 'future', version: 'violet' },
  { slug: 'iron-bundle', era: 'future', version: 'violet' },
  { slug: 'iron-hands', era: 'future', version: 'violet' },
  { slug: 'iron-jugulis', era: 'future', version: 'violet' },
  { slug: 'iron-moth', era: 'future', version: 'violet' },
  { slug: 'iron-thorns', era: 'future', version: 'violet' },
  { slug: 'iron-valiant', era: 'future', version: 'violet' },
  { slug: 'miraidon', era: 'future', version: 'violet' },
  { slug: 'iron-leaves', era: 'future', version: 'violet' },
  { slug: 'iron-boulder', era: 'future', version: 'violet' },
  { slug: 'iron-crown', era: 'future', version: 'violet' },
]

/** Fossil Pokémon mapped to their canonical PokéAPI fossil item slugs. */
export const FOSSIL_ENTRIES: readonly FossilEntry[] = [
  { slug: 'omanyte', fossils: ['helix-fossil'] },
  { slug: 'omastar', fossils: ['helix-fossil'] },
  { slug: 'kabuto', fossils: ['dome-fossil'] },
  { slug: 'kabutops', fossils: ['dome-fossil'] },
  { slug: 'aerodactyl', fossils: ['old-amber'] },
  { slug: 'lileep', fossils: ['root-fossil'] },
  { slug: 'cradily', fossils: ['root-fossil'] },
  { slug: 'anorith', fossils: ['claw-fossil'] },
  { slug: 'armaldo', fossils: ['claw-fossil'] },
  { slug: 'cranidos', fossils: ['skull-fossil'] },
  { slug: 'rampardos', fossils: ['skull-fossil'] },
  { slug: 'shieldon', fossils: ['armor-fossil'] },
  { slug: 'bastiodon', fossils: ['armor-fossil'] },
  { slug: 'tirtouga', fossils: ['cover-fossil'] },
  { slug: 'carracosta', fossils: ['cover-fossil'] },
  { slug: 'archen', fossils: ['plume-fossil'] },
  { slug: 'archeops', fossils: ['plume-fossil'] },
  { slug: 'tyrunt', fossils: ['jaw-fossil'] },
  { slug: 'tyrantrum', fossils: ['jaw-fossil'] },
  { slug: 'amaura', fossils: ['sail-fossil'] },
  { slug: 'aurorus', fossils: ['sail-fossil'] },
  { slug: 'dracozolt', fossils: ['fossilized-bird', 'fossilized-drake'] },
  { slug: 'arctozolt', fossils: ['fossilized-bird', 'fossilized-dino'] },
  { slug: 'dracovish', fossils: ['fossilized-fish', 'fossilized-drake'] },
  { slug: 'arctovish', fossils: ['fossilized-fish', 'fossilized-dino'] },
]

/** Ecologically similar convergent species pairs. */
export const CONVERGENT_ENTRIES: readonly ConvergentEntry[] = [
  { slug: 'diglett', counterpart: 'wiglett', pairId: 'diglett-wiglett' },
  { slug: 'wiglett', counterpart: 'diglett', pairId: 'diglett-wiglett' },
  { slug: 'dugtrio', counterpart: 'wugtrio', pairId: 'dugtrio-wugtrio' },
  { slug: 'wugtrio', counterpart: 'dugtrio', pairId: 'dugtrio-wugtrio' },
  { slug: 'tentacool', counterpart: 'toedscool', pairId: 'tentacool-toedscool' },
  { slug: 'toedscool', counterpart: 'tentacool', pairId: 'tentacool-toedscool' },
  { slug: 'tentacruel', counterpart: 'toedscruel', pairId: 'tentacruel-toedscruel' },
  { slug: 'toedscruel', counterpart: 'tentacruel', pairId: 'tentacruel-toedscruel' },
  { slug: 'sinistea', counterpart: 'poltchageist', pairId: 'sinistea-poltchageist' },
  { slug: 'poltchageist', counterpart: 'sinistea', pairId: 'sinistea-poltchageist' },
  { slug: 'polteageist', counterpart: 'sinistcha', pairId: 'polteageist-sinistcha' },
  { slug: 'sinistcha', counterpart: 'polteageist', pairId: 'polteageist-sinistcha' },
]

const starterBySlug = new Map(STARTER_ENTRIES.map((entry) => [entry.slug, entry]))
const pseudoLegendaryBySlug = new Map(PSEUDO_LEGENDARY_ENTRIES.map((entry) => [entry.slug, entry]))
const ultraBeastBySlug = new Map(ULTRA_BEAST_ENTRIES.map((entry) => [entry.slug, entry]))
const paradoxBySlug = new Map(PARADOX_ENTRIES.map((entry) => [entry.slug, entry]))
const fossilBySlug = new Map(FOSSIL_ENTRIES.map((entry) => [entry.slug, entry]))
const convergentBySlug = new Map(CONVERGENT_ENTRIES.map((entry) => [entry.slug, entry]))

const GROUP_SLUGS: Record<PokemonSpecialGroup, ReadonlySet<string>> = {
  starter: new Set(STARTER_ENTRIES.map((entry) => entry.slug)),
  'pseudo-legendary': new Set(PSEUDO_LEGENDARY_ENTRIES.map((entry) => entry.slug)),
  'ultra-beast': new Set(ULTRA_BEAST_ENTRIES.map((entry) => entry.slug)),
  paradox: new Set(PARADOX_ENTRIES.map((entry) => entry.slug)),
  'paradox-past': new Set(PARADOX_ENTRIES.filter((entry) => entry.era === 'past').map((entry) => entry.slug)),
  'paradox-future': new Set(PARADOX_ENTRIES.filter((entry) => entry.era === 'future').map((entry) => entry.slug)),
  fossil: new Set(FOSSIL_ENTRIES.map((entry) => entry.slug)),
  convergent: new Set(CONVERGENT_ENTRIES.map((entry) => entry.slug)),
}

export const GENERATION_ROMAN = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
} as const

export function isPokemonSpecialGroup(value: string): value is PokemonSpecialGroup {
  return POKEMON_SPECIAL_GROUPS.some((group) => group === value)
}

export function parsePokemonSpecialGroup(value: string | null): PokemonSpecialGroup | 'all' {
  if (!value) return 'all'
  const normalized = value.slice(0, 60)
  return isPokemonSpecialGroup(normalized) ? normalized : 'all'
}

export function isParadoxGroup(group: PokemonSpecialGroup | 'all'): boolean {
  return group === 'paradox' || group === 'paradox-past' || group === 'paradox-future'
}

export function matchesPokemonSpecialGroup(slug: string, group: PokemonSpecialGroup | 'all'): boolean {
  if (group === 'all') return true
  return GROUP_SLUGS[group].has(slug)
}

export function getSpecialGroupCount(group: PokemonSpecialGroup): number {
  return GROUP_SLUGS[group].size
}

export function getStarterEntry(slug: string): StarterEntry | undefined {
  return starterBySlug.get(slug)
}

export function getPseudoLegendaryEntry(slug: string): PseudoLegendaryEntry | undefined {
  return pseudoLegendaryBySlug.get(slug)
}

export function getUltraBeastEntry(slug: string): UltraBeastEntry | undefined {
  return ultraBeastBySlug.get(slug)
}

export function getParadoxEntry(slug: string): ParadoxEntry | undefined {
  return paradoxBySlug.get(slug)
}

export function getFossilEntry(slug: string): FossilEntry | undefined {
  return fossilBySlug.get(slug)
}

export function getConvergentEntry(slug: string): ConvergentEntry | undefined {
  return convergentBySlug.get(slug)
}

export type StarterGenerationGroup<T> = {
  generation: StarterEntry['generation']
  region: PokemonRegion
  items: T[]
}

/** Groups starter Pokémon by generation and region, preserving each item's current order. */
export function groupStartersByGeneration<T extends { name: string }>(
  items: readonly T[],
): StarterGenerationGroup<T>[] {
  const byGeneration = new Map<StarterEntry['generation'], StarterGenerationGroup<T>>()
  for (const item of items) {
    const meta = starterBySlug.get(item.name)
    if (!meta) continue
    const existing = byGeneration.get(meta.generation)
    if (existing) {
      existing.items.push(item)
    } else {
      byGeneration.set(meta.generation, {
        generation: meta.generation,
        region: meta.region,
        items: [item],
      })
    }
  }
  return [...byGeneration.values()].sort((left, right) => left.generation - right.generation)
}
