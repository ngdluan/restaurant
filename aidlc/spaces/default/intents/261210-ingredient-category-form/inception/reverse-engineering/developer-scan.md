## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/components/menu-admin-view.tsx (category form, lines 360-443)
  - apps/web/src/components/ingredients-view.tsx (ingredient form, lines 171-244)
  - apps/web/src/components/image-field.tsx
  - apps/web/src/components/image-drawer.tsx (Pixabay panel, `submitPixabaySearch`, `ImageDrawerBody`, `ImageDrawer`)
  - apps/web/src/components/dish-form-view.tsx (reference two-column layout)
  - apps/web/src/components/dish-carousel.tsx (upload tile = placeholder-as-trigger pattern)
  - apps/web/src/routes/_staff.m4.tsx and apps/web/src/routes/_staff.m6.tsx (form state, save flow)
  - apps/web/src/lib/image-draft.ts and apps/web/src/lib/admin.ts (category/ingredient API client)
  - apps/web/test/ greps only for testids/labels the change will touch (m4, m6, menu-admin-tabs, image-drawer tests)
  - apps/server/src/api/menu-routes.ts (category, ingredient, image routes; grepped and read the headers)
- **Skimmed only**:
  - apps/web/src/components/ (the rest: kitchen, waiter, checkout, assistant, tables, data-table family), apps/web/src/lib/ (other files), apps/web/src/routes/ (other routes), apps/web/src/realtime/
  - apps/server/src/ (ai/, realtime/, other api/ files, config, bootstrap), apps/server/test/ (file names only)
  - packages/db/src/schema/menu-catalog.ts, packages/contracts/src/schemas.ts, packages/core/src/menu-catalog/admin-categories.ts, packages/ui/src/field.tsx and components.tsx (read only for the category/ingredient fields; outside the snapshot paths, so not claimed as analyzed)
- **Left out**: node_modules/, apps/web/dist/, .turbo/, .tanstack/, coverage/, data/, backups/ (git-ignored or build output), AI-DLC's own install (.claude/, aidlc/ etc.)

### Packages Found
- apps/web — app — TypeScript/React 19 (TanStack Start) — staff and guest UI
- apps/server — app — TypeScript/Bun + Elysia — HTTP/SSE shell
- packages/contracts, core, db, ui — libs (not in this scan's analyzed paths) — shared schemas, domain, Drizzle SQLite, hand-written UI kit

### Build System
- **Type**: Bun workspaces + Turborepo; Vite 8 for web
- **Config Files**: package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, apps/web/vite.config.ts
- **Build Dependencies**: apps/web, apps/server -> packages/*

### APIs Discovered
- REST (Elysia) — apps/server/src/api/menu-routes.ts — categories: GET/POST `/admin/categories`, PATCH/DELETE `/admin/categories/{categoryId}`, PUT/DELETE `.../image`; ingredients analogous; `POST /admin/categories/ai-fill`
- Category body is `{name, description?}` only: `CreateCategoryBodySchema`, `PatchCategoryBodySchema` (packages/contracts/src/schemas.ts:574-586). No `title` anywhere.

### Frameworks & Libraries
- React 19.3.1, TanStack Router/Start, Tailwind 4.3.5, vaul ^1.1.2 (Drawer), embla-carousel-react ^8.6.0, lucide-react 1.89.0, @tanstack/react-table — UI
- @app/ui (hand-written, cva + cn): Button, Card, Input, Textarea, Field, Banner, IconButton

### Test Coverage
- **Test Directories**: apps/web/test, apps/server/test (incl. e2e/)
- **Test Frameworks**: `bun test`; web tests use `renderToStaticMarkup` + `toContain` on `data-testid`
- **Coverage Config**: absent (deliberate team choice)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict; local gate `bun run verify`
- **CI/CD**: none
- **Documentation**: file-header comments with BR/FR codes; docs/ folder

### Technical Debt Signals
- Category/ingredient forms duplicate layout and image-error markup (menu-admin-view.tsx:421-432 vs ingredients-view.tsx:222-233); candidate to share one image+fields form layout.
- No i18n: UI labels are English literals (team rule: UI strings in English).
- UI tests are static-markup only; no interaction tests for ImageField/Drawer.

## Handoff Summary
- **Intent-relevant finding**:
  - Category "title": the schema has only `name` (+`nameKey`, `description`, `imagePath`, `sortOrder`, `archived`; packages/db/src/schema/menu-catalog.ts:6-20); API/contract has `name`, `description`. There is NO `title` field and NO i18n layer. The form's name input is labelled "New category"/"Rename category" (menu-admin-view.tsx:379), which is the likely "missing title" (a visible title/Name label); adding a real new `title` column would require schema + migration + contract + core + route + view changes. Needs a decision at requirements.
  - Forms: category form is inside `MenuAdminView` (apps/web/src/components/menu-admin-view.tsx:368-443, testids `m4-category-*`); ingredient form inside `IngredientsView` (apps/web/src/components/ingredients-view.tsx:187-244, testids `m6-*`). Both are single-column `flex flex-col gap-3` forms in a `Card`; image is the 3rd/4th block via `ImageField`.
  - Image placeholder: `ImageField` (apps/web/src/components/image-field.tsx:43-98). With no image it renders a non-interactive 96px `span` placeholder (`ImagePlus`, lines 58-65) plus a separate "Add image" Button (`${idPrefix}-open`, lines 66-70); with an image it shows `img` + "Change image" + "Remove image" buttons. Drawer is `ImageDrawer` (image-drawer.tsx:473) opened by `useState` in ImageField. Reuse pattern for placeholder-as-trigger: `dish-carousel.tsx:62-75` (`<button type="button">` dashed tile with `ImagePlus` + "Upload image", testid `dish-upload-tile`).
  - Reference layout: `DishFormView` (dish-form-view.tsx:180-296): `grid gap-4 lg:grid-cols-2` with image Card on the left and fields Card on the right, `min-w-0`. For the new forms the left column should be narrower (e.g. `lg:grid-cols-[12rem_1fr]` style), right wider.
- **Risks / follow-up**:
  - Both forms live inside a `<form>`; the drawer is rendered through a Portal. The Pixabay search form stops submit propagation (`submitPixabaySearch`, image-drawer.tsx:227-236); keep that when moving markup.
  - Tests that lock current markup: `apps/web/test/menu-admin-tabs.test.tsx:122-124` (`m4-category-description`, `m4-category-image-field`, `m4-category-ai`), `m4.test.tsx:150-172` (labels "Rename category"/"New category", `m4-category-name-error`, `m4-category-cancel`), `m6.test.tsx:72-105` (`m6-name-error`, `m6-form`, `m6-cancel`). `ImageField` testids `${idPrefix}-field/-preview/-open/-remove` are not asserted in tests except `m4-category-image-field`; no e2e references "Add image".
  - `ImageField` is only used by these two forms; changing it affects only them (dish form uses `ImageDrawer`/`DishCarousel` directly).
  - Contract and DB live in packages/ (outside this scan's analyzed paths); a real `title` field would also touch packages/contracts, packages/core (admin-categories.ts), packages/db (migration, backup before run per team practice).
