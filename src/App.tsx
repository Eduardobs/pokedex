import { lazy, type ComponentType } from 'react'
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ErrorState } from './components/ErrorState'
import { FavoritesProvider } from './contexts/FavoritesContext'
import { LanguageProvider } from './contexts/LanguageContext'
import { HomePage } from './pages/HomePage'
import { FEATURE_FLAGS } from './config/feature-flags'

function lazyPage<T extends Record<string, ComponentType>>(load: () => Promise<T>, name: keyof T) {
  return lazy(async () => ({ default: (await load())[name] }))
}

const TeamsPage = lazyPage(() => import('./pages/TeamsPage'), 'TeamsPage')
const BattlePage = lazy(() => import('./pages/BattlePage'))
const PokedexPage = lazyPage(() => import('./pages/PokedexPage'), 'PokedexPage')
const AdvancedSearchPage = lazyPage(() => import('./pages/AdvancedSearchPage'), 'AdvancedSearchPage')
const PokemonDetailPage = lazyPage(() => import('./pages/PokemonDetailPage'), 'PokemonDetailPage')
const FormsPage = lazyPage(() => import('./pages/FormsPage'), 'FormsPage')
const GenderDifferencesPage = lazyPage(() => import('./pages/GenderDifferencesPage'), 'GenderDifferencesPage')
const ExplorePage = lazyPage(() => import('./pages/ExplorePage'), 'ExplorePage')
const ResourceListPage = lazyPage(() => import('./pages/ResourceListPage'), 'ResourceListPage')
const ResourceDetailPage = lazyPage(() => import('./pages/ResourceDetailPage'), 'ResourceDetailPage')
const FavoritesPage = lazyPage(() => import('./pages/FavoritesPage'), 'FavoritesPage')
const TypesTablePage = lazyPage(() => import('./pages/TypesTablePage'), 'TypesTablePage')
const VersionExclusivesPage = lazyPage(() => import('./pages/VersionExclusivesPage'), 'VersionExclusivesPage')
const MoveComparisonPage = lazyPage(() => import('./pages/MoveComparisonPage'), 'MoveComparisonPage')
const PokemonComparisonPage = lazyPage(() => import('./pages/PokemonComparisonPage'), 'PokemonComparisonPage')
const CatchCalculatorPage = lazyPage(() => import('./pages/CatchCalculatorPage'), 'CatchCalculatorPage')
const MapsPage = lazyPage(() => import('./pages/MapsPage'), 'MapsPage')
const KantoMapPage = lazyPage(() => import('./pages/KantoMapPage'), 'KantoMapPage')
const PaldeaMapPage = lazyPage(() => import('./pages/PaldeaMapPage'), 'PaldeaMapPage')
const KitakamiMapPage = lazyPage(() => import('./pages/KitakamiMapPage'), 'KitakamiMapPage')
const TerrariumMapPage = lazyPage(() => import('./pages/TerrariumMapPage'), 'TerrariumMapPage')
const HisuiMapPage = lazyPage(() => import('./pages/HisuiMapPage'), 'HisuiMapPage')
const LumioseMapPage = lazyPage(() => import('./pages/LumioseMapPage'), 'LumioseMapPage')

export default function App() {
  const Router = import.meta.env.VITE_ROUTER_MODE === 'history' ? BrowserRouter : HashRouter
  return (
    <Router basename={import.meta.env.VITE_ROUTER_MODE === 'history' ? import.meta.env.BASE_URL : undefined}>
      <LanguageProvider>
        <FavoritesProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="pokemon" element={<PokedexPage />} />
              <Route path="advanced-search" element={<AdvancedSearchPage />} />
              <Route path="pokemon/:name" element={<PokemonDetailPage />} />
              <Route path="forms" element={<FormsPage />} />
              <Route path="gender-differences" element={<GenderDifferencesPage />} />
              <Route path="explore" element={<ExplorePage />} />
              <Route path="explore/:resource" element={<ResourceListPage />} />
              <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
              <Route path="teams" element={<TeamsPage />} />
              {FEATURE_FLAGS.battle && <Route path="battle" element={<BattlePage />} />}
              <Route path="favorites" element={<FavoritesPage />} />
              <Route path="compare-moves" element={<MoveComparisonPage />} />
              <Route path="compare-pokemon" element={<PokemonComparisonPage />} />
              <Route path="catch-calculator" element={<CatchCalculatorPage />} />
              <Route path="types-table" element={<TypesTablePage />} />
              <Route path="version-exclusives" element={<VersionExclusivesPage />} />
              {FEATURE_FLAGS.mapGenieIntegration && (
                <>
                  <Route path="maps" element={<MapsPage />} />
                  <Route path="maps/kanto" element={<KantoMapPage />} />
                  <Route path="maps/paldea" element={<PaldeaMapPage />} />
                  <Route path="maps/kitakami" element={<KitakamiMapPage />} />
                  <Route path="maps/terrarium" element={<TerrariumMapPage />} />
                  <Route path="maps/hisui-region" element={<HisuiMapPage />} />
                  <Route path="maps/lumiose-city" element={<LumioseMapPage />} />
                </>
              )}
              <Route
                path="*"
                element={<ErrorState titleKey="error.notFoundTitle" messageKey="error.notFoundDesc" home />}
              />
            </Route>
          </Routes>
        </FavoritesProvider>
      </LanguageProvider>
    </Router>
  )
}
