import { AlertCircle, ArrowUpRight, Info, Sparkles } from 'lucide-react'
import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { getGenderDifferenceDescription } from '../data/gender-difference-descriptions'
import { prettyName } from '../lib/api'
import {
  generationRoman,
  resolveGenderComparisonSprites,
  type GenderDifferenceEntry,
  type GenderDifferenceSpriteSet,
} from '../lib/gender-differences'
import { TypeBadge } from './TypeBadge'

type SortMetric = { label: string; value: number | string }

type Props = {
  entry: GenderDifferenceEntry
  sprites?: GenderDifferenceSpriteSet
  spritesLoading: boolean
  spritesError: boolean
  onRetrySprites: () => void
  globalShiny: boolean
  catalogSearch?: string
  sortMetric?: SortMetric
}

export const GenderDifferenceCard = memo(function GenderDifferenceCard({
  entry,
  sprites,
  spritesLoading,
  spritesError,
  onRetrySprites,
  globalShiny,
  catalogSearch,
  sortMetric,
}: Props) {
  const { language, t } = useLanguage()
  const [localShinyOverride, setLocalShinyOverride] = useState<boolean | null>(null)
  const [trackedGlobalShiny, setTrackedGlobalShiny] = useState(globalShiny)
  if (trackedGlobalShiny !== globalShiny) {
    setTrackedGlobalShiny(globalShiny)
    setLocalShinyOverride(null)
  }

  const shiny = localShinyOverride ?? globalShiny
  const displayName = prettyName(entry.speciesName)
  const differenceDescription = getGenderDifferenceDescription(entry.speciesName, language)
  const resolved = resolveGenderComparisonSprites(sprites, shiny, entry.id)
  const isPixelSprite = resolved.source === 'game-sprite' || resolved.source === 'game-back-sprite'
  const regionLabel = t(`pokedex.region.${entry.region}`)
  const genLabel = t('genderDifferences.genShort', { roman: generationRoman(entry.generation) })
  const detailPath = `/pokemon/${encodeURIComponent(entry.pokemonName)}`
  const detailState = { fromCatalog: 'gender-differences', search: catalogSearch ?? '' }

  const maleAlt = t(shiny ? 'genderDifferences.altMaleShiny' : 'genderDifferences.altMaleNormal', {
    name: displayName,
  })
  const femaleAlt = t(shiny ? 'genderDifferences.altFemaleShiny' : 'genderDifferences.altFemaleNormal', {
    name: displayName,
  })

  return (
    <article className={`gender-diff-card${shiny ? ' is-shiny' : ''}`} data-type={entry.types[0]}>
      <header className="gender-diff-card-header">
        <div className="gender-diff-card-meta">
          <span className="gender-diff-number">#{String(entry.id).padStart(4, '0')}</span>
          <span className="gender-diff-gen-pill">
            {genLabel} · {regionLabel}
          </span>
        </div>
        <button
          type="button"
          className={`gender-diff-shiny-btn${shiny ? ' is-active' : ''}`}
          aria-pressed={shiny}
          aria-label={t('genderDifferences.cardShinyToggle', { name: displayName })}
          title={t('genderDifferences.cardShinyToggle', { name: displayName })}
          disabled={Boolean(sprites) && !resolved.hasShinyVariant}
          onClick={() => setLocalShinyOverride(!shiny)}
        >
          <Sparkles size={14} aria-hidden="true" />
        </button>
      </header>

      <div
        className="gender-diff-stage"
        role="group"
        aria-label={`${displayName} — ${t('genderDifferences.detailSubtitle')}`}
      >
        {!sprites && spritesError ? (
          <div className="gender-diff-stage-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <p>{t('genderDifferences.spritesError')}</p>
            <button type="button" className="button secondary compact-action" onClick={onRetrySprites}>
              {t('common.retry')}
            </button>
          </div>
        ) : !sprites && spritesLoading ? (
          <div className="gender-diff-stage-grid" aria-busy="true">
            <div className="gender-diff-slot is-male">
              <span className="gender-diff-slot-label">
                <span aria-hidden="true">♂</span> {t('genderDifferences.male')}
              </span>
              <span className="gender-diff-sprite-skeleton skeleton" />
            </div>
            <div className="gender-diff-slot is-female">
              <span className="gender-diff-slot-label">
                <span aria-hidden="true">♀</span> {t('genderDifferences.female')}
              </span>
              <span className="gender-diff-sprite-skeleton skeleton" />
            </div>
          </div>
        ) : (
          <div className="gender-diff-stage-grid">
            <div className="gender-diff-slot is-male">
              <span className="gender-diff-slot-label">
                <span aria-hidden="true">♂</span> {t('genderDifferences.male')}
              </span>
              <div className="gender-diff-sprite-box">
                {resolved.maleUrl ? (
                  <img
                    src={resolved.maleUrl}
                    alt={maleAlt}
                    width="112"
                    height="112"
                    loading="lazy"
                    decoding="async"
                    className={isPixelSprite ? 'is-pixel-sprite' : undefined}
                  />
                ) : (
                  <span className="gender-diff-missing-slot" role="note">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{t('genderDifferences.maleUnavailable')}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="gender-diff-slot is-female">
              <span className="gender-diff-slot-label">
                <span aria-hidden="true">♀</span> {t('genderDifferences.female')}
              </span>
              <div className="gender-diff-sprite-box">
                {resolved.femaleUrl ? (
                  <img
                    src={resolved.femaleUrl}
                    alt={femaleAlt}
                    width="112"
                    height="112"
                    loading="lazy"
                    decoding="async"
                    className={isPixelSprite ? 'is-pixel-sprite' : undefined}
                  />
                ) : (
                  <span className="gender-diff-missing-slot" role="note">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{t('genderDifferences.femaleUnavailableTitle')}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {differenceDescription && <p className="gender-diff-description">{differenceDescription}</p>}

      {sprites && resolved.isGameSpriteFallback && (
        <p className="gender-diff-notice is-fallback" role="note">
          <Info size={14} aria-hidden="true" />
          <span>
            <strong>
              {t(
                resolved.isBackView ? 'genderDifferences.backSpriteBadge' : 'genderDifferences.gameSpriteFallbackBadge',
              )}
              :
            </strong>{' '}
            {t(resolved.isBackView ? 'genderDifferences.backSpriteNote' : 'genderDifferences.gameSpriteFallbackNote')}
          </span>
        </p>
      )}

      {sprites && resolved.femaleUnavailable && (
        <p className="gender-diff-notice is-warning" role="note">
          <AlertCircle size={14} aria-hidden="true" />
          <span>
            {t(shiny ? 'genderDifferences.femaleShinyUnavailableNote' : 'genderDifferences.femaleUnavailableNote')}
          </span>
        </p>
      )}

      <div className="gender-diff-card-footer">
        <div className="gender-diff-card-identity">
          <Link to={detailPath} state={detailState} className="gender-diff-card-link">
            <h3>{displayName}</h3>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <div className="gender-diff-types">
            {entry.types.map((type) => (
              <TypeBadge key={type} type={type} />
            ))}
          </div>
          {sortMetric && (
            <dl className="specimen-metric gender-diff-metric">
              <div>
                <dt>{sortMetric.label}</dt>
                <dd>{sortMetric.value}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>
    </article>
  )
})
