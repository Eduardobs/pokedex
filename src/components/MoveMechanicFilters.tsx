import { BookOpen, Package, Sparkles, X, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { prettyName } from '../lib/api'
import { getMoveMechanicGroupMeta, MOVE_MECHANIC_GROUPS, type MoveMechanicGroupId } from '../lib/move-mechanics'

const MECHANIC_LABEL_KEY = {
  sound: 'moveMechanics.group.sound.label',
  punch: 'moveMechanics.group.punch.label',
  bite: 'moveMechanics.group.bite.label',
  slicing: 'moveMechanics.group.slicing.label',
  pulse: 'moveMechanics.group.pulse.label',
  bullet: 'moveMechanics.group.bullet.label',
  contact: 'moveMechanics.group.contact.label',
  recoil: 'moveMechanics.group.recoil.label',
  drain: 'moveMechanics.group.drain.label',
  'multi-hit': 'moveMechanics.group.multiHit.label',
  'priority-positive': 'moveMechanics.group.priorityPositive.label',
  'priority-negative': 'moveMechanics.group.priorityNegative.label',
  ohko: 'moveMechanics.group.ohko.label',
  'weather-terrain': 'moveMechanics.group.weatherTerrain.label',
  signature: 'moveMechanics.group.signature.label',
} as const satisfies Record<MoveMechanicGroupId, string>

const MECHANIC_RULE_KEY = {
  sound: 'moveMechanics.group.sound.rule',
  punch: 'moveMechanics.group.punch.rule',
  bite: 'moveMechanics.group.bite.rule',
  slicing: 'moveMechanics.group.slicing.rule',
  pulse: 'moveMechanics.group.pulse.rule',
  bullet: 'moveMechanics.group.bullet.rule',
  contact: 'moveMechanics.group.contact.rule',
  recoil: 'moveMechanics.group.recoil.rule',
  drain: 'moveMechanics.group.drain.rule',
  'multi-hit': 'moveMechanics.group.multiHit.rule',
  'priority-positive': 'moveMechanics.group.priorityPositive.rule',
  'priority-negative': 'moveMechanics.group.priorityNegative.rule',
  ohko: 'moveMechanics.group.ohko.rule',
  'weather-terrain': 'moveMechanics.group.weatherTerrain.rule',
  signature: 'moveMechanics.group.signature.rule',
} as const satisfies Record<MoveMechanicGroupId, string>

export function moveMechanicLabelKey(groupId: MoveMechanicGroupId) {
  return MECHANIC_LABEL_KEY[groupId]
}

export function MoveMechanicFilters({
  activeGroup,
  onSelect,
}: {
  activeGroup: MoveMechanicGroupId | ''
  onSelect: (group: MoveMechanicGroupId | '') => void
}) {
  const { t } = useLanguage()
  const activeMeta = activeGroup ? getMoveMechanicGroupMeta(activeGroup) : null
  const abilities = activeMeta?.interactions.filter((item) => item.kind === 'ability') ?? []
  const items = activeMeta?.interactions.filter((item) => item.kind === 'item') ?? []

  return (
    <section className="move-mechanics-panel" aria-label={t('moveMechanics.filterRegion')}>
      <div className="move-mechanics-toolbar">
        <span className="move-mechanics-heading">
          <Sparkles size={15} aria-hidden="true" />
          {t('moveMechanics.filterTitle')}
        </span>
        <div className="move-mechanics-chips" role="group" aria-label={t('moveMechanics.filterRegion')}>
          <button type="button" className="move-mechanic-chip" aria-pressed={!activeGroup} onClick={() => onSelect('')}>
            {t('moveMechanics.allMoves')}
          </button>
          {MOVE_MECHANIC_GROUPS.map((group) => {
            const pressed = activeGroup === group.id
            return (
              <button
                type="button"
                key={group.id}
                className="move-mechanic-chip"
                aria-pressed={pressed}
                onClick={() => onSelect(pressed ? '' : group.id)}
              >
                {t(MECHANIC_LABEL_KEY[group.id])}
              </button>
            )
          })}
        </div>
      </div>

      {activeGroup && activeMeta && (
        <article className="move-mechanic-summary" aria-labelledby="move-mechanic-summary-title">
          <div className="move-mechanic-summary-header">
            <div className="move-mechanic-summary-title-row">
              <span className="detail-field-icon" aria-hidden="true">
                <BookOpen size={15} />
              </span>
              <div>
                <h2 id="move-mechanic-summary-title">{t(MECHANIC_LABEL_KEY[activeGroup])}</h2>
                <p>{t(MECHANIC_RULE_KEY[activeGroup])}</p>
              </div>
            </div>
            <button
              type="button"
              className="move-mechanic-clear"
              onClick={() => onSelect('')}
              aria-label={t('moveMechanics.clearFilter')}
            >
              <X size={14} aria-hidden="true" />
              {t('moveMechanics.clearFilter')}
            </button>
          </div>

          {activeGroup === 'signature' && (
            <p className="move-mechanic-signature-note">{t('moveMechanics.signatureScopeNote')}</p>
          )}

          {(abilities.length > 0 || items.length > 0) && (
            <div className="move-mechanic-interactions">
              {abilities.length > 0 && (
                <div className="move-mechanic-interaction-group">
                  <span className="move-mechanic-interaction-label">{t('moveMechanics.interactingAbilities')}</span>
                  <ul className="move-mechanic-interaction-list">
                    {abilities.map((ability) => (
                      <li key={ability.slug}>
                        <Link
                          className="move-mechanic-interaction-link ability"
                          to={`/explore/ability/${encodeURIComponent(ability.slug)}`}
                        >
                          <Zap size={13} aria-hidden="true" />
                          {prettyName(ability.slug)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {items.length > 0 && (
                <div className="move-mechanic-interaction-group">
                  <span className="move-mechanic-interaction-label">{t('moveMechanics.interactingItems')}</span>
                  <ul className="move-mechanic-interaction-list">
                    {items.map((item) => (
                      <li key={item.slug}>
                        <Link
                          className="move-mechanic-interaction-link item"
                          to={`/explore/item/${encodeURIComponent(item.slug)}`}
                        >
                          <Package size={13} aria-hidden="true" />
                          {prettyName(item.slug)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </article>
      )}
    </section>
  )
}
