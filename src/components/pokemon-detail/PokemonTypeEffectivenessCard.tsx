import { ShieldAlert } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useLanguage, type TranslationKey } from '../../contexts/LanguageContext'
import { formatNumber, prettyName } from '../../lib/api'
import {
  applyAbilityToTypeMultipliers,
  filterDefensiveAbilities,
  type AbilityTypeEffectivenessEntry,
  type DefensiveAbilityRuleKey,
} from '../../lib/ability-type-effectiveness'
import { calculateTypeMultipliers } from '../../lib/type-effectiveness'
import type { Pokemon, TypeDamageRelations } from '../../types'
import { LocalizedResourceName } from '../LocalizedResourceName'
import { TypeBadge } from '../TypeBadge'

type Props = {
  pokemonTypes: readonly string[]
  abilities: Pokemon['abilities']
  typeRelations: TypeDamageRelations[]
  ready: boolean
  error: boolean
}

const ABILITY_RULE_KEYS: Record<DefensiveAbilityRuleKey, TranslationKey> = {
  levitate: 'detail.abilityRule.levitate',
  'earth-eater': 'detail.abilityRule.earthEater',
  'volt-absorb': 'detail.abilityRule.voltAbsorb',
  'water-absorb': 'detail.abilityRule.waterAbsorb',
  'flash-fire': 'detail.abilityRule.flashFire',
  'lightning-rod': 'detail.abilityRule.lightningRod',
  'motor-drive': 'detail.abilityRule.motorDrive',
  'storm-drain': 'detail.abilityRule.stormDrain',
  'sap-sipper': 'detail.abilityRule.sapSipper',
  'well-baked-body': 'detail.abilityRule.wellBakedBody',
  'dry-skin': 'detail.abilityRule.drySkin',
  'thick-fat': 'detail.abilityRule.thickFat',
  heatproof: 'detail.abilityRule.heatproof',
  'water-bubble': 'detail.abilityRule.waterBubble',
  fluffy: 'detail.abilityRule.fluffy',
  'purifying-salt': 'detail.abilityRule.purifyingSalt',
  filter: 'detail.abilityRule.superEffectiveReduction',
  'solid-rock': 'detail.abilityRule.superEffectiveReduction',
  'prism-armor': 'detail.abilityRule.superEffectiveReduction',
  'wonder-guard': 'detail.abilityRule.wonderGuard',
  'desolate-land': 'detail.abilityRule.desolateLand',
  'primordial-sea': 'detail.abilityRule.primordialSea',
  'delta-stream': 'detail.abilityRule.deltaStream',
}

export function PokemonTypeEffectivenessCard({ pokemonTypes, abilities, typeRelations, ready, error }: Props) {
  const { language, t } = useLanguage()
  const abilityLabelId = useId()
  const defensiveAbilities = useMemo(() => filterDefensiveAbilities(abilities, pokemonTypes), [abilities, pokemonTypes])
  const [selectedAbility, setSelectedAbility] = useState('')
  const activeAbility = defensiveAbilities.some(({ ability }) => ability.name === selectedAbility)
    ? selectedAbility
    : ''

  const baseMultipliers = useMemo(() => calculateTypeMultipliers(typeRelations), [typeRelations])
  const summary = useMemo(
    () => applyAbilityToTypeMultipliers(pokemonTypes, baseMultipliers, activeAbility || null),
    [pokemonTypes, baseMultipliers, activeAbility],
  )

  const abilityNote = summary.ability
    ? t(ABILITY_RULE_KEYS[summary.ability], { ability: prettyName(summary.ability) })
    : null

  const renderItem = (entry: AbilityTypeEffectivenessEntry, variant?: 'resistance' | 'immunity' | 'neutralized') => {
    const direction = entry.changed ? (entry.multiplier < entry.baseMultiplier ? 'improved' : 'worsened') : ''
    const className = ['effectiveness-item', variant, entry.changed ? 'changed' : '', direction]
      .filter(Boolean)
      .join(' ')
    const currentFormatted = formatNumber(entry.multiplier, language)
    const baseFormatted = formatNumber(entry.baseMultiplier, language)

    return (
      <span className={className} key={entry.type} data-changed={entry.changed ? 'true' : undefined}>
        <TypeBadge type={entry.type} />
        {entry.changed ? (
          <span
            className="effectiveness-delta"
            aria-label={t('detail.effectivenessChangedFrom', { from: baseFormatted, to: currentFormatted })}
          >
            <s className="effectiveness-base" aria-hidden="true">
              {baseFormatted}×
            </s>
            <span className="effectiveness-arrow" aria-hidden="true">
              →
            </span>
            <b aria-hidden="true">{currentFormatted}×</b>
          </span>
        ) : (
          <b>{currentFormatted}×</b>
        )}
      </span>
    )
  }

  return (
    <article className="info-card weaknesses-card">
      <h2>
        <ShieldAlert />
        {t('detail.typeEffectiveness')}
      </h2>
      {!ready && !error && <p className="muted">{t('common.loading')}</p>}
      {error && <p className="muted">{t('detail.weaknessesUnavailable')}</p>}
      {ready && !error && (
        <>
          <p>{t('detail.weaknessesDesc')}</p>
          {defensiveAbilities.length > 0 && (
            <div className="effectiveness-ability-controls">
              <span className="effectiveness-ability-label" id={abilityLabelId}>
                {t('detail.effectivenessAbilityLabel')}
              </span>
              <div className="effectiveness-ability-options" role="group" aria-labelledby={abilityLabelId}>
                <button
                  type="button"
                  className={`effectiveness-ability-option ${activeAbility === '' ? 'selected' : ''}`}
                  aria-pressed={activeAbility === ''}
                  onClick={() => setSelectedAbility('')}
                >
                  {t('detail.effectivenessAbilityDefault')}
                </button>
                {defensiveAbilities.map(({ ability, is_hidden }) => {
                  const isSelected = activeAbility === ability.name
                  return (
                    <button
                      type="button"
                      key={ability.name}
                      className={`effectiveness-ability-option ${isSelected ? 'selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedAbility(ability.name)}
                    >
                      <LocalizedResourceName resource={ability} />
                      {is_hidden && (
                        <>
                          {' '}
                          <small className="effectiveness-hidden-tag">{t('ability.hidden')}</small>
                        </>
                      )}
                    </button>
                  )
                })}
              </div>
              {abilityNote && (
                <p className="effectiveness-ability-note" role="status" aria-live="polite">
                  {abilityNote}
                </p>
              )}
            </div>
          )}
          <div className="effectiveness-groups">
            <section>
              <h3>{t('detail.weaknesses')}</h3>
              {summary.weaknesses.length ? (
                <div className="effectiveness-list">{summary.weaknesses.map((entry) => renderItem(entry))}</div>
              ) : (
                <p className="muted">{t('detail.noWeaknesses')}</p>
              )}
            </section>
            <section>
              <h3>{t('detail.resistances')}</h3>
              {summary.resistances.length ? (
                <div className="effectiveness-list">
                  {summary.resistances.map((entry) => renderItem(entry, 'resistance'))}
                </div>
              ) : (
                <p className="muted">{t('detail.noResistances')}</p>
              )}
            </section>
            <section>
              <h3>{t('detail.immunities')}</h3>
              {summary.immunities.length ? (
                <div className="effectiveness-list">
                  {summary.immunities.map((entry) => renderItem(entry, 'immunity'))}
                </div>
              ) : (
                <p className="muted">{t('detail.noImmunities')}</p>
              )}
            </section>
            {summary.neutralized.length > 0 && (
              <section>
                <h3>{t('detail.neutralizedTypes')}</h3>
                <div className="effectiveness-list">
                  {summary.neutralized.map((entry) => renderItem(entry, 'neutralized'))}
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </article>
  )
}
