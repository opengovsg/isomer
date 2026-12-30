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

- Collections with no `sortOrder` get one that matches their legacy sort:
  title ascending, or date descending unless a direction is set. Without
  this, the schema default (`date-desc`) would re-sort collections that are
  sorted by title.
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

Left for a person, and listed by the audit: blocks a layout does not offer, a
homepage hero that is not first, a second child pages block, headings in
callouts or accordions, tables in callouts or image-with-text blocks, list
items that do not start with a paragraph, links in headings, other link kinds
(such as `#anchor` or relative paths), and dates in an unreadable format.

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
