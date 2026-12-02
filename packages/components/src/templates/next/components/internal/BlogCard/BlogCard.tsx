import type { CollectionCardProps } from "~/interfaces"
import { getEffectiveImageAdjustment } from "~/utils/getEffectiveImageAdjustment"
import { isExternalUrl } from "~/utils/isExternalUrl"

import { cardImageStyles } from "../CollectionCard/cardImageStyles"
import { DateFilterDates } from "../CollectionCard/DateFilterDates"
import { DateFilterStatusClient } from "../CollectionCard/DateFilterStatusClient"
import { Title } from "../CollectionCard/Title" // Reusing since the logic is the same for both
import { ImageClientWithAdjustment } from "../ImageClient"
import { Link } from "../Link"
import { PillTags, PlaintextTags } from "../Tags"

export const BlogCard = ({
  description,
  plaintextTags,
  image,
  isContainNeeded,
  referenceLinkHref,
  imageSrc,
  title,
  itemTitle,
  siteAssetsBaseUrl,
  shouldShowDate = true,
  pillTags,
  formattedDate,
  headingLevel,
  dateFilterDisplayEntries,
}: CollectionCardProps & {
  shouldShowDate?: boolean
  siteAssetsBaseUrl: string | undefined
  headingLevel: number
}): JSX.Element => {
  const isExternalLink = !!referenceLinkHref && isExternalUrl(referenceLinkHref)
  const cardTitle = itemTitle ?? title
  const cardImageSrc = imageSrc ?? image?.src ?? ""
  const hasDateFilters = (dateFilterDisplayEntries?.length ?? 0) > 0
  const effectiveImageAdjustment = getEffectiveImageAdjustment(
    image?.imageAdjustment,
    isContainNeeded,
  )

  return (
    // NOTE: In smaller viewports, we render a border between items for easy distinguishing
    // and to do that, we add a padding on smaller viewports
    <Link
      href={referenceLinkHref}
      className="group flex flex-1 flex-col gap-3 border-b pb-5 pt-5 md:pt-0"
      isExternal={isExternalLink}
    >
      {image && (
        <div className="relative mb-3 flex aspect-[2/1] h-auto min-h-40 shrink-0 items-center justify-center">
          {
            <ImageClientWithAdjustment
              src={cardImageSrc}
              alt={image.alt}
              width="100%"
              className={cardImageStyles({ contain: isContainNeeded })}
              assetsBaseUrl={siteAssetsBaseUrl}
              imageAdjustment={effectiveImageAdjustment}
            />
          }
        </div>
      )}
      {shouldShowDate && (
        <p className="prose-label-md-regular hidden shrink-0 text-base-content-subtle md:block">
          {formattedDate ? formattedDate : "-"}
        </p>
      )}
      <div className="flex flex-grow flex-col gap-3 text-base-content">
        {hasDateFilters && (
          <DateFilterStatusClient entries={dateFilterDisplayEntries} />
        )}
        {shouldShowDate && (
          <p className="prose-label-md-regular text-base-content-subtle md:hidden">
            {formattedDate ? formattedDate : "-"}
          </p>
        )}
        <Title
          title={cardTitle}
          isExternalLink={isExternalLink}
          headingLevel={headingLevel}
        />
        {hasDateFilters && (
          <div className="flex flex-col gap-y-3">
            <DateFilterDates entries={dateFilterDisplayEntries} />
          </div>
        )}
        <PillTags
          tags={pillTags}
          className="flex w-full flex-wrap items-center gap-1.5"
          containerClassName="-mt-1 flex flex-col gap-2"
        />
        {description && description.trim() !== "" && (
          <p className="prose-body-base line-clamp-3 whitespace-pre-wrap">
            {description}
          </p>
        )}
        <PlaintextTags
          tags={plaintextTags}
          className="prose-label-sm-medium text-base-content-subtle"
        />
      </div>
    </Link>
  )
}
