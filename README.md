# Atlas Pokémon

Atlas Pokémon is a responsive Pokémon encyclopedia built with React, TypeScript, and Vite. It combines the public [PokéAPI](https://pokeapi.co/) with a focused interface for browsing the National Pokédex, comparing type matchups, inspecting special forms, and exploring the API's wider data model.

The application is a client-side static site: it has no application server or database, and can be hosted on GitHub Pages or any static-file host.

## Highlights

- **National Pokédex** with name/number search, filtering by up to two simultaneous types, infinite scrolling, rarity indicators, and sorting by name, number, or base stats.
- **Detailed Pokémon pages** with species information, training and breeding data, complete evolution requirements, abilities, forms, shiny sprites, cries, held items, game indices, present and past base stats, defensive type matchups, compatibles moves, and version-filtered encounter methods, levels, chances, and conditions.
- **Special forms catalog** for regional variants, Mega Evolutions, and Gigantamax forms.
- **Pokémon type chart** with an interactive damage calculator and generation-specific matchups loaded from PokéAPI. The selected generation is shareable in the URL.
- **Move comparison** with searchable move suggestions, aligned attribute comparisons, explicit difference labels, and expandable effects and historical values. Open it from Explore or an individual move.
- **Expanded Pokémon data** with game-specific learnsets, regional Pokédex numbers, versioned descriptions, form explanations, historical and female sprites, and opt-in animations.
- **Evolution and transformation guides** with separate regional-form and gender-dependent evolution branches, linked form requirements, readable special evolution expressions, and on-demand variable explanations.
- **Item and training tools** with versioned item descriptions, purchase/sale prices by game and currency, and an experience planner with a growth chart and accessible level table.
- **Interactive game maps** for FireRed/LeafGreen's Kanto, Scarlet/Violet's Paldea, Kitakami, and Terarium, and Legends: Arceus's Hisui, with cataloged pins, clustering, category filters, search, panning, and progressive-resolution zoom.
- **Favorites** saved locally in the browser, including search and sorting. Up to 200 favorites can be stored per device.
- **Local Random Battle** with a generated Gen 9 opponent, turn order, damage, PP, switching, status conditions, stat stages, Terastallization, forced replacements, and win/loss states.
- **Explore collection controls** filter and sort every displayed data column from the list header, across the entire collection before pagination. Filters combine with the existing search and persist in the URL.
- **API explorer** covering PokéAPI v2 collections such as moves, abilities, items, berries, regions, locations, generations, versions, evolution chains, evolution variables, currencies, encounters, contests, and languages.
- **Internationalization** for Portuguese (Brazil), English, and Spanish. The selected language is remembered locally.
- **Shared pagination** with numbered pages, first/last shortcuts, and responsive keyboard-accessible controls across Explore collections and related-data lists.
- **Collection-wide search** by original resource name or number, with paginated results and details loaded only for the visible page.
- **Compact navigation and maps** with mobile filter overlays, removable catalog filters, and arrow-key navigation inside the type matrix.
- **Light and dark themes**, responsive layouts, keyboard-friendly controls, loading and error states, and reduced-motion support.
- **Code splitting** for secondary pages, so route-specific code is loaded on demand.

## Application routes

| Route | Purpose |
| --- | --- |
| `#/` | Home page and featured Pokémon |
| `#/pokemon` | Searchable and sortable National Pokédex |
| `#/pokemon/:name` | Pokémon detail page |
| `#/forms` | Regional, Mega, and Gigantamax forms |
| `#/compare-moves?left=thunderbolt&right=ember` | Move comparison with shareable selections |
| `#/types-table` | Type effectiveness table and calculator |
| `#/maps` | Available interactive game maps |
| `#/maps/kanto` | Interactive FireRed/LeafGreen map of Kanto |
| `#/maps/paldea` | Interactive Scarlet/Violet map of Paldea |
| `#/maps/kitakami` | Interactive Scarlet/Violet map of Kitakami |
| `#/maps/terrarium` | Interactive Scarlet/Violet map of the Terarium |
| `#/maps/hisui-region` | Interactive Pokémon Legends: Arceus map of Hisui |
| `#/maps/lumiose-city` | Interactive Pokémon Legends: Z-A map of Lumiose City |
| `#/favorites` | Locally stored favorites |
| `#/teams` | Local team builder, including Gen 9 Random Battle-inspired teams, with estimated EV and Nature spreads |
| `#/battle` | Local singles Random Battle using a complete saved team against a generated opponent |
| `#/explore` | Categories from the PokéAPI encyclopedia |
| `#/explore/:resource` | Paginated records for an API collection |
| `#/explore/:resource/:name` | Details for an individual API record |

Historical records, prices, translations, and media vary by resource; missing data is displayed explicitly. Animated sprites load only after the user enables them. Experience planning is available at `#/explore/growth-rate/:name`, with links from Pokémon data tabs. The `meta` endpoint is not used.

The app uses `HashRouter`, which makes the same build work at both a domain root and a GitHub Pages project path without server-side rewrite rules.

## SEO and indexing

Page titles, descriptions, Open Graph, and Twitter metadata follow the current route and language. Pokémon and Explore details identify the selected record. The initial HTML includes Portuguese home metadata for crawlers that do not execute JavaScript; detail previews require JavaScript rendering.

Set `VITE_SITE_URL` to the public production URL, including its project directory and a trailing slash (for example, `https://your-domain.example/pokedex/`). This enables absolute canonical URLs, `og:url`, and build-generated `dist/sitemap.xml`. The build always generates `dist/robots.txt`; it references the sitemap when a public URL is configured. Configure this variable in the deployment build environment as well. The GitHub Pages workflow reads it from the repository Actions variable `VITE_SITE_URL`. See `.env.example`.

Hash routing remains the default for GitHub Pages compatibility. Search engines do not index hash routes as separate pages, so this mode uses the site root as its canonical URL and includes only that URL in the sitemap.

For individual route indexing on a host with SPA fallback support, set `VITE_ROUTER_MODE=history` along with `VITE_SITE_URL`. Configure the server to serve `index.html` for application routes, while serving existing assets normally. The Vite base path follows the public URL's directory. This mode generates clean links and a sitemap of public top-level routes and enabled maps; detail URLs are discovered through page links. Local favorites, teams, and battles are excluded from the sitemap. GitHub Pages does not provide this fallback by default; keep hash mode there. Existing hash bookmarks are intended for hash mode.

Content is still rendered on the client. Server rendering or prerendering would be needed for full content and individual social previews in crawlers that do not execute JavaScript. After deployment, submit the generated sitemap to the search engine's webmaster tools.

## Requirements

- Node.js **22.22.2 or newer**
- npm (the repository includes a lockfile, so use `npm ci` for reproducible installs in CI)
- Network access to the PokéAPI REST API and, for some classifications, its GraphQL endpoint

## Getting started

Clone the repository, install the exact dependency versions, and start the Vite development server:

```bash
git clone <repository-url>
cd pokedex
npm ci
npm run dev
```

Vite will print the local URL in the terminal. The development server supports hot module replacement.

To serve a production build locally:

```bash
npm run build
npm run preview
```

## Feature flags

Features below are enabled by default and can be disabled at build time with Vite environment variables:

| Variable | Feature | Default |
| --- | --- | --- |
| `VITE_FEATURE_MAPGENIE_INTEGRATION` | MapGenie-backed navigation and game map routes | `true` |
| `VITE_FEATURE_POKEMON_3D` | Pokémon detail 3D tab and model loading | `true` |
| `VITE_FEATURE_BATTLE` | Local Random Battle route and navigation | `true` |

Set a variable to `false` in the build environment to disable its feature. For example:

```bash
VITE_FEATURE_MAPGENIE_INTEGRATION=false npm run build
```

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check the project and create `dist/` |
| `npm run preview` | Serve the generated production build locally |
| `npm run lint` | Run ESLint across the project |
| `npm test` | Run the Vitest unit and integration suite once |
| `npm run test:coverage` | Run Vitest and report coverage for the complete source tree |
| `npm run test:e2e` | Run the browser end-to-end suite with Playwright |
| `npm run release:patch` | Increment the patch version and create a Git commit and tag |
| `npm run release:minor` | Increment the minor version and create a Git commit and tag |
| `npm run release:major` | Increment the major version and create a Git commit and tag |
| `npm run check` | Run linting, coverage thresholds, browser tests, and the production build |

Install Chromium once before running the end-to-end tests locally:

```bash
npx playwright install chromium
```

Before opening a pull request, run:

```bash
npm run check
```

## Versioning

The project follows [Semantic Versioning](https://semver.org/) and starts at `0.0.1` while it is in alpha. The version in `package.json` is the source of truth and is kept in sync with `package-lock.json` by npm.

During the `0.x` phase:

- Use `npm run release:patch` for fixes and small compatible improvements.
- Use `npm run release:minor` for larger changes or changes that may break existing behavior.
- Reserve `npm run release:major` for the first stable release (`1.0.0`) and later breaking changes.

Each release command updates the package files, creates a version commit, and adds a Git tag such as `v0.0.2`. Run it only from a clean working tree after `npm run check` succeeds, then push the commit and tag with `git push --follow-tags`.

## Project structure

```text
src/
├── components/       Reusable UI and feature folders for battles, maps, and Pokémon details
├── config/           API, network, storage, and catalog configuration
├── contexts/         Shared language and favorites state
├── data/             API resource catalogs, summary helpers, and local map catalogs
├── hooks/            Async data, infinite scrolling, visibility, and favorites hooks
├── i18n/             Translation dictionaries and framework-independent locale types
├── lib/              API access, caching, persistence, sorting, and domain logic
├── pages/            Route-level screens
├── styles/           Ordered feature styles for catalogs, details, resources, themes, and maps
├── styles.css        Stylesheet entry point that preserves the cascade order
└── test/             Shared test setup
```

The main data flow is intentionally layered:

- `src/lib/api-client.ts` owns validated HTTP access, request cancellation, caching, timeouts, and request deduplication.
- `src/lib/api.ts` provides the Pokémon-specific API facade and maps remote data into UI-friendly structures.
- `src/lib/team-storage.ts` owns the versioned local team collection contract, including validation and graceful storage failures.
- Hooks and contexts coordinate asynchronous data and shared interface state.
- Pages compose screens, while components focus on presentation and user interaction.
- `PageHeader` and the feedback-state components own the common page heading, empty, and retry presentations.
- `PokemonCatalogFilters`, `usePokemonCatalogControls`, and `usePokemonCatalogDetails` centralize URL-backed controls and on-demand metadata used by the Pokédex and form directory; pure filtering and suggestion rules live in `src/lib/pokemon-directory.ts`.
- Each region under `src/data/maps/` keeps its category definitions in `categories.ts`, its marker catalog in `markers.json`, and its tile configuration in `map.ts`. The directory derives counts from the categories. Opening a regional route loads and validates its markers.
- `src/components/game-map/` owns shared map navigation, icons, and viewport geometry.
- `src/pages/BattlePage.tsx` owns team selection and starts a match. Starting loads `src/lib/prepare-battle.ts` for roster preparation and `src/components/battle/BattleArena.tsx` for turn presentation. The battle folder also contains the field, action buttons, tooltips, and event log.
- The battle engine resolves actions in `src/lib/battle.ts`. Opponent decisions live in `src/lib/battle-ai.ts`. Roster loading and Metronome share the move parser in `src/lib/battle-move-parser.ts`.
- `src/data/maps/game-map.ts` creates and validates the shared category, marker, total-count, and map-definition contract for every regional map.
- `src/components/pokemon-detail/` groups the detail screen's focused cards, forms, statistics, encounters, evolution, and move browsing UI.

## Data, caching, and persistence

Atlas Pokémon reads data from the following default endpoints:

- REST: `https://pokeapi.co/api/v2`
- GraphQL: `https://graphql.pokeapi.co/v1beta2`
- Game map tiles: `https://tiles.mapgenie.io/games`

Set `VITE_POKEAPI_REST_URL` and `VITE_POKEAPI_GRAPHQL_URL` in `.env.local` to use compatible HTTPS APIs. Restart the dev server or rebuild after changing them. REST paths and response shapes, and the GraphQL schema, must remain compatible with PokéAPI. Default endpoints are defined once in `src/config/api-defaults.json`. The Python fixture refresh scripts share these defaults and accept an exported `VITE_POKEAPI_REST_URL` environment variable (they do not load `.env.local`). The build automatically updates CSP connection origins and the REST preconnect from this configuration. REST URLs returned by the alternative API must use its configured origin and base path.

REST responses use an in-memory LRU-style cache with a maximum of 250 entries, a 16 MiB aggregate serialized-data budget, and a five-minute TTL. Expired entries are removed when inserting new responses. Up to eight REST transports run concurrently, with a bounded waiting queue. Concurrent requests for the same URL share one underlying request, while each consumer retains independent cancellation. Requests time out after 15 seconds.
REST payloads are limited to 2 MiB (fixed GraphQL catalogs retain an 8 MiB limit) and checked for a JSON content type and bounded nesting, collection sizes, object keys, and strings before being cached or rendered.

The browser's `localStorage` stores favorites, language, and theme preferences. Stored values use allowlisted keys and per-key size limits before JSON parsing. Team records are reconstructed from known fields on import, read, and write. Stored values are validated before use, and storage failures gracefully fall back to in-memory defaults. Clearing site data removes these preferences and favorites.

## Security and reliability

- API URLs are restricted to the configured HTTPS REST origin and API path. REST, GraphQL, model-catalog, and model downloads reject redirects.
- Pokémon, species, form, evolution, type, move-card, and directory data have runtime validation at their consumers; schema-invalid cached responses are evicted so retry can recover. Evolution trees and variety expansion have explicit work limits.
- Remote media URLs from API payloads are restricted to the expected Pokémon asset repositories.
- Route parameters are encoded before being used in requests.
- The Content Security Policy limits scripts, connections, images, media, fonts, and forms to the origins required by the application.
- Invalid API responses, timeouts, and unavailable resources produce user-facing error states.
- A top-level error boundary prevents an isolated rendering failure from taking down the whole page.
- The application does not require API keys or expose private configuration.
- GitHub Actions are pinned to exact commits, and Pages/OIDC write permissions are isolated to the deployment job.

The Vite development and preview servers send `frame-ancestors 'none'` and `X-Frame-Options: DENY`. The built `dist/_headers` file provides equivalent headers for static hosts that support that format. GitHub Pages does not apply `_headers`; on Pages, the application refuses to render its interface inside a frame. For browser-enforced frame protection on Pages, configure these response headers through a reverse proxy or CDN. The HTML meta CSP alone cannot enforce `frame-ancestors`.

Dependencies are installed reproducibly from the lockfile. Run `npm run audit:dependencies` to check advisories; deployment also runs this audit before building. The `minimatch` override selects the patched 11.0.1 release until the lint tooling adopts it; recheck compatibility and `npm audit` when removing this override. Keep TypeScript below 6.1 until the parser's peer dependency supports newer versions.

## Deployment to GitHub Pages

The workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on pushes to `main` or `master`, and can also be started manually from the **Actions** tab. It:

1. Installs dependencies with `npm ci`.
2. Runs ESLint, Vitest, and the TypeScript/Vite production build.
3. Uploads `dist/` as a Pages artifact.
4. Deploys the artifact to GitHub Pages.

To enable deployment for a repository:

1. Open **Settings → Pages** on GitHub.
2. Select **GitHub Actions** under **Build and deployment**.
3. Push to `main`/`master`, or run **Deploy to GitHub Pages** manually.

Because routing uses hash URLs and assets are built by Vite, no additional base-path or rewrite configuration is required for a project site such as `https://<user>.github.io/<repository>/`.

## Technology stack

- React 19 and React DOM
- TypeScript 6.0 (the current ESLint parser requires TypeScript < 6.1)
- Vite 8
- React Router 7
- Lucide React icons
- Vitest, JSDOM, and Testing Library
- GitHub Actions and GitHub Pages

## Attribution

Pokémon data is provided by the community-maintained [PokéAPI](https://pokeapi.co/). The FireRed/LeafGreen Kanto, Scarlet/Violet Paldea, Kitakami, and Terarium, Legends: Arceus Hisui, and Legends: Z-A Lumiose City map tiles and factual location catalogs are provided by [MapGenie](https://mapgenie.io/), and game cover artwork is presented for identification. Pokémon and Pokémon character names are trademarks of their respective owners. This project is an independent, non-commercial interface and is not affiliated with Nintendo, Creatures Inc., Game Freak, The Pokémon Company, or MapGenie.

The bundled Gen 9 Random Battle set catalog is adapted from [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) under the MIT License; its license text is included at [`src/data/third-party/pokemon-showdown-MIT-LICENSE.txt`](src/data/third-party/pokemon-showdown-MIT-LICENSE.txt).

The offline battle audit covers all 919 PokéAPI move IDs from 1 through 919. Run `npm run audit:battle-moves` to regenerate [`docs/battle-move-audit.md`](docs/battle-move-audit.md) and its detailed JSON. The audit distinguishes execution invariants from mechanic conformance and records unresolved rules; it does not certify complete battle parity. The PokéAPI payload subset and syntax-only Pokémon Showdown move reference are bundled under `src/data/third-party/`. The reference uses the same MIT license above and records the source SHA-256. Snapshot refresh commands and scope limitations are documented in the report.

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for the full text.

### Team builder

The `/teams` route supports multiple locally saved teams of up to six Pokémon. Each member has editable level, friendship, shiny appearance, icon-labelled gender, a color-coded Tera type, compatible ability, nature, held item, four compatible moves, IVs and EVs. The random-team action uses the bundled Gen 9 Pokémon Showdown Random Battle catalog for its eligible species, curated move pools, ability and Tera choices, balanced levels, and composition limits; it translates the result into the planner's existing editable fields. The member set selector applies compatible bundled sets by role. Its repeatable Random option randomizes all editable build fields using available choices, allocates all 510 EVs, and selects up to four distinct compatible moves; it remains available for Pokémon without catalog sets. Friendship ranges from 0 to 255 and defaults to 255. EVs are capped at 252 per stat and 510 total, with one action to reset EVs and restore every IV to 31. After four moves are selected, the builder classifies the member's competitive role from its moves, item, ability, level, and base stats, then offers one Pokémon Showdown-style estimated EV and Nature spread. Applying it changes both values together; manual editing remains available. Searchable move and item selectors load their detailed options progressively; item choices include their icon and localized description. A team-level competitive preset records common singles and doubles battle compositions. Calculated stats use modern formulas and direct ability/item modifiers; conditional effects can be enabled explicitly. Move compatibility combines the games in PokéAPI, and seasonal ban lists are not enforced. Teams are stored only in the current browser, with a visible error and retry when storage is unavailable.

The `/battle` route consumes that same validated team model. A complete saved team faces a generated six-Pokémon Random Battle opponent in a local singles simulation. Six selectable difficulties range from random moves without voluntary switching to tactical switching, revealed-move threat assessment, field management and coverage of previously revealed reserves. The opponent never reads the pending player action, unrevealed Pokémon or moves, or private build data; difficulty changes decisions rather than stats or resources. The engine covers the core turn loop, priority and Speed order, accuracy, damage variation, STAB and type effectiveness, critical hits, PP, common non-volatile status conditions, stat stages, recovery and drain, voluntary and forced switching, Terastallization, and battle completion. All 314 catalogued abilities are classified: 295 have singles battle hooks and 19 apply exclusively to doubles or wild encounters. Ability rules follow the bundled current Pokémon Showdown reference rather than historical PokéAPI descriptions. Hooks cover entry and switch effects, damage and status reactions, move properties, copied and suppressed abilities, form changes, berries, and once-per-battle state. This coverage does not certify every possible interaction among moves, abilities, and items.

Pokémon details include a lazy-loaded **3D** tab powered by the public [Pokemon3D API](https://github.com/Pokemon-3D-api/api-server). It shares the existing shiny toggle, supports rotation and zoom, and reports unavailable forms without substituting a base model. The catalog is cached for five minutes; models come from the project’s GitHub assets. Models are downloaded with cancellation, a 15-second timeout, and a 20 MiB limit before rendering from a revocable local blob. GLB validation rejects external resource URIs and bounds declared geometry, scene graphs, and PNG/JPEG/WebP texture dimensions. Google model-viewer renders GLB files with locally hosted Draco decoders. CSP permits these two data origins, blob textures/workers, and WebAssembly compilation for Draco.


The ability audit is regenerated with `npm run audit:battle-abilities`; its report is in [`docs/battle-ability-audit.md`](docs/battle-ability-audit.md). The behavioral tests are in `src/lib/battle-abilities.test.ts`. To refresh the compact move-property, ability-flag, form and weight snapshot, download `data/moves.ts`, `data/pokedex.ts`, and `data/abilities.ts` from the same Pokémon Showdown revision, then run `node scripts/extract-battle-facts.mjs /path/to/moves.ts /path/to/pokedex.ts /path/to/abilities.ts`. The extractor parses TypeScript syntax without executing upstream callbacks, includes SHA-256 provenance, and uses the bundled Showdown MIT license. Refresh the detailed ability reference with `node scripts/extract-ability-reference.mjs /path/to/abilities.ts` at the same time.
