import { Award, Sparkles, Tag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { prettyName } from '../lib/api'
import {
  getMoveKnownPriority,
  getMoveMechanicGroups,
  resolveSignatureMoveInfo,
  type MoveMechanicGroupId,
} from '../lib/move-mechanics'
import { defaultPokemonNameForSpecies } from '../lib/pokemon-species'
import { moveMechanicLabelKey } from './MoveMechanicFilters'

export function MoveMechanicDetails({
  moveName,
  priority,
  learnedByPokemon,
}: {
  moveName: string
  priority?: number | null
  learnedByPokemon?: unknown
}) {
  const { t } = useLanguage()
  const groups = getMoveMechanicGroups(moveName, { priority, learnedByPokemon })
  const signatureInfo = resolveSignatureMoveInfo(moveName, learnedByPokemon)

  if (groups.length === 0) return null

  const effectivePriority = typeof priority === 'number' ? priority : getMoveKnownPriority(moveName)

  const formatBadgeLabel = (groupId: MoveMechanicGroupId) => {
    const base = t(moveMechanicLabelKey(groupId))
    if (groupId === 'priority-positive' && effectivePriority > 0) {
      return `${base} (+${effectivePriority})`
    }
    if (groupId === 'priority-negative' && effectivePriority < 0) {
      return `${base} (${effectivePriority})`
    }
    return base
  }

  return (
    <section className="move-mechanics-detail" aria-labelledby="move-mechanics-detail-title">
      <div className="move-supplemental-heading">
        <span className="detail-field-icon" aria-hidden="true">
          <Sparkles size={16} />
        </span>
        <div>
          <h2 id="move-mechanics-detail-title">{t('moveMechanics.detailTitle')}</h2>
          <p>{t('moveMechanics.detailDescription')}</p>
        </div>
      </div>

      <ul className="move-mechanics-badge-list" aria-label={t('moveMechanics.detailFlagsLabel')}>
        {groups.map((groupId) => (
          <li key={groupId}>
            <Link
              className={`move-mechanic-badge${groupId === 'signature' ? ' is-signature' : ''}`}
              to={`/explore/move?mechanic=${encodeURIComponent(groupId)}`}
            >
              {groupId === 'signature' ? <Award size={14} aria-hidden="true" /> : <Tag size={13} aria-hidden="true" />}
              {formatBadgeLabel(groupId)}
            </Link>
          </li>
        ))}
      </ul>

      {signatureInfo && (
        <div className="move-signature-callout">
          <div className="move-signature-callout-header">
            <Award size={16} aria-hidden="true" />
            <strong>{t('moveMechanics.signatureTitle')}</strong>
            <span className="move-signature-scope-badge">
              {t(
                signatureInfo.scope === 'species'
                  ? 'moveMechanics.signatureScope.species'
                  : 'moveMechanics.signatureScope.evolutionLine',
              )}
            </span>
          </div>
          <div className="move-signature-holders">
            <span className="move-signature-holders-label">{t('moveMechanics.signatureHolders')}</span>
            <ul className="move-signature-species-list">
              {signatureInfo.species.map((speciesSlug) => (
                <li key={speciesSlug}>
                  <Link
                    className="move-signature-species-link"
                    to={`/pokemon/${encodeURIComponent(defaultPokemonNameForSpecies(speciesSlug))}`}
                  >
                    {prettyName(speciesSlug)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
