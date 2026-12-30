# Schema tightening scripts

Throwaway scripts for the schema tightening stack, starting with #4106. They
are reviewed in a pull request but never merged.

Each schema PR merges only once `audit.ts` finds no rejected blobs in
production. A blob counts if it is a page's current draft or its published
version.

## Before running

1. Build the schema to check against: `pnpm --filter
   @opengovsg/isomer-components build`. On this branch that is the whole
   stack. To gate #4106 alone, build it in a worktree of its branch and point
   the scripts at it: `COMPONENTS_DIST=<worktree>/packages/components/dist/esm`.
2. Run from `tooling/scripts`. The scripts connect the way the other
   `isomer-admin` scripts do, through `isomer-admin/.env` and `db:connect`.
3. `fix.ts --apply` sets `session_replication_role` so the `Blob.updatedAt`
   trigger does not fire, because Studio shows that time as when a page was
   last edited. This needs a superuser, or `rds_superuser` on RDS. Without it,
   the script stops before writing anything.

## Order

Run against staging first, then production.

1. `pnpm exec tsx isomer-admin/apps/schema-tightening/audit.ts`
   - Writes `schema-audit.csv`, one row per rejected blob.
   - `status` is `auto` when `fix.ts` fixes the blob, and `manual` when a
     person must edit the page in Studio.
   - With a database, it also lists sites whose notification banner holds
     anything but paragraphs, such as a divider. The banner's editor cannot
     show those, and saving the site's settings will fail until they go.
   - `alreadyInvalid` says whether the published schema rejects the blob
     too. To compare against main instead, pass
     `--baseline-schema main-schema.json`.
2. `pnpm exec tsx isomer-admin/apps/schema-tightening/fix.ts`
   - Writes `fix-plan-<time>.jsonl`, each changed blob with its content
     before and after. Nothing is written to the database.
   - Keep the file: it is the backup.
3. `pnpm exec tsx isomer-admin/apps/schema-tightening/fix.ts --apply fix-plan-<time>.jsonl`
   - Updates each blob only if it is unchanged since the plan was made, and
     lists any blob that changed in between. Plan again to retry those.
4. Fix the `manual` rows in Studio. Then run the audit again until it finds no
   rejected blobs.

## What `fix.ts` changes

None of these loses anything an officer wrote. The #4106 fixes change nothing
a page shows; the rich text fixes change only formatting or a link's scheme.

- Articles with no `category` get `""`. Nothing renders an article's category.
- Every blob gets the schema's defaults for its layout: fields such as
  `contentPageHeader.showThumbnail: false`, which mean the same as leaving the
  field out.
- Heading levels above 5 become 5, the deepest level Studio's editor offers.
- Headings lose bold, italic and other formatting. A heading with a link is
  left for a person, since dropping the link would lose its URL.
- Code marks are removed; the text stays.
- Links starting `http://` or `//`, in rich text or any link field, become
  `https://`.
- Images given as a full asset CDN URL
  (`https://isomer-user-content.by.gov.sg/<site>/<uuid>/<file>`) become the
  upload path alone, which names the same file. Set `ASSET_ORIGINS` to cover
  another environment's CDN, such as staging's.

Left for a person, and listed by the audit: blocks a layout does not offer, a
homepage hero that is not first, a second child pages block, headings in
callouts or accordions, tables in callouts or image-with-text blocks, list
items that do not start with a paragraph, links in headings, other link kinds
(such as `#anchor` or relative paths), and dates in an unreadable format.

## Images

The image rule accepts only Studio uploads, Isomer's default images and empty
values. Run `fix.ts` first: it turns full asset CDN URLs into upload paths.
The audit lists the remaining image values as `manual`. These steps replace
them:

1. Copy `placeholder_no_image.png`, `isomer-logo.svg`, `hero-banner.png` and
   `favicon-isomer.ico` from `apps/template/public` to the root of each
   environment's asset bucket, beside the existing placeholder.
2. Map sites to their Classic repos, then review `site-repos.csv`, above all
   rows from `name` or with a note:
   `GITHUB_TOKEN=$(gh auth token) pnpm exec tsx isomer-admin/apps/schema-tightening/map-repos.ts --streamline <Streamline site export.csv>`
3. From `apps/studio`, set up the environment as `prisma/scripts/README.md`
   describes, then find each image's original. For each image it tries a
   direct download for images hosted elsewhere, then the latest Wayback
   snapshot, then the repo's history:
   `GITHUB_TOKEN=$(gh auth token) pnpm exec tsx prisma/scripts/schema-tightening/migrate-images.ts find --site-repos site-repos.csv`
   - Studio's old default images (the Isomer logo on `www.isomer.gov.sg`, the
     hero banner on `ohno.isomer.gov.sg` and `placehold.co/600x400`) are
     planned as `default`: `apply` points them at the built-in copies, with no
     download or upload.
   - An image counts as missing (`none`) only if every source says so: a 404,
     no archived copy, or a dead host for a direct download. A rate limit or
     server error makes it `error` instead, and `apply` leaves its original
     value alone. Run `find` again later for those images.
   - The Wayback Machine blocks clients that ask too fast. The script sends one
     request every 4 seconds and waits out a 429.
   - Check `image-plan-<time>.jsonl` and the downloaded files in
     `image-cache/` before applying. The plan records each file's hash, and
     `apply` skips any file that has changed since, for example because a
     later `find` replaced it.
4. Apply. Pass `--registry` where `is-asset-registry-enabled` is on:
   `pnpm exec tsx prisma/scripts/schema-tightening/migrate-images.ts apply --plan image-plan-<time>.jsonl --user-id <your Studio user id>`
   - Each image found is uploaded the way Studio's editor uploads it, and every
     use on the site points at the upload. With `--registry`, an image used
     only in drafts is tagged private, as an editor's upload is. Images not
     found become the placeholder.
   - A page or site config saved, or a page published over, since it was read
     is left alone and reported. Run `apply` again for those.
   - The original blobs and site configs are written to
     `image-backup-<time>.jsonl`. Pages and configs keep their last-edited
     times.

## Tests

- `pnpm exec tsx --test isomer-admin/apps/schema-tightening/shared.test.ts`
  (from `tooling/scripts`, after building the components package) checks
  that `fix.ts` repairs are idempotent and keep links in headings.
- `pnpm exec dotenv -e .env.test -- vitest run prisma/scripts/schema-tightening`
  (from `apps/studio`) checks image lookups: a rate limit or server error is a
  failure, not a miss, and a changed file is refused.

## Without a database

Both scripts take `--from-file blobs.jsonl`, one row per line, in the shape
the scripts' query returns:

```sql
SELECT json_build_object('resourceId', r.id::text, 'siteId', r."siteId",
  'resourceType', r.type, 'kind', 'draft', 'blobId', b.id::text,
  'content', b.content)
FROM "Resource" r JOIN "Blob" b ON b.id = r."draftBlobId";
```

Run the same query again for published blobs, joining through `Version`.
