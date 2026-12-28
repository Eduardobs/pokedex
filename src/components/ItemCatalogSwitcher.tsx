import { Apple, CircleDot, Disc3, LayoutGrid, Sparkles } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'
import type { ItemCatalogView } from '../lib/item-catalogs'

const VIEW_OPTIONS: readonly {
  id: ItemCatalogView | ''
  labelKey:
    | 'itemCatalog.tabs.all'
    | 'itemCatalog.tabs.pokeballs'
    | 'itemCatalog.tabs.berries'
    | 'itemCatalog.tabs.machines'
    | 'itemCatalog.tabs.evolution'
  icon: typeof LayoutGrid
}[] = [
  { id: '', labelKey: 'itemCatalog.tabs.all', icon: LayoutGrid },
  { id: 'pokeballs', labelKey: 'itemCatalog.tabs.pokeballs', icon: CircleDot },
  { id: 'berries', labelKey: 'itemCatalog.tabs.berries', icon: Apple },
  { id: 'machines', labelKey: 'itemCatalog.tabs.machines', icon: Disc3 },
  { id: 'evolution', labelKey: 'itemCatalog.tabs.evolution', icon: Sparkles },
] as const

export function ItemCatalogSwitcher({
  activeView,
  onSelect,
}: {
  activeView: ItemCatalogView | ''
  onSelect: (view: ItemCatalogView | '') => void
}) {
  const { t } = useLanguage()

  return (
    <nav className="item-catalog-switcher" aria-label={t('itemCatalog.switcherLabel')}>
      <div className="item-catalog-tabs" role="group" aria-label={t('itemCatalog.switcherLabel')}>
        {VIEW_OPTIONS.map(({ id, labelKey, icon: Icon }) => {
          const active = activeView === id
          return (
            <button
              key={id || 'all'}
              type="button"
              className="item-catalog-tab"
              aria-pressed={active}
              onClick={() => onSelect(id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{t(labelKey)}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
