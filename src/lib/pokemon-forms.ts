import { typeLabelMessages } from '../i18n/messages'
import type { Language, Translate } from '../i18n/types'
import { prettyName } from './api'
import type { PokemonType } from './pokemon-directory'

export const FORM_CATEGORIES = ['regional', 'mega', 'gmax', 'battle', 'seasonal', 'cosmetic', 'ancient'] as const
export type FormCategory = (typeof FORM_CATEGORIES)[number]
export type FormGameplayImpact = 'cosmetic' | 'stats-types-abilities'

export type ClassifiedPokemonForm = {
  category: FormCategory
  baseName: string
  lookupName: string
  impact: FormGameplayImpact
  overrideTypes?: readonly PokemonType[]
}

const ELEMENTAL_TYPES = new Set<PokemonType>([
  'fighting',
  'flying',
  'poison',
  'ground',
  'rock',
  'bug',
  'ghost',
  'steel',
  'fire',
  'water',
  'grass',
  'electric',
  'psychic',
  'ice',
  'dragon',
  'dark',
  'fairy',
])

const VIVILLON_PATTERNS = new Set([
  'icy-snow',
  'polar',
  'tundra',
  'continental',
  'garden',
  'elegant',
  'modern',
  'marine',
  'archipelago',
  'high-plains',
  'sandstorm',
  'river',
  'monsoon',
  'savanna',
  'sun',
  'ocean',
  'jungle',
  'fancy',
  'poke-ball',
])

const FURFROU_TRIMS = new Set([
  'heart',
  'star',
  'diamond',
  'debutante',
  'matron',
  'dandy',
  'la-reine',
  'kabuki',
  'pharaoh',
])

const ALCREMIE_CREAMS = new Set([
  'ruby-cream',
  'matcha-cream',
  'mint-cream',
  'lemon-cream',
  'salted-cream',
  'ruby-swirl',
  'caramel-swirl',
  'rainbow-swirl',
])

const ALCREMIE_NON_DEFAULT_SWEETS = new Set([
  'berry-sweet',
  'love-sweet',
  'star-sweet',
  'clover-sweet',
  'flower-sweet',
  'ribbon-sweet',
])

const PIKACHU_CAPS = new Set([
  'original-cap',
  'hoenn-cap',
  'sinnoh-cap',
  'unova-cap',
  'kalos-cap',
  'alola-cap',
  'partner-cap',
  'world-cap',
])

const PIKACHU_COSPLAY = new Set(['rock-star', 'belle', 'pop-star', 'phd', 'libre', 'cosplay'])

const ANCIENT_FORMS: Readonly<Record<string, { baseName: string; impact: FormGameplayImpact }>> = {
  'kyogre-primal': { baseName: 'kyogre', impact: 'stats-types-abilities' },
  'groudon-primal': { baseName: 'groudon', impact: 'stats-types-abilities' },
  'dialga-origin': { baseName: 'dialga', impact: 'stats-types-abilities' },
  'palkia-origin': { baseName: 'palkia', impact: 'stats-types-abilities' },
  'giratina-origin': { baseName: 'giratina', impact: 'stats-types-abilities' },
  'necrozma-ultra': { baseName: 'necrozma', impact: 'stats-types-abilities' },
  'eternatus-eternamax': { baseName: 'eternatus', impact: 'stats-types-abilities' },
  'ursaluna-bloodmoon': { baseName: 'ursaluna', impact: 'stats-types-abilities' },
  'floette-eternal': { baseName: 'floette', impact: 'stats-types-abilities' },
}

const BATTLE_FORMS: Readonly<Record<string, { baseName: string; lookupName?: string; impact: FormGameplayImpact }>> = {
  'deoxys-attack': { baseName: 'deoxys', impact: 'stats-types-abilities' },
  'deoxys-defense': { baseName: 'deoxys', impact: 'stats-types-abilities' },
  'deoxys-speed': { baseName: 'deoxys', impact: 'stats-types-abilities' },
  'rotom-heat': { baseName: 'rotom', impact: 'stats-types-abilities' },
  'rotom-wash': { baseName: 'rotom', impact: 'stats-types-abilities' },
  'rotom-frost': { baseName: 'rotom', impact: 'stats-types-abilities' },
  'rotom-fan': { baseName: 'rotom', impact: 'stats-types-abilities' },
  'rotom-mow': { baseName: 'rotom', impact: 'stats-types-abilities' },
  'castform-sunny': { baseName: 'castform', impact: 'stats-types-abilities' },
  'castform-rainy': { baseName: 'castform', impact: 'stats-types-abilities' },
  'castform-snowy': { baseName: 'castform', impact: 'stats-types-abilities' },
  'cherrim-sunshine': { baseName: 'cherrim', lookupName: 'cherrim', impact: 'cosmetic' },
  'shaymin-sky': { baseName: 'shaymin', impact: 'stats-types-abilities' },
  'darmanitan-zen': { baseName: 'darmanitan', impact: 'stats-types-abilities' },
  'tornadus-therian': { baseName: 'tornadus', impact: 'stats-types-abilities' },
  'thundurus-therian': { baseName: 'thundurus', impact: 'stats-types-abilities' },
  'landorus-therian': { baseName: 'landorus', impact: 'stats-types-abilities' },
  'enamorus-therian': { baseName: 'enamorus', impact: 'stats-types-abilities' },
  'kyurem-white': { baseName: 'kyurem', impact: 'stats-types-abilities' },
  'kyurem-black': { baseName: 'kyurem', impact: 'stats-types-abilities' },
  'keldeo-resolute': { baseName: 'keldeo', impact: 'cosmetic' },
  'meloetta-pirouette': { baseName: 'meloetta', impact: 'stats-types-abilities' },
  'genesect-douse': { baseName: 'genesect', lookupName: 'genesect', impact: 'cosmetic' },
  'genesect-shock': { baseName: 'genesect', lookupName: 'genesect', impact: 'cosmetic' },
  'genesect-burn': { baseName: 'genesect', lookupName: 'genesect', impact: 'cosmetic' },
  'genesect-chill': { baseName: 'genesect', lookupName: 'genesect', impact: 'cosmetic' },
  'greninja-ash': { baseName: 'greninja', impact: 'stats-types-abilities' },
  'aegislash-blade': { baseName: 'aegislash', impact: 'stats-types-abilities' },
  'xerneas-active': { baseName: 'xerneas', lookupName: 'xerneas', impact: 'cosmetic' },
  'zygarde-10': { baseName: 'zygarde', impact: 'stats-types-abilities' },
  'zygarde-complete': { baseName: 'zygarde', impact: 'stats-types-abilities' },
  'hoopa-unbound': { baseName: 'hoopa', impact: 'stats-types-abilities' },
  'lycanroc-midnight': { baseName: 'lycanroc', impact: 'stats-types-abilities' },
  'lycanroc-dusk': { baseName: 'lycanroc', impact: 'stats-types-abilities' },
  'wishiwashi-school': { baseName: 'wishiwashi', impact: 'stats-types-abilities' },
  'mimikyu-busted': { baseName: 'mimikyu', impact: 'cosmetic' },
  'necrozma-dusk': { baseName: 'necrozma', impact: 'stats-types-abilities' },
  'necrozma-dawn': { baseName: 'necrozma', impact: 'stats-types-abilities' },
  'cramorant-gulping': { baseName: 'cramorant', impact: 'cosmetic' },
  'cramorant-gorging': { baseName: 'cramorant', impact: 'cosmetic' },
  'toxtricity-low-key': { baseName: 'toxtricity', impact: 'stats-types-abilities' },
  'eiscue-noice': { baseName: 'eiscue', impact: 'stats-types-abilities' },
  'morpeko-hangry': { baseName: 'morpeko', impact: 'cosmetic' },
  'zacian-crowned': { baseName: 'zacian', impact: 'stats-types-abilities' },
  'zamazenta-crowned': { baseName: 'zamazenta', impact: 'stats-types-abilities' },
  'urshifu-rapid-strike': { baseName: 'urshifu', impact: 'stats-types-abilities' },
  'calyrex-ice': { baseName: 'calyrex', impact: 'stats-types-abilities' },
  'calyrex-shadow': { baseName: 'calyrex', impact: 'stats-types-abilities' },
  'palafin-hero': { baseName: 'palafin', impact: 'stats-types-abilities' },
  'gimmighoul-roaming': { baseName: 'gimmighoul', impact: 'stats-types-abilities' },
  'koraidon-limited-build': { baseName: 'koraidon', impact: 'cosmetic' },
  'koraidon-sprinting-build': { baseName: 'koraidon', impact: 'cosmetic' },
  'koraidon-swimming-build': { baseName: 'koraidon', impact: 'cosmetic' },
  'koraidon-gliding-build': { baseName: 'koraidon', impact: 'cosmetic' },
  'miraidon-low-power-mode': { baseName: 'miraidon', impact: 'cosmetic' },
  'miraidon-drive-mode': { baseName: 'miraidon', impact: 'cosmetic' },
  'miraidon-aquatic-mode': { baseName: 'miraidon', impact: 'cosmetic' },
  'miraidon-glide-mode': { baseName: 'miraidon', impact: 'cosmetic' },
  'ogerpon-wellspring-mask': { baseName: 'ogerpon', impact: 'stats-types-abilities' },
  'ogerpon-hearthflame-mask': { baseName: 'ogerpon', impact: 'stats-types-abilities' },
  'ogerpon-cornerstone-mask': { baseName: 'ogerpon', impact: 'stats-types-abilities' },
  'ogerpon-teal-mask-tera': { baseName: 'ogerpon', lookupName: 'ogerpon', impact: 'stats-types-abilities' },
  'ogerpon-wellspring-mask-tera': {
    baseName: 'ogerpon',
    lookupName: 'ogerpon-wellspring-mask',
    impact: 'stats-types-abilities',
  },
  'ogerpon-hearthflame-mask-tera': {
    baseName: 'ogerpon',
    lookupName: 'ogerpon-hearthflame-mask',
    impact: 'stats-types-abilities',
  },
  'ogerpon-cornerstone-mask-tera': {
    baseName: 'ogerpon',
    lookupName: 'ogerpon-cornerstone-mask',
    impact: 'stats-types-abilities',
  },
  'terapagos-terastal': { baseName: 'terapagos', impact: 'stats-types-abilities' },
  'terapagos-stellar': { baseName: 'terapagos', impact: 'stats-types-abilities' },
}

const SEASONAL_FORMS: Readonly<Record<string, { baseName: string; lookupName?: string; impact: FormGameplayImpact }>> =
  {
    'deerling-summer': { baseName: 'deerling', lookupName: 'deerling', impact: 'cosmetic' },
    'deerling-autumn': { baseName: 'deerling', lookupName: 'deerling', impact: 'cosmetic' },
    'deerling-winter': { baseName: 'deerling', lookupName: 'deerling', impact: 'cosmetic' },
    'sawsbuck-summer': { baseName: 'sawsbuck', lookupName: 'sawsbuck', impact: 'cosmetic' },
    'sawsbuck-autumn': { baseName: 'sawsbuck', lookupName: 'sawsbuck', impact: 'cosmetic' },
    'sawsbuck-winter': { baseName: 'sawsbuck', lookupName: 'sawsbuck', impact: 'cosmetic' },
    'burmy-sandy': { baseName: 'burmy', lookupName: 'burmy', impact: 'cosmetic' },
    'burmy-trash': { baseName: 'burmy', lookupName: 'burmy', impact: 'cosmetic' },
    'wormadam-sandy': { baseName: 'wormadam', impact: 'stats-types-abilities' },
    'wormadam-trash': { baseName: 'wormadam', impact: 'stats-types-abilities' },
    'shellos-east': { baseName: 'shellos', lookupName: 'shellos', impact: 'cosmetic' },
    'gastrodon-east': { baseName: 'gastrodon', lookupName: 'gastrodon', impact: 'cosmetic' },
    'basculin-blue-striped': { baseName: 'basculin', impact: 'stats-types-abilities' },
    'basculin-white-striped': { baseName: 'basculin', impact: 'stats-types-abilities' },
  }

const COSMETIC_FORMS: Readonly<Record<string, { baseName: string; lookupName?: string; impact: FormGameplayImpact }>> =
  {
    'pichu-spiky-eared': { baseName: 'pichu', lookupName: 'pichu', impact: 'cosmetic' },
    'oricorio-pom-pom': { baseName: 'oricorio', impact: 'stats-types-abilities' },
    'oricorio-pau': { baseName: 'oricorio', impact: 'stats-types-abilities' },
    'oricorio-sensu': { baseName: 'oricorio', impact: 'stats-types-abilities' },
    'tatsugiri-droopy': { baseName: 'tatsugiri', impact: 'cosmetic' },
    'tatsugiri-stretchy': { baseName: 'tatsugiri', impact: 'cosmetic' },
    'squawkabilly-blue-plumage': { baseName: 'squawkabilly', impact: 'stats-types-abilities' },
    'squawkabilly-yellow-plumage': { baseName: 'squawkabilly', impact: 'stats-types-abilities' },
    'squawkabilly-white-plumage': { baseName: 'squawkabilly', impact: 'stats-types-abilities' },
    'pumpkaboo-small': { baseName: 'pumpkaboo', impact: 'stats-types-abilities' },
    'pumpkaboo-large': { baseName: 'pumpkaboo', impact: 'stats-types-abilities' },
    'pumpkaboo-super': { baseName: 'pumpkaboo', impact: 'stats-types-abilities' },
    'gourgeist-small': { baseName: 'gourgeist', impact: 'stats-types-abilities' },
    'gourgeist-large': { baseName: 'gourgeist', impact: 'stats-types-abilities' },
    'gourgeist-super': { baseName: 'gourgeist', impact: 'stats-types-abilities' },
    'magearna-original': { baseName: 'magearna', impact: 'cosmetic' },
    'sinistea-antique': { baseName: 'sinistea', lookupName: 'sinistea', impact: 'cosmetic' },
    'polteageist-antique': { baseName: 'polteageist', lookupName: 'polteageist', impact: 'cosmetic' },
    'zarude-dada': { baseName: 'zarude', impact: 'cosmetic' },
    'maushold-family-of-three': { baseName: 'maushold', impact: 'cosmetic' },
    'dudunsparce-three-segment': { baseName: 'dudunsparce', impact: 'cosmetic' },
    'poltchageist-artisan': { baseName: 'poltchageist', lookupName: 'poltchageist', impact: 'cosmetic' },
    'sinistcha-masterpiece': { baseName: 'sinistcha', lookupName: 'sinistcha', impact: 'cosmetic' },
  }

const SPECIES_PREFIX_NORMALIZERS: readonly [RegExp, string][] = [
  [/^urshifu-(?:single|rapid)-strike$/, 'urshifu'],
  [/^toxtricity-(?:amped|low-key)$/, 'toxtricity'],
  [/^tatsugiri-(?:curly|droopy|stretchy)$/, 'tatsugiri'],
]

function normalizeBaseSpecies(base: string) {
  for (const [pattern, species] of SPECIES_PREFIX_NORMALIZERS) {
    if (pattern.test(base)) return species
  }
  return base
}

export function isFormCategory(value: string | null): value is FormCategory {
  return value !== null && FORM_CATEGORIES.some((category) => category === value)
}

export function classifyPokemonForm(name: string): ClassifiedPokemonForm | null {
  if (!name || name.includes('-totem')) return null

  if (name.endsWith('-gmax')) {
    const rawBase = name.slice(0, -'-gmax'.length)
    return {
      category: 'gmax',
      baseName: normalizeBaseSpecies(rawBase),
      lookupName: name,
      impact: 'stats-types-abilities',
    }
  }

  if (/-mega(?:-|$)/.test(name)) {
    const [rawBase] = name.split('-mega')
    return {
      category: 'mega',
      baseName: normalizeBaseSpecies(rawBase),
      lookupName: name,
      impact: 'stats-types-abilities',
    }
  }

  if (name.startsWith('pikachu-')) {
    const suffix = name.slice('pikachu-'.length)
    if (PIKACHU_CAPS.has(suffix) || PIKACHU_COSPLAY.has(suffix)) {
      return {
        category: 'cosmetic',
        baseName: 'pikachu',
        lookupName: name,
        impact: 'cosmetic',
      }
    }
  }

  const regionalMatch = name.match(/^(.+?)-(alola|galar|hisui|paldea)(?:-(.+))?$/)
  if (regionalMatch) {
    return {
      category: 'regional',
      baseName: normalizeBaseSpecies(regionalMatch[1]),
      lookupName: name,
      impact: 'stats-types-abilities',
    }
  }

  if (Object.hasOwn(ANCIENT_FORMS, name)) {
    const entry = ANCIENT_FORMS[name]
    return {
      category: 'ancient',
      baseName: entry.baseName,
      lookupName: name,
      impact: entry.impact,
    }
  }

  if (Object.hasOwn(SEASONAL_FORMS, name)) {
    const entry = SEASONAL_FORMS[name]
    return {
      category: 'seasonal',
      baseName: entry.baseName,
      lookupName: entry.lookupName ?? name,
      impact: entry.impact,
    }
  }

  if (Object.hasOwn(BATTLE_FORMS, name)) {
    const entry = BATTLE_FORMS[name]
    return {
      category: 'battle',
      baseName: entry.baseName,
      lookupName: entry.lookupName ?? name,
      impact: entry.impact,
    }
  }

  const elementalMatch = name.match(/^(arceus|silvally)-([a-z]+)$/)
  if (elementalMatch && ELEMENTAL_TYPES.has(elementalMatch[2] as PokemonType)) {
    const type = elementalMatch[2] as PokemonType
    return {
      category: 'battle',
      baseName: elementalMatch[1],
      lookupName: elementalMatch[1],
      impact: 'stats-types-abilities',
      overrideTypes: [type],
    }
  }

  const miniorCoreMatch = name.match(/^minior-(red|orange|yellow|green|blue|indigo|violet)-core$/)
  if (miniorCoreMatch) {
    return {
      category: 'battle',
      baseName: 'minior',
      lookupName: name,
      impact: 'stats-types-abilities',
    }
  }

  if (Object.hasOwn(COSMETIC_FORMS, name)) {
    const entry = COSMETIC_FORMS[name]
    return {
      category: 'cosmetic',
      baseName: entry.baseName,
      lookupName: entry.lookupName ?? name,
      impact: entry.impact,
    }
  }

  if (/^unown-(?:[b-z]|exclamation|question)$/.test(name)) {
    return {
      category: 'cosmetic',
      baseName: 'unown',
      lookupName: 'unown',
      impact: 'cosmetic',
    }
  }

  if (name.startsWith('vivillon-') && VIVILLON_PATTERNS.has(name.slice('vivillon-'.length))) {
    return {
      category: 'cosmetic',
      baseName: 'vivillon',
      lookupName: 'vivillon',
      impact: 'cosmetic',
    }
  }

  if (name.startsWith('furfrou-') && FURFROU_TRIMS.has(name.slice('furfrou-'.length))) {
    return {
      category: 'cosmetic',
      baseName: 'furfrou',
      lookupName: 'furfrou',
      impact: 'cosmetic',
    }
  }

  const flowerMatch = name.match(/^(flabebe|floette|florges)-(yellow|orange|blue|white)$/)
  if (flowerMatch) {
    return {
      category: 'cosmetic',
      baseName: flowerMatch[1],
      lookupName: flowerMatch[1],
      impact: 'cosmetic',
    }
  }

  if (name.startsWith('alcremie-')) {
    const suffix = name.slice('alcremie-'.length)
    const sweetMatch = suffix.match(/^([a-z]+-(?:cream|swirl))-(.+)$/)
    if (
      ALCREMIE_CREAMS.has(suffix) ||
      (sweetMatch &&
        (ALCREMIE_CREAMS.has(sweetMatch[1]) ||
          (sweetMatch[1] === 'vanilla-cream' && ALCREMIE_NON_DEFAULT_SWEETS.has(sweetMatch[2]))))
    ) {
      return {
        category: 'cosmetic',
        baseName: 'alcremie',
        lookupName: 'alcremie',
        impact: 'cosmetic',
      }
    }
  }

  return null
}

export function formCategory(name: string): FormCategory | null {
  return classifyPokemonForm(name)?.category ?? null
}

type TranslationKey = Parameters<Translate>[0]
type FormLabelTranslate = Translate

const REGION_NAMES: Readonly<Record<string, string>> = {
  alola: 'Alola',
  galar: 'Galar',
  hisui: 'Hisui',
  paldea: 'Paldea',
}

const EXACT_VARIATION_KEYS: Readonly<Record<string, TranslationKey>> = {
  'kyogre-primal': 'pokemonForms.var.primal',
  'groudon-primal': 'pokemonForms.var.primal',
  'dialga-origin': 'pokemonForms.var.origin',
  'palkia-origin': 'pokemonForms.var.origin',
  'giratina-origin': 'pokemonForms.var.origin',
  'necrozma-ultra': 'pokemonForms.var.ultra',
  'eternatus-eternamax': 'pokemonForms.var.eternamax',
  'ursaluna-bloodmoon': 'pokemonForms.var.bloodmoon',
  'floette-eternal': 'pokemonForms.var.eternal',
  'deoxys-attack': 'pokemonForms.var.attack',
  'deoxys-defense': 'pokemonForms.var.defense',
  'deoxys-speed': 'pokemonForms.var.speed',
  'rotom-heat': 'pokemonForms.var.heat',
  'rotom-wash': 'pokemonForms.var.wash',
  'rotom-frost': 'pokemonForms.var.frost',
  'rotom-fan': 'pokemonForms.var.fan',
  'rotom-mow': 'pokemonForms.var.mow',
  'castform-sunny': 'pokemonForms.var.sunny',
  'castform-rainy': 'pokemonForms.var.rainy',
  'castform-snowy': 'pokemonForms.var.snowy',
  'cherrim-sunshine': 'pokemonForms.var.sunshine',
  'shaymin-sky': 'pokemonForms.var.sky',
  'darmanitan-zen': 'pokemonForms.var.zen',
  'tornadus-therian': 'pokemonForms.var.therian',
  'thundurus-therian': 'pokemonForms.var.therian',
  'landorus-therian': 'pokemonForms.var.therian',
  'enamorus-therian': 'pokemonForms.var.therian',
  'kyurem-white': 'pokemonForms.var.kyuremWhite',
  'kyurem-black': 'pokemonForms.var.kyuremBlack',
  'keldeo-resolute': 'pokemonForms.var.resolute',
  'meloetta-pirouette': 'pokemonForms.var.pirouette',
  'genesect-douse': 'pokemonForms.var.douse',
  'genesect-shock': 'pokemonForms.var.shock',
  'genesect-burn': 'pokemonForms.var.burn',
  'genesect-chill': 'pokemonForms.var.chill',
  'greninja-ash': 'pokemonForms.var.ash',
  'aegislash-blade': 'pokemonForms.var.blade',
  'xerneas-active': 'pokemonForms.var.active',
  'zygarde-10': 'pokemonForms.var.zygarde10',
  'zygarde-complete': 'pokemonForms.var.complete',
  'hoopa-unbound': 'pokemonForms.var.unbound',
  'lycanroc-midnight': 'pokemonForms.var.midnight',
  'lycanroc-dusk': 'pokemonForms.var.dusk',
  'wishiwashi-school': 'pokemonForms.var.school',
  'mimikyu-busted': 'pokemonForms.var.busted',
  'necrozma-dusk': 'pokemonForms.var.duskMane',
  'necrozma-dawn': 'pokemonForms.var.dawnWings',
  'cramorant-gulping': 'pokemonForms.var.gulping',
  'cramorant-gorging': 'pokemonForms.var.gorging',
  'toxtricity-low-key': 'pokemonForms.var.lowKey',
  'eiscue-noice': 'pokemonForms.var.noice',
  'morpeko-hangry': 'pokemonForms.var.hangry',
  'zacian-crowned': 'pokemonForms.var.crowned',
  'zamazenta-crowned': 'pokemonForms.var.crowned',
  'urshifu-rapid-strike': 'pokemonForms.var.rapidStrike',
  'calyrex-ice': 'pokemonForms.var.iceRider',
  'calyrex-shadow': 'pokemonForms.var.shadowRider',
  'palafin-hero': 'pokemonForms.var.hero',
  'gimmighoul-roaming': 'pokemonForms.var.roaming',
  'ogerpon-wellspring-mask': 'pokemonForms.var.wellspringMask',
  'ogerpon-hearthflame-mask': 'pokemonForms.var.hearthflameMask',
  'ogerpon-cornerstone-mask': 'pokemonForms.var.cornerstoneMask',
  'ogerpon-teal-mask-tera': 'pokemonForms.var.tealMaskTera',
  'ogerpon-wellspring-mask-tera': 'pokemonForms.var.wellspringMaskTera',
  'ogerpon-hearthflame-mask-tera': 'pokemonForms.var.hearthflameMaskTera',
  'ogerpon-cornerstone-mask-tera': 'pokemonForms.var.cornerstoneMaskTera',
  'terapagos-terastal': 'pokemonForms.var.terastal',
  'terapagos-stellar': 'pokemonForms.var.stellar',
  'deerling-summer': 'pokemonForms.var.summer',
  'deerling-autumn': 'pokemonForms.var.autumn',
  'deerling-winter': 'pokemonForms.var.winter',
  'sawsbuck-summer': 'pokemonForms.var.summer',
  'sawsbuck-autumn': 'pokemonForms.var.autumn',
  'sawsbuck-winter': 'pokemonForms.var.winter',
  'burmy-sandy': 'evolution.cloak.sandy',
  'burmy-trash': 'evolution.cloak.trash',
  'wormadam-sandy': 'evolution.cloak.sandy',
  'wormadam-trash': 'evolution.cloak.trash',
  'shellos-east': 'pokemonForms.var.eastSea',
  'gastrodon-east': 'pokemonForms.var.eastSea',
  'basculin-blue-striped': 'evolution.stripe.blue',
  'basculin-white-striped': 'evolution.stripe.white',
  'pichu-spiky-eared': 'pokemonForms.var.spikyEared',
  'oricorio-pom-pom': 'pokemonForms.var.pomPom',
  'oricorio-pau': 'pokemonForms.var.pau',
  'oricorio-sensu': 'pokemonForms.var.sensu',
  'tatsugiri-droopy': 'pokemonForms.var.droopy',
  'tatsugiri-stretchy': 'pokemonForms.var.stretchy',
  'squawkabilly-blue-plumage': 'pokemonForms.var.bluePlumage',
  'squawkabilly-yellow-plumage': 'pokemonForms.var.yellowPlumage',
  'squawkabilly-white-plumage': 'pokemonForms.var.whitePlumage',
  'pumpkaboo-small': 'pokemonForms.var.sizeSmall',
  'pumpkaboo-large': 'pokemonForms.var.sizeLarge',
  'pumpkaboo-super': 'pokemonForms.var.sizeSuper',
  'gourgeist-small': 'pokemonForms.var.sizeSmall',
  'gourgeist-large': 'pokemonForms.var.sizeLarge',
  'gourgeist-super': 'pokemonForms.var.sizeSuper',
  'magearna-original': 'pokemonForms.var.originalColor',
  'sinistea-antique': 'pokemonForms.var.antique',
  'polteageist-antique': 'pokemonForms.var.antique',
  'zarude-dada': 'pokemonForms.var.dada',
  'maushold-family-of-three': 'pokemonForms.var.familyOfThree',
  'dudunsparce-three-segment': 'pokemonForms.var.threeSegment',
  'poltchageist-artisan': 'pokemonForms.var.artisan',
  'sinistcha-masterpiece': 'pokemonForms.var.masterpiece',
}

const VIVILLON_PATTERN_KEYS: Readonly<Record<string, TranslationKey>> = {
  savanna: 'pokemonForms.pattern.savanna',
  'icy-snow': 'pokemonForms.pattern.icySnow',
  polar: 'pokemonForms.pattern.polar',
  tundra: 'pokemonForms.pattern.tundra',
  continental: 'pokemonForms.pattern.continental',
  garden: 'pokemonForms.pattern.garden',
  elegant: 'pokemonForms.pattern.elegant',
  modern: 'pokemonForms.pattern.modern',
  marine: 'pokemonForms.pattern.marine',
  archipelago: 'pokemonForms.pattern.archipelago',
  'high-plains': 'pokemonForms.pattern.highPlains',
  sandstorm: 'pokemonForms.pattern.sandstorm',
  river: 'pokemonForms.pattern.river',
  monsoon: 'pokemonForms.pattern.monsoon',
  sun: 'pokemonForms.pattern.sun',
  ocean: 'pokemonForms.pattern.ocean',
  jungle: 'pokemonForms.pattern.jungle',
  fancy: 'pokemonForms.pattern.fancy',
  'poke-ball': 'pokemonForms.pattern.pokeBall',
}

const FLOWER_COLOR_KEYS: Readonly<Record<string, TranslationKey>> = {
  yellow: 'pokemonForms.color.yellow',
  orange: 'pokemonForms.color.orange',
  blue: 'pokemonForms.color.blue',
  white: 'pokemonForms.color.white',
}

const MINIOR_COLOR_KEYS: Readonly<Record<string, TranslationKey>> = {
  red: 'pokemonForms.color.red',
  orange: 'pokemonForms.color.orange',
  yellow: 'pokemonForms.color.yellow',
  green: 'pokemonForms.color.green',
  blue: 'pokemonForms.color.blue',
  indigo: 'pokemonForms.color.indigo',
  violet: 'pokemonForms.color.violet',
}

const ALCREMIE_CREAM_KEYS: Readonly<Record<string, TranslationKey>> = {
  'vanilla-cream': 'pokemonForms.cream.vanilla',
  'ruby-cream': 'pokemonForms.cream.ruby',
  'matcha-cream': 'pokemonForms.cream.matcha',
  'mint-cream': 'pokemonForms.cream.mint',
  'lemon-cream': 'pokemonForms.cream.lemon',
  'salted-cream': 'pokemonForms.cream.salted',
  'ruby-swirl': 'pokemonForms.cream.rubySwirl',
  'caramel-swirl': 'pokemonForms.cream.caramelSwirl',
  'rainbow-swirl': 'pokemonForms.cream.rainbowSwirl',
}

const PIKACHU_CAP_KEYS: Readonly<Record<string, TranslationKey>> = {
  'original-cap': 'pokemonForms.cap.original',
  'hoenn-cap': 'pokemonForms.cap.hoenn',
  'sinnoh-cap': 'pokemonForms.cap.sinnoh',
  'unova-cap': 'pokemonForms.cap.unova',
  'kalos-cap': 'pokemonForms.cap.kalos',
  'alola-cap': 'pokemonForms.cap.alola',
  'partner-cap': 'pokemonForms.cap.partner',
  'world-cap': 'pokemonForms.cap.world',
}

export function formLabels(name: string, category: FormCategory, t?: FormLabelTranslate, language?: Language) {
  if (category === 'gmax') {
    const rawBase = name.replace(/-gmax$/, '')
    const baseName = normalizeBaseSpecies(rawBase)
    const detail = rawBase !== baseName ? ` · ${prettyName(rawBase.slice(baseName.length + 1))}` : ''
    return { baseName, pokemon: prettyName(baseName), variation: `${t?.('forms.gmax') ?? 'Gigantamax'}${detail}` }
  }

  if (category === 'mega') {
    const [rawBase, suffix = ''] = name.split('-mega')
    const baseName = normalizeBaseSpecies(rawBase)
    const preDetail = rawBase !== baseName ? ` · ${prettyName(rawBase.slice(baseName.length + 1))}` : ''
    return {
      baseName,
      pokemon: prettyName(baseName),
      variation: `${t?.('form.mega') ?? 'Mega Form'}${suffix ? ` ${prettyName(suffix.replace(/^-/, ''))}` : ''}${preDetail}`,
    }
  }

  if (category === 'regional') {
    const regionalMatch = name.match(/-(alola|galar|hisui|paldea)(?:-(.+))?$/)
    if (regionalMatch?.index !== undefined) {
      const detail = regionalMatch[2] ? ` · ${prettyName(regionalMatch[2])}` : ''
      const baseName = normalizeBaseSpecies(name.slice(0, regionalMatch.index))
      const regionLabel = t
        ? t('pokemonForms.regionForm', { region: REGION_NAMES[regionalMatch[1]] })
        : `${REGION_NAMES[regionalMatch[1]]} form`
      return { baseName, pokemon: prettyName(baseName), variation: `${regionLabel}${detail}` }
    }
  }

  const classified = classifyPokemonForm(name)
  const baseName = classified?.baseName ?? name
  const pokemon = prettyName(baseName)
  const suffix = name.startsWith(`${baseName}-`) ? name.slice(baseName.length + 1) : ''

  if (Object.hasOwn(EXACT_VARIATION_KEYS, name)) {
    const key = EXACT_VARIATION_KEYS[name]
    return { baseName, pokemon, variation: t ? t(key) : prettyName(suffix || name) }
  }

  if (classified?.overrideTypes?.[0]) {
    const type = classified.overrideTypes[0]
    const labels = language ? (typeLabelMessages[language] as Readonly<Record<string, string>>) : undefined
    const typeLabel = labels && Object.hasOwn(labels, type) ? labels[type] : prettyName(type)
    return {
      baseName,
      pokemon,
      variation: t ? t('pokemonForms.typeForm', { type: typeLabel }) : `${typeLabel} Type`,
    }
  }

  if (baseName === 'minior' && suffix.endsWith('-core')) {
    const color = suffix.slice(0, -'-core'.length)
    const colorLabel = t && Object.hasOwn(MINIOR_COLOR_KEYS, color) ? t(MINIOR_COLOR_KEYS[color]) : prettyName(color)
    return {
      baseName,
      pokemon,
      variation: t ? t('pokemonForms.coreForm', { color: colorLabel }) : `${colorLabel} Core`,
    }
  }

  if (baseName === 'unown' && suffix) {
    const symbol = suffix === 'exclamation' ? '!' : suffix === 'question' ? '?' : suffix.toUpperCase()
    const key = suffix.length === 1 ? 'pokemonForms.unownLetter' : 'pokemonForms.unownSymbol'
    return {
      baseName,
      pokemon,
      variation: t ? t(key, { value: symbol }) : `Form ${symbol}`,
    }
  }

  if (baseName === 'vivillon' && suffix) {
    const patternLabel =
      t && Object.hasOwn(VIVILLON_PATTERN_KEYS, suffix) ? t(VIVILLON_PATTERN_KEYS[suffix]) : prettyName(suffix)
    return {
      baseName,
      pokemon,
      variation: t ? t('pokemonForms.patternForm', { pattern: patternLabel }) : `${patternLabel} Pattern`,
    }
  }

  if (baseName === 'furfrou' && suffix) {
    return {
      baseName,
      pokemon,
      variation: t ? t('pokemonForms.trimForm', { trim: prettyName(suffix) }) : `${prettyName(suffix)} Trim`,
    }
  }

  if ((baseName === 'flabebe' || baseName === 'floette' || baseName === 'florges') && suffix) {
    const colorLabel = t && Object.hasOwn(FLOWER_COLOR_KEYS, suffix) ? t(FLOWER_COLOR_KEYS[suffix]) : prettyName(suffix)
    return {
      baseName,
      pokemon,
      variation: t ? t('pokemonForms.flowerForm', { color: colorLabel }) : `${colorLabel} Flower`,
    }
  }

  if (baseName === 'alcremie' && suffix) {
    const sweetMatch = suffix.match(/^([a-z]+-(?:cream|swirl))-(.+)$/)
    const creamKey = sweetMatch ? sweetMatch[1] : suffix
    const creamLabel =
      t && Object.hasOwn(ALCREMIE_CREAM_KEYS, creamKey) ? t(ALCREMIE_CREAM_KEYS[creamKey]) : prettyName(creamKey)
    const sweetDetail = sweetMatch ? ` · ${prettyName(sweetMatch[2])}` : ''
    return { baseName, pokemon, variation: `${creamLabel}${sweetDetail}` }
  }

  if (baseName === 'pikachu' && Object.hasOwn(PIKACHU_CAP_KEYS, suffix)) {
    const capLabel = t ? t(PIKACHU_CAP_KEYS[suffix]) : prettyName(suffix.replace(/-cap$/, ''))
    return {
      baseName,
      pokemon,
      variation: t ? t('pokemonForms.capForm', { cap: capLabel }) : `${capLabel} Cap`,
    }
  }

  if (baseName === 'pikachu' && PIKACHU_COSPLAY.has(suffix)) {
    return {
      baseName,
      pokemon,
      variation: suffix === 'phd' ? 'Ph.D.' : prettyName(suffix),
    }
  }

  return {
    baseName,
    pokemon,
    variation: suffix ? prettyName(suffix) : prettyName(name),
  }
}
