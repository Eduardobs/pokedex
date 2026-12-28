import { describe, expect, it } from 'vitest'
import { messages } from '../i18n/messages'
import type { Language, Translate } from '../i18n/types'
import { classifyPokemonForm, FORM_CATEGORIES, formCategory, formLabels, isFormCategory } from './pokemon-forms'

function makeTranslator(language: Language): Translate {
  return (key, variables) => {
    const template: string = messages[language][key]
    if (!variables) return template
    return Object.entries(variables).reduce(
      (result, [name, value]) => result.replaceAll(`{${name}}`, String(value)),
      template,
    )
  }
}

describe('pokemon-forms classification', () => {
  it('validates supported category slugs', () => {
    for (const category of FORM_CATEGORIES) {
      expect(isFormCategory(category)).toBe(true)
    }
    expect(isFormCategory('all')).toBe(false)
    expect(isFormCategory('unknown')).toBe(false)
    expect(isFormCategory(null)).toBe(false)
  })

  it.each([
    ['raichu-alola', 'regional', 'raichu', 'raichu-alola', 'stats-types-abilities'],
    ['darmanitan-galar-zen', 'regional', 'darmanitan', 'darmanitan-galar-zen', 'stats-types-abilities'],
    ['growlithe-hisui', 'regional', 'growlithe', 'growlithe-hisui', 'stats-types-abilities'],
    ['tauros-paldea-blaze-breed', 'regional', 'tauros', 'tauros-paldea-blaze-breed', 'stats-types-abilities'],
    ['charizard-mega-x', 'mega', 'charizard', 'charizard-mega-x', 'stats-types-abilities'],
    ['tatsugiri-droopy-mega', 'mega', 'tatsugiri', 'tatsugiri-droopy-mega', 'stats-types-abilities'],
    ['pikachu-gmax', 'gmax', 'pikachu', 'pikachu-gmax', 'stats-types-abilities'],
    ['urshifu-single-strike-gmax', 'gmax', 'urshifu', 'urshifu-single-strike-gmax', 'stats-types-abilities'],
    ['deoxys-attack', 'battle', 'deoxys', 'deoxys-attack', 'stats-types-abilities'],
    ['rotom-heat', 'battle', 'rotom', 'rotom-heat', 'stats-types-abilities'],
    ['castform-sunny', 'battle', 'castform', 'castform-sunny', 'stats-types-abilities'],
    ['aegislash-blade', 'battle', 'aegislash', 'aegislash-blade', 'stats-types-abilities'],
    ['palafin-hero', 'battle', 'palafin', 'palafin-hero', 'stats-types-abilities'],
    ['ogerpon-wellspring-mask', 'battle', 'ogerpon', 'ogerpon-wellspring-mask', 'stats-types-abilities'],
    ['terapagos-stellar', 'battle', 'terapagos', 'terapagos-stellar', 'stats-types-abilities'],
    ['arceus-fire', 'battle', 'arceus', 'arceus', 'stats-types-abilities'],
    ['silvally-water', 'battle', 'silvally', 'silvally', 'stats-types-abilities'],
    ['minior-blue-core', 'battle', 'minior', 'minior-blue-core', 'stats-types-abilities'],
    ['cherrim-sunshine', 'battle', 'cherrim', 'cherrim', 'cosmetic'],
    ['deerling-summer', 'seasonal', 'deerling', 'deerling', 'cosmetic'],
    ['sawsbuck-winter', 'seasonal', 'sawsbuck', 'sawsbuck', 'cosmetic'],
    ['burmy-sandy', 'seasonal', 'burmy', 'burmy', 'cosmetic'],
    ['wormadam-trash', 'seasonal', 'wormadam', 'wormadam-trash', 'stats-types-abilities'],
    ['shellos-east', 'seasonal', 'shellos', 'shellos', 'cosmetic'],
    ['gastrodon-east', 'seasonal', 'gastrodon', 'gastrodon', 'cosmetic'],
    ['basculin-white-striped', 'seasonal', 'basculin', 'basculin-white-striped', 'stats-types-abilities'],
    ['unown-b', 'cosmetic', 'unown', 'unown', 'cosmetic'],
    ['unown-exclamation', 'cosmetic', 'unown', 'unown', 'cosmetic'],
    ['vivillon-savanna', 'cosmetic', 'vivillon', 'vivillon', 'cosmetic'],
    ['alcremie-ruby-cream', 'cosmetic', 'alcremie', 'alcremie', 'cosmetic'],
    ['alcremie-vanilla-cream-love-sweet', 'cosmetic', 'alcremie', 'alcremie', 'cosmetic'],
    ['furfrou-heart', 'cosmetic', 'furfrou', 'furfrou', 'cosmetic'],
    ['flabebe-blue', 'cosmetic', 'flabebe', 'flabebe', 'cosmetic'],
    ['oricorio-pom-pom', 'cosmetic', 'oricorio', 'oricorio-pom-pom', 'stats-types-abilities'],
    ['pikachu-original-cap', 'cosmetic', 'pikachu', 'pikachu-original-cap', 'cosmetic'],
    ['pikachu-alola-cap', 'cosmetic', 'pikachu', 'pikachu-alola-cap', 'cosmetic'],
    ['tatsugiri-droopy', 'cosmetic', 'tatsugiri', 'tatsugiri-droopy', 'cosmetic'],
    ['squawkabilly-blue-plumage', 'cosmetic', 'squawkabilly', 'squawkabilly-blue-plumage', 'stats-types-abilities'],
    ['kyogre-primal', 'ancient', 'kyogre', 'kyogre-primal', 'stats-types-abilities'],
    ['groudon-primal', 'ancient', 'groudon', 'groudon-primal', 'stats-types-abilities'],
    ['dialga-origin', 'ancient', 'dialga', 'dialga-origin', 'stats-types-abilities'],
    ['palkia-origin', 'ancient', 'palkia', 'palkia-origin', 'stats-types-abilities'],
    ['giratina-origin', 'ancient', 'giratina', 'giratina-origin', 'stats-types-abilities'],
    ['necrozma-ultra', 'ancient', 'necrozma', 'necrozma-ultra', 'stats-types-abilities'],
    ['eternatus-eternamax', 'ancient', 'eternatus', 'eternatus-eternamax', 'stats-types-abilities'],
    ['ursaluna-bloodmoon', 'ancient', 'ursaluna', 'ursaluna-bloodmoon', 'stats-types-abilities'],
    ['floette-eternal', 'ancient', 'floette', 'floette-eternal', 'stats-types-abilities'],
  ] as const)(
    'classifies %s as %s (base=%s, lookup=%s, impact=%s)',
    (slug, expectedCategory, expectedBase, expectedLookup, expectedImpact) => {
      const classified = classifyPokemonForm(slug)
      expect(classified).not.toBeNull()
      expect(classified?.category).toBe(expectedCategory)
      expect(classified?.baseName).toBe(expectedBase)
      expect(classified?.lookupName).toBe(expectedLookup)
      expect(classified?.impact).toBe(expectedImpact)
      expect(formCategory(slug)).toBe(expectedCategory)
    },
  )

  it('exposes override types for Arceus and Silvally elemental forms', () => {
    expect(classifyPokemonForm('arceus-fire')?.overrideTypes).toEqual(['fire'])
    expect(classifyPokemonForm('silvally-fairy')?.overrideTypes).toEqual(['fairy'])
    expect(classifyPokemonForm('rotom-heat')?.overrideTypes).toBeUndefined()
  })

  it.each([
    'pikachu',
    'bulbasaur',
    'deoxys-normal',
    'rotom',
    'castform',
    'aegislash-shield',
    'palafin-zero',
    'ogerpon',
    'ogerpon-teal-mask',
    'terapagos',
    'terapagos-normal',
    'deerling-spring',
    'sawsbuck-spring',
    'burmy-plant',
    'wormadam-plant',
    'shellos-west',
    'gastrodon-west',
    'basculin-red-striped',
    'unown-a',
    'vivillon-meadow',
    'alcremie-vanilla-cream',
    'alcremie-vanilla-cream-strawberry-sweet',
    'furfrou-natural',
    'flabebe-red',
    'floette-red',
    'florges-red',
    'oricorio-baile',
    'tatsugiri-curly',
    'squawkabilly-green-plumage',
    'kyogre',
    'groudon',
    'dialga',
    'palkia',
    'giratina-altered',
    'arceus-normal',
    'arceus-unknown',
    'silvally-normal',
    'raticate-totem-alola',
    'mimikyu-totem-busted',
    'scatterbug-savanna',
    'spewpa-savanna',
    'mothim-sandy',
    'minior-orange-meteor',
    'zygarde-50',
    'zygarde-50-power-construct',
    'zygarde-10-power-construct',
    'greninja-battle-bond',
    'pikachu-starter',
    'meowstic-female',
    'oinkologne-female',
  ])('excludes base, duplicate, and gender-only form %s', (slug) => {
    expect(classifyPokemonForm(slug)).toBeNull()
    expect(formCategory(slug)).toBeNull()
  })

  it('formats clear localized variation labels in pt-BR, en, and es', () => {
    const tPt = makeTranslator('pt-BR')
    const tEn = makeTranslator('en')
    const tEs = makeTranslator('es')

    expect(formLabels('rotom-heat', 'battle', tPt)).toEqual({
      baseName: 'rotom',
      pokemon: 'Rotom',
      variation: 'Forma Calor',
    })
    expect(formLabels('rotom-heat', 'battle', tEn).variation).toBe('Heat Form')
    expect(formLabels('rotom-heat', 'battle', tEs).variation).toBe('Forma Calor')

    expect(formLabels('vivillon-savanna', 'cosmetic', tPt)).toEqual({
      baseName: 'vivillon',
      pokemon: 'Vivillon',
      variation: 'Padrão Savana',
    })
    expect(formLabels('vivillon-savanna', 'cosmetic', tEn).variation).toBe('Savanna Pattern')
    expect(formLabels('vivillon-savanna', 'cosmetic', tEs).variation).toBe('Patrón Sabana')

    expect(formLabels('kyogre-primal', 'ancient', tPt)).toEqual({
      baseName: 'kyogre',
      pokemon: 'Kyogre',
      variation: 'Forma Primordial',
    })
    expect(formLabels('kyogre-primal', 'ancient', tEn).variation).toBe('Primal Form')
    expect(formLabels('kyogre-primal', 'ancient', tEs).variation).toBe('Forma Primigenia')

    expect(formLabels('arceus-fire', 'battle', tPt, 'pt-BR').variation).toBe('Forma Fogo')
    expect(formLabels('arceus-fire', 'battle', tEn, 'en').variation).toBe('Fire Form')
    expect(formLabels('arceus-fire', 'battle', tEs, 'es').variation).toBe('Forma Fuego')
    expect(formLabels('unown-b', 'cosmetic', tPt).variation).toBe('Letra B')
    expect(formLabels('unown-question', 'cosmetic', tPt).variation).toBe('Símbolo ?')
    expect(formLabels('pikachu-alola-cap', 'cosmetic', tPt).variation).toBe('Boné Alola')
    expect(formLabels('deerling-summer', 'seasonal', tPt).variation).toBe('Forma Verão')
  })
})
