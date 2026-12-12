# Free CSS Template Kit

A small Astro foundation for independently designed, portable static templates. Alder is the first full example; Good Company demonstrates a distinct restaurant identity on the same foundations. The kit deliberately contains infrastructure and layout primitives, not a mandatory visual style.

## Structure

- `components/Head.astro`: unique metadata, optional canonical/social image, theme color, and noindex support.
- `components/Media.astro`: dimensions, responsive local WebP variants, explicit eager/lazy loading.
- `components/Arrow.astro`: accessible decorative SVG.
- `styles/base.css`: reset, focus/skip-link support, container/flow/cluster primitives, reduced-motion handling. Theme tokens supply colors and spacing.
- `runtime/site.js`: optional progressive navigation enhancement and explicit email draft behavior. Native details navigation and FAQ content work without JavaScript.

## Factory workflow

1. Create a new template directory using `node scripts/create-freecss-template.mjs your-slug`.
2. Give it its own identity, page composition, asset credits and accurate feature manifest. Use Alder as a reference for a complete five-page site, not a requirement to repeat its layout.
3. Install with `pnpm install --filter @templates/your-slug...` and build/check the scoped template.
4. Export with `node scripts/export-freecss-template.mjs your-slug`. It validates the page list, copies the local framework into the standalone source, and creates HTML and Astro ZIPs plus SHA-256 hashes under `exports/freecss/`.
5. Extract the Astro ZIP outside the workspace; run `npm ci`, `npm run check`, and `npm run build`. Check mobile/desktop layouts, keyboard navigation, no-JS fallbacks, image/font licenses, relative links, and real form behavior before release.

Each template carries `template.json`: versioned pages, category/tags, stack, supported features, licenses, and contact/backend requirements. Claims in a catalog must come from verified facts, not optimistic defaults. The exporter validates the actual built pages and local references.

## Portability contract

Flat `.html` pages, relative local URLs, all fonts/images/scripts inside the package, no unresolved `workspace:*` dependencies in source downloads. `src/site.ts` centralizes site-specific data. A build without a real domain omits canonicals rather than using a placeholder. Public demos use noindex. A template includes no hosting service or form delivery unless its manifest says so.

## Versions and scope

Kit 1.0.1. Astro is a peer dependency. The source ZIP vendors the kit at export time so a future framework change cannot silently break an old download. Changes should be tested in a representative template before re-exporting other releases. No dashboard, CMS, user accounts, analytics, newsletter delivery or external form service is built into this core.

Further examples: `templates/fieldwork-studio` (six-page architecture portfolio) and `templates/still-frame-photography` (six-page photography portfolio). Both reuse the portable foundation while keeping their layouts, data, interactions and asset notices in their own source projects.
