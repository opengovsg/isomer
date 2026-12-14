-- AlterTable
ALTER TABLE "Blob" ADD COLUMN "sitemapCategory" TEXT,
ADD COLUMN "sitemapDate" TEXT,
ADD COLUMN "sitemapDateTagged" TEXT,
ADD COLUMN "sitemapFirstImage" JSONB,
ADD COLUMN "sitemapSummary" TEXT,
ADD COLUMN "sitemapTagged" TEXT,
ADD COLUMN "sitemapThumbnail" TEXT,
ADD COLUMN "sitemapThumbnailAdjustment" JSONB,
ADD COLUMN "sitemapThumbnailImageFit" TEXT;

-- Keeps the sitemap projection in sync with `content`. getLocalisedSitemap
-- reads these columns so it does not detoast the page body.
CREATE OR REPLACE FUNCTION sync_blob_sitemap_projection()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW."sitemapSummary" := CASE
    WHEN (NEW.content ->> 'layout') IN ('index','content')
    THEN (NEW.content -> 'page' -> 'contentPageHeader' ->> 'summary')
    WHEN (NEW.content ->> 'layout') = 'collection'
    THEN (NEW.content -> 'page' ->> 'subtitle')
    ELSE (NEW.content -> 'page' -> 'articlePageHeader' ->> 'summary')
  END;
  NEW."sitemapThumbnail" := NEW.content->'page'->'image'->>'src';
  NEW."sitemapThumbnailImageFit" := NEW.content->'page'->'image'->>'imageFit';
  NEW."sitemapThumbnailAdjustment" := NEW.content->'page'->'image'->'imageAdjustment';
  NEW."sitemapCategory" := CASE
    WHEN (NEW.content ->> 'layout') IN ('article','link')
    THEN (NEW.content -> 'page' ->> 'category')
    ELSE ''
  END;
  NEW."sitemapDate" := CASE
    WHEN (NEW.content ->> 'layout') IN ('article','link')
    THEN (NEW.content -> 'page' ->> 'date')
    ELSE ''
  END;
  NEW."sitemapFirstImage" := CASE
    WHEN (NEW.content ->> 'layout') IN ('article','link')
     AND jsonb_typeof(NEW.content -> 'content') = 'array'
    THEN (
      SELECT jsonb_build_object('src', block ->> 'src', 'alt', block ->> 'alt')
      FROM jsonb_array_elements(NEW.content -> 'content')
        WITH ORDINALITY AS t(block, ord)
      WHERE block ->> 'type' = 'image'
      ORDER BY ord
      LIMIT 1
    )
    ELSE NULL
  END;
  NEW."sitemapTagged" := CASE
    WHEN (NEW.content ->> 'layout') IN ('article','link')
    THEN (NEW.content -> 'page' ->> 'tagged')
    ELSE NULL
  END;
  NEW."sitemapDateTagged" := CASE
    WHEN (NEW.content ->> 'layout') IN ('article','link')
    THEN (NEW.content -> 'page' ->> 'dateTagged')
    ELSE NULL
  END;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_blob_sitemap_projection
BEFORE INSERT OR UPDATE OF content ON "Blob"
FOR EACH ROW
EXECUTE PROCEDURE sync_blob_sitemap_projection();

-- Fill existing rows without bumping Blob.updatedAt.
ALTER TABLE "Blob" DISABLE TRIGGER update_timestamp;
UPDATE "Blob" SET "content" = "content";
ALTER TABLE "Blob" ENABLE TRIGGER update_timestamp;
