import type {
  CollectionBlockNumberOfCards,
  CollectionBlockProps,
  CollectionBlockSingleCardProps,
} from "~/interfaces/complex/CollectionBlock"
import { BiRightArrowAlt } from "react-icons/bi"
import { tv } from "~/lib/tv"
import { getEffectiveImageAdjustment } from "~/utils/getEffectiveImageAdjustment"
import { getHeadingTag } from "~/utils/getHeadingTag"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"
import { getResourceIdFromReferenceLink } from "~/utils/getResourceIdFromReferenceLink"
import { isExternalUrl } from "~/utils/isExternalUrl"

import {
  contentBlockIndexAttr,
  type ContentBlockIndexProps,
} from "../../../render/contentBlockIndex"
import { ComponentContent } from "../../internal/customCssClass"
import { ImageClientWithAdjustment } from "../../internal/ImageClient"
import { Link } from "../../internal/Link"
import { LinkButton } from "../../internal/LinkButton"
import { PlaintextTags } from "../../internal/Tags"
import {
  getCollectionPages,
  getCollectionParent,
  NUMBER_OF_PAGES_TO_DISPLAY,
} from "./utils"

const createInfoCardsStyles = tv({
  slots: {
    section: "py-12 first:pt-0 md:py-16",
    container: `${ComponentContent} flex flex-col gap-8 md:gap-12`,
    headingContainer: "flex flex-col gap-2.5 lg:max-w-3xl",
    headingTitle: "prose-display-sm break-words text-base-content-strong",
    headingSubtitle: "prose-headline-lg-regular text-base-content",
    grid: "grid grid-cols-1 items-start gap-10 md:gap-7 lg:gap-x-16 lg:gap-y-12",
    cardContainer: "group flex flex-col gap-5 outline-0",
    cardImageContainer:
      "aspect-[3/2] w-full overflow-hidden rounded-lg border border-base-divider-subtle bg-base-canvas drop-shadow-none transition ease-in",
    cardImage: "h-full w-full object-center",
    cardTextContainer: "flex flex-col gap-1.5 sm:gap-2",
    cardDate: "prose-label-sm-medium text-base-content",
    cardTitle:
      "prose-headline-lg-semibold text-base-content-strong group-hover:text-brand-canvas-inverse",
    cardTitleArrow:
      "mb-0.5 ml-1 inline h-auto w-6 transition ease-in group-hover:translate-x-1",
    cardCategory: "prose-label-sm-regular text-base-content-light",
    urlButtonContainer: "mx-auto block",
  },
  variants: {
    isExternalLink: {
      true: {
        cardTitleArrow: "rotate-[-45deg]",
      },
    },
    numberOfCards: {
      1: {
        grid: "",
      },
      2: {
        grid: "md:grid-cols-2",
        cardImageContainer: "aspect-[3/2] lg:aspect-[2/1]",
      },
      3: {
        grid: "md:grid-cols-2 lg:grid-cols-3",
      },
    },
    imageFit: {
      cover: {
        cardImage: "object-cover",
      },
      contain: {
        cardImage: "object-contain",
      },
    },
  },
  defaultVariants: {
    numberOfCards: NUMBER_OF_PAGES_TO_DISPLAY,
    imageFit: "cover",
  },
})

const compoundStyles = createInfoCardsStyles()

const SingleCard = ({
  title,
  image,
  isContainNeeded,
  plaintextTags,
  referenceLinkHref,
  displayThumbnail,
  displayCategory,
  site,
  shouldLazyLoad,
  numberOfCards,
  formattedDate,
  headingLevel,
}: CollectionBlockSingleCardProps): JSX.Element => {
  const isExternalLink = !!referenceLinkHref && isExternalUrl(referenceLinkHref)
  const CardTitleTag = getHeadingTag(headingLevel)
  const effectiveImageAdjustment = getEffectiveImageAdjustment(
    image?.imageAdjustment,
    isContainNeeded,
  )

  const renderImage = () => {
    if (!image?.src) {
      return null
    }

    return (
      <div className={compoundStyles.cardImageContainer({ numberOfCards })}>
        <ImageClientWithAdjustment
          src={image.src}
          alt={image.alt}
          width="100%"
          className={compoundStyles.cardImage({
            imageFit: isContainNeeded ? "contain" : "cover",
          })}
          lazyLoading={shouldLazyLoad}
          assetsBaseUrl={site.assetsBaseUrl}
          imageAdjustment={effectiveImageAdjustment}
        />
      </div>
    )
  }

  return (
    <Link
      href={referenceLinkHref}
      className={compoundStyles.cardContainer()}
      isExternal={isExternalLink}
    >
      {displayThumbnail && renderImage()}
      <div className={compoundStyles.cardTextContainer()}>
        {formattedDate && (
          <p className={compoundStyles.cardDate()}>{formattedDate}</p>
        )}

        <CardTitleTag className={compoundStyles.cardTitle()}>
          {title}
          <BiRightArrowAlt
            aria-hidden
            className={compoundStyles.cardTitleArrow({
              isExternalLink,
            })}
          />
        </CardTitleTag>

        {displayCategory && (
          <PlaintextTags
            tags={plaintextTags}
            className={compoundStyles.cardCategory()}
          />
        )}
      </div>
    </Link>
  )
}

interface CollectionBlockSkeletonProps {
  title: string
  description: string
  headingLevel: number
  contentBlockIndex?: number
}
const CollectionBlockSkeleton = ({
  title,
  description,
  headingLevel,
  contentBlockIndex,
}: CollectionBlockSkeletonProps) => {
  const TitleTag = getHeadingTag(headingLevel)
  return (
    <section
      className={compoundStyles.section()}
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      <div className={compoundStyles.container()}>
        <div className={compoundStyles.headingContainer()}>
          <TitleTag className={compoundStyles.headingTitle()}>{title}</TitleTag>
          <p>{description}</p>
        </div>
      </div>
    </section>
  )
}

export const CollectionBlock = ({
  site,
  collectionReferenceLink,
  customTitle,
  customDescription,
  displayThumbnail,
  displayCategory,
  buttonLabel,
  shouldLazyLoad,
  headingLevel,
  contentBlockIndex,
}: CollectionBlockProps & ContentBlockIndexProps): JSX.Element => {
  const collectionId = getResourceIdFromReferenceLink(collectionReferenceLink)

  // This happens when no collection is selected yet on Studio when the user just added the block
  if (collectionId === "") {
    return (
      <CollectionBlockSkeleton
        title="No collection selected"
        description="Choose a collection to display its content."
        headingLevel={headingLevel}
        contentBlockIndex={contentBlockIndex}
      />
    )
  }

  const collectionParent = getCollectionParent({ site, collectionId })

  if (!collectionParent) {
    return <></>
  }

  const collectionPages = getCollectionPages({
    site,
    collectionParent,
  })

  if (collectionPages.length === 0) {
    return <></>
  }

  const numberOfCards =
    collectionPages.length as CollectionBlockNumberOfCards["numberOfCards"]
  const TitleTag = getHeadingTag(headingLevel)

  return (
    <section
      className={compoundStyles.section()}
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      <div className={compoundStyles.container()}>
        <div className={compoundStyles.headingContainer()}>
          <TitleTag className={compoundStyles.headingTitle()}>
            {customTitle ?? collectionParent.title}
          </TitleTag>
          <p>{customDescription ?? collectionParent.summary}</p>
        </div>

        <div className={compoundStyles.grid({ numberOfCards })}>
          {collectionPages.map((card) => (
            <SingleCard
              key={card.id}
              displayThumbnail={displayThumbnail}
              displayCategory={displayCategory}
              site={site}
              shouldLazyLoad={shouldLazyLoad}
              numberOfCards={numberOfCards}
              headingLevel={headingLevel + 1}
              {...card}
            />
          ))}
        </div>

        <div className={compoundStyles.urlButtonContainer()}>
          <LinkButton
            href={getReferenceLinkHref(
              collectionReferenceLink,
              site.siteMapArray,
              site.assetsBaseUrl,
            )}
            size="base"
            variant="outline"
            isWithFocusVisibleHighlight
          >
            {buttonLabel}
          </LinkButton>
        </div>
      </div>
    </section>
  )
}
