import { AlertCircle, ArrowUpRight, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { getGenderDifferenceDescription } from '../../data/gender-difference-descriptions'
import { prettyName } from '../../lib/api'
import { resolveGenderComparisonSprites } from '../../lib/gender-differences'
import type { Pokemon, Species } from '../../types'
import { ShinyToggle } from '../ShinyToggle'

type Props = {
  pokemon: Pokemon
  species: Species
  shiny: boolean
  onShinyChange: (shiny: boolean) => void
}

export function GenderComparisonCard({ pokemon, species, shiny, onShinyChange }: Props) {
  const { language, t } = useLanguage()

  if (!species.has_gender_differences) return null

  const displayName = prettyName(pokemon.name)
  const differenceDescription = getGenderDifferenceDescription(species.name, language)
  const resolved = resolveGenderComparisonSprites(pokemon.sprites, shiny, species.id)
  const isPixelSprite = resolved.source === 'game-sprite' || resolved.source === 'game-back-sprite'
  const maleAlt = t(shiny ? 'genderDifferences.altMaleShiny' : 'genderDifferences.altMaleNormal', {
    name: displayName,
  })
  const femaleAlt = t(shiny ? 'genderDifferences.altFemaleShiny' : 'genderDifferences.altFemaleNormal', {
    name: displayName,
  })

  return (
    <article className="info-card gender-comparison-card" aria-labelledby="gender-comparison-heading">
      <header className="gender-comparison-header">
        <div>
          <h2 id="gender-comparison-heading">{t('genderDifferences.detailTitle')}</h2>
          <p className="gender-comparison-subtitle">{t('genderDifferences.detailSubtitle')}</p>
        </div>
        <ShinyToggle
          pressed={shiny}
          label={t('detail.shiny')}
          accessibleLabel={t(shiny ? 'pokedex.showNormal' : 'pokedex.showShiny')}
          disabled={!resolved.hasShinyVariant}
          title={!resolved.hasShinyVariant ? t('detail.shinyUnavailable') : undefined}
          onChange={onShinyChange}
        />
      </header>

      <div className="gender-diff-stage">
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
                  width="132"
                  height="132"
                  decoding="async"
                  className={isPixelSprite ? 'is-pixel-sprite' : undefined}
                />
              ) : (
                <span className="gender-diff-missing-slot" role="note">
                  <AlertCircle size={18} aria-hidden="true" />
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
                  width="132"
                  height="132"
                  decoding="async"
                  className={isPixelSprite ? 'is-pixel-sprite' : undefined}
                />
              ) : (
                <span className="gender-diff-missing-slot" role="note">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{t('genderDifferences.femaleUnavailableTitle')}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {differenceDescription && <p className="gender-diff-description">{differenceDescription}</p>}

      {resolved.isGameSpriteFallback && (
        <p className="gender-diff-notice is-fallback" role="note">
          <Info size={15} aria-hidden="true" />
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

      {resolved.femaleUnavailable && (
        <p className="gender-diff-notice is-warning" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>
            {t(shiny ? 'genderDifferences.femaleShinyUnavailableNote' : 'genderDifferences.femaleUnavailableNote')}
          </span>
        </p>
      )}

      <div className="gender-comparison-footer">
        <Link to="/gender-differences" className="gender-comparison-gallery-link">
          {t('genderDifferences.openGallery')}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}
