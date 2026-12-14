import type {
  ArticlePagePageProps,
  CollectionPagePageProps,
  ImageAdjustment,
  IsomerSitemap,
  LinkRefPageProps,
} from "@opengovsg/isomer-components"
import type { Resource } from "~prisma/generated/selectableTypes"
import { ISOMER_USABLE_PAGE_LAYOUTS } from "@opengovsg/isomer-components"
import { INDEX_PAGE_PERMALINK } from "~/constants/sitemap"
import { env } from "~/env.mjs"
import { db } from "~/server/modules/database"
import {
  getBlobOfResource,
  getPublishedIndexBlobByParentId,
} from "~/server/modules/resource/resource.service"
import { ResourceType } from "~prisma/generated/generatedEnums"

// Projected in SQL from the first top-level image block of the page body, so
// the body itself never has to leave the database
export interface FirstImage {
  src: string | null
  alt: string | null
}

type ResourceDto = Omit<
  Resource,
  "id" | "parentId" | "publishedVersionId" | "draftBlobId"
> & {
  id: string
  parentId: string | null
  summary?: string
  thumbnail?: string
  thumbnailImageFit?: "cover" | "contain" | null
  thumbnailAdjustment?: ImageAdjustment | null
  category?: string
  tagged?: string | null
  dateTagged?: string | null
  date?: string
  firstImage?: FirstImage | null
}

const parseTagged = (raw: string | null | undefined): string[] | undefined => {
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as string[]) : undefined
  } catch {
    return undefined
  }
}

const parseDateTagged = (
  raw: string | null | undefined,
): ArticlePagePageProps["dateTagged"] => {
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed)
      ? (parsed as ArticlePagePageProps["dateTagged"])
      : undefined
  } catch {
    return undefined
  }
}

type CollectionItemResourceDto = Omit<ResourceDto, "type" | "parentId"> & {
  type: typeof ResourceType.CollectionPage | typeof ResourceType.CollectionLink
  parentId: string
}

export const isCollectionItem = (
  resource: ResourceDto,
): resource is CollectionItemResourceDto => {
  return (
    (resource.type === ResourceType.CollectionPage ||
      resource.type === ResourceType.CollectionLink) &&
    !!resource.parentId
  )
}

const isSitemapChild = (resource: ResourceDto) => {
  if (resource.parentId === null) {
    return (
      resource.type !== ResourceType.RootPage &&
      resource.type !== ResourceType.FolderMeta &&
      resource.type !== ResourceType.CollectionMeta
    )
  }
  return resource.permalink !== INDEX_PAGE_PERMALINK
}

// Title order comes from the SQL. Ancestor stubs carry '' and null; the nested
// row carries the real firstImage. Keep that one.
const sitemapRowRichness = (resource: ResourceDto) =>
  (resource.firstImage?.src ? 2 : 0) + (resource.summary ? 1 : 0)

const indexSitemapResources = (resources: ResourceDto[]) => {
  const childrenByParent = new Map<string | null, ResourceDto[]>()
  const indexPageByParent = new Map<string, ResourceDto>()
  // Ancestor stubs and the nested listing are not byte-identical ('' vs null),
  // so UNION keeps both. A second copy of a folder re-expands its subtree.
  const chosen = new Map<string, ResourceDto>()
  const order: string[] = []
  for (const resource of resources) {
    const previous = chosen.get(resource.id)
    if (!previous) {
      chosen.set(resource.id, resource)
      order.push(resource.id)
      continue
    }
    if (sitemapRowRichness(resource) > sitemapRowRichness(previous)) {
      chosen.set(resource.id, resource)
    }
  }

  for (const id of order) {
    const resource = chosen.get(id)
    if (!resource) continue
    if (
      resource.type === ResourceType.IndexPage &&
      resource.permalink === INDEX_PAGE_PERMALINK &&
      resource.parentId &&
      !indexPageByParent.has(resource.parentId)
    ) {
      indexPageByParent.set(resource.parentId, resource)
    }
    if (!isSitemapChild(resource)) continue

    const siblings = childrenByParent.get(resource.parentId)
    if (siblings) siblings.push(resource)
    else childrenByParent.set(resource.parentId, [resource])
  }

  return { childrenByParent, indexPageByParent }
}

const getSitemapTreeFromArray = (
  resources: ResourceDto[],
  childrenByParent: Map<string | null, ResourceDto[]>,
  indexPageByParent: Map<string, ResourceDto>,
  parentId: string | null,
  path: string,
): IsomerSitemap[] | undefined => {
  if (resources.length === 0) {
    return undefined
  }

  const children = childrenByParent.get(parentId) ?? []

  // TODO: Sort the children by the page ordering if the FolderMeta resource exists
  return children.map((resource) => {
    const permalink = `${path}${resource.permalink}`
    // Null when the body has no image block at all; `src` is null only when a
    // block exists but omits it
    const firstImage = resource.firstImage?.src
      ? { src: resource.firstImage.src, alt: resource.firstImage.alt ?? "" }
      : undefined

    if (resource.type === ResourceType.Page) {
      return {
        id: resource.id,
        type: ResourceType.Page,
        layout: "content",
        title: resource.title,
        summary: resource.summary ?? "",
        lastModified: resource.updatedAt.toISOString(),
        permalink,
        image: {
          src: resource.thumbnail ?? "",
          alt: "",
        },
        firstImage,
      }
    } else if (resource.type === ResourceType.CollectionPage) {
      return {
        id: resource.id,
        type: ResourceType.CollectionPage,
        layout: "article",
        title: resource.title,
        summary: resource.summary ?? "",
        lastModified: resource.updatedAt.toISOString(),
        permalink,
        category: resource.category ?? "Others",
        tagged: parseTagged(resource.tagged),
        dateTagged: parseDateTagged(resource.dateTagged),
        date: resource.date ?? "",
        image: {
          src: resource.thumbnail ?? "",
          alt: "",
          imageFit: resource.thumbnailImageFit ?? undefined,
          imageAdjustment: resource.thumbnailAdjustment ?? undefined,
        },
        firstImage,
      }
    } else if (resource.type === ResourceType.CollectionLink) {
      return {
        id: resource.id,
        type: ResourceType.CollectionLink,
        layout: "link",
        title: resource.title,
        summary: resource.summary ?? "",
        lastModified: resource.updatedAt.toISOString(),
        permalink,
        category: resource.category ?? "Others",
        tagged: parseTagged(resource.tagged),
        dateTagged: parseDateTagged(resource.dateTagged),
        date: resource.date ?? "",
        image: {
          src: resource.thumbnail ?? "",
          alt: "",
          imageFit: resource.thumbnailImageFit ?? undefined,
          imageAdjustment: resource.thumbnailAdjustment ?? undefined,
        },
        firstImage,
        ref: "/",
      }
    }

    const indexPage = indexPageByParent.get(resource.id)

    const titleOfPage = indexPage?.title
    const summaryOfPage = indexPage?.summary

    return {
      id: resource.id,
      layout:
        resource.type === ResourceType.Collection
          ? ISOMER_USABLE_PAGE_LAYOUTS.Collection // Needed for collectionblock component to fetch the correct collection
          : ISOMER_USABLE_PAGE_LAYOUTS.Content, // Note: We are not using the layout field in our previews
      title: titleOfPage || resource.title,
      summary: summaryOfPage ?? `Pages in ${resource.title}`,
      lastModified: new Date() // TODO: Update this to the updated_at field in DB
        .toISOString(),
      // NOTE: This permalink is unused in the preview
      permalink,
      image: !!indexPage?.thumbnail
        ? { src: indexPage.thumbnail, alt: "" }
        : undefined,
      firstImage,
      children: getSitemapTreeFromArray(
        resources,
        childrenByParent,
        indexPageByParent,
        resource.id,
        `${permalink}/`,
      ),
    }
  })
}

// Construct the sitemap tree given an array of individual sitemap items
export const getSitemapTree = (
  rootResource: ResourceDto,
  resources: ResourceDto[],
): IsomerSitemap => {
  const { childrenByParent, indexPageByParent } =
    indexSitemapResources(resources)
  return {
    id: String(rootResource.id),
    layout: "homepage", // Note: We are not using the layout field in our previews
    title: rootResource.title,
    summary: "", // Note: We are not using the summary field in our previews
    lastModified: new Date() // TODO: Update this to the updated_at field in DB
      .toISOString(),
    // NOTE: This permalink is unused in the preview
    permalink: "/",
    children: getSitemapTreeFromArray(
      resources,
      childrenByParent,
      indexPageByParent,
      null,
      "/",
    ),
  }
}

const NUMBER_OF_CARDS_IN_COLLECTION_BLOCK = 3

export const overwriteCollectionChildrenForCollectionBlock = (
  sitemap: IsomerSitemap,
): IsomerSitemap => {
  // If the current node is a collection, overwrite its children and return
  if (sitemap.layout === ISOMER_USABLE_PAGE_LAYOUTS.Collection) {
    return {
      ...sitemap,
      children: Array.from({ length: NUMBER_OF_CARDS_IN_COLLECTION_BLOCK }).map(
        (_, idx) => ({
          id: `collection-card-${idx}`,
          title: "Article title",
          summary: "Article summary",
          permalink: "/",
          layout: ISOMER_USABLE_PAGE_LAYOUTS.Article,
          lastModified: new Date().toISOString(),
          category: "Category of article",
          ref: "/",
          image: {
            src: `${env.NEXT_PUBLIC_APP_URL}/assets/collectionblock_studio_preview.svg`,
            alt: "Placeholder image for article's thumbnail",
          },
        }),
      ),
    }
  }

  let processedChildren = sitemap.children

  // If the node is not a collection, process its children (if any)
  if (sitemap.children) {
    processedChildren = sitemap.children.map((child) =>
      overwriteCollectionChildrenForCollectionBlock(child),
    )
  }

  // Return the non-collection node with potentially updated children
  return {
    ...sitemap,
    children: processedChildren,
  }
}

export const injectTagMappings = async (
  sitemapTree: IsomerSitemap,
  resource: CollectionItemResourceDto,
): Promise<IsomerSitemap> => {
  // NOTE: if the resource's parent is a collection,
  // we need to inject the tagged property into the returned sitemap
  // as well as the `tagCategories` property on the parent
  const draftBlobOfResource = await getBlobOfResource({
    db,
    resourceId: resource.id,
  })

  const publishedIndexBlob = await getPublishedIndexBlobByParentId({
    db,
    resourceId: resource.parentId,
  })

  const childPageProps = draftBlobOfResource.content.page as
    | ArticlePagePageProps
    | LinkRefPageProps

  const collectionPageProps = publishedIndexBlob.content
    .page as unknown as CollectionPagePageProps

  return _injectTagMappings(
    sitemapTree,
    // NOTE: This cast is abit overkill,
    // but earlier on we validated this item
    // as only being part of a collection,
    // not the exact type so for safety,
    // we cast to all the possible `page` props
    // of a collection item
    childPageProps.tagged,
    childPageProps.dateTagged,
    collectionPageProps.tagCategories,
    resource.id,
    resource.parentId,
  )
}

// NOTE: Private helper method for `injectTagMappings`
const _injectTagMappings = (
  sitemap: IsomerSitemap,
  tagged: ArticlePagePageProps["tagged"],
  dateTagged: ArticlePagePageProps["dateTagged"],
  tagCategories: CollectionPagePageProps["tagCategories"],
  childId: CollectionItemResourceDto["id"],
  collectionId: CollectionItemResourceDto["parentId"],
): IsomerSitemap => {
  // NOTE: If the child id matches,
  // inject the tags
  if (sitemap.id === childId) {
    return { ...sitemap, tagged, dateTagged }
  }

  // NOTE: If the collection id matches,
  // inject tag categories and process the children
  if (
    sitemap.layout === ISOMER_USABLE_PAGE_LAYOUTS.Collection &&
    sitemap.id === collectionId
  ) {
    return {
      ...sitemap,
      collectionPagePageProps: {
        ...sitemap.collectionPagePageProps,
        tagCategories,
      },
      children: sitemap.children?.map((child) =>
        _injectTagMappings(
          child,
          tagged,
          dateTagged,
          tagCategories,
          childId,
          collectionId,
        ),
      ),
    }
  }

  // NOTE: Otherwise, just continue traversing the tree
  // until we hit the collection
  return {
    ...sitemap,
    children: sitemap.children?.map((child) =>
      _injectTagMappings(
        child,
        tagged,
        dateTagged,
        tagCategories,
        childId,
        collectionId,
      ),
    ),
  }
}
