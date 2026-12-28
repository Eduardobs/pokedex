import { ArrowLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { parseVersionPairId } from '../../data/version-exclusives'

type DetailLocationState = {
  fromCatalog?: unknown
  pair?: unknown
}

export function PokemonDetailBackLink() {
  const { t } = useLanguage()
  const { state } = useLocation()
  const locationState = typeof state === 'object' && state !== null ? (state as DetailLocationState) : null
  const fromForms = locationState?.fromCatalog === 'forms'
  const fromVersionExclusives = locationState?.fromCatalog === 'version-exclusives'

  if (fromVersionExclusives) {
    const pair = typeof locationState?.pair === 'string' ? parseVersionPairId(locationState.pair) : null
    return (
      <Link to={pair ? `/version-exclusives?pair=${pair}` : '/version-exclusives'} className="back-link">
        <ArrowLeft aria-hidden="true" /> {t('nav.versionExclusives')}
      </Link>
    )
  }

  return (
    <Link to={fromForms ? '/forms' : '/pokemon'} className="back-link">
      <ArrowLeft aria-hidden="true" /> {t(fromForms ? 'nav.forms' : 'nav.pokedex')}
    </Link>
  )
}
