import type { ArrayOptions, Static, TUnion } from "@sinclair/typebox"
import type { SimplifyDeep } from "type-fest"
import type {
  ArticlePagePageProps,
  CollectionPagePageProps,
  ContentPagePageProps,
  DatabasePagePageProps,
  HomePagePageProps,
  LinkRefPageProps,
  NotFoundPagePageProps,
  SearchPagePageProps,
} from "~/types"
import { Type } from "@sinclair/typebox"
import {
  IsomerComplexComponentsMap,
  IsomerNativeComponentsMap,
} from "~/schemas/components"
import { ISOMER_PAGE_LAYOUTS } from "~/types/constants"

import type { AllowedBlockSection } from "./allowedBlocks"
import type { IsomerComponent, IsomerComponentTypes } from "./components"
import type { NotFoundPageMetaProps, SearchPageMetaProps } from "./meta"
import type { IsomerSiteProps } from "./site"
import {
  ADMIN_ONLY_BLOCKS,
  ARTICLE_ALLOWED_BLOCKS,
  CONTENT_ALLOWED_BLOCKS,
  DATABASE_ALLOWED_BLOCKS,
  HOMEPAGE_ALLOWED_BLOCKS,
  INDEX_ALLOWED_BLOCKS,
} from "./allowedBlocks"
import { IsomerComponentsSchemas } from "./components"
import {
  ArticlePageMetaSchema,
  CollectionPageMetaSchema,
  ContentPageMetaSchema,
  DatabasePageMetaSchema,
  HomePageMetaSchema,
  LinkRefMetaSchema,
  SearchPageMetaSchema,
} from "./meta"
import {
  ArticlePagePageSchema,
  CollectionPagePageSchema,
  ContentPagePageSchema,
  DatabasePagePageSchema,
  HomePagePageSchema,
  IndexPagePageSchema,
  LinkRefPageSchema,
  SearchPagePageSchema,
} from "./page"

const getBlockSchema = (type: IsomerComponentTypes) =>
  type === "prose"
    ? Type.Ref(IsomerNativeComponentsMap.prose)
    : IsomerComplexComponentsMap[type]

const getBlocksSchema = (types: IsomerComponentTypes[]) =>
  Type.Union([...new Set([...types, ...ADMIN_ONLY_BLOCKS])].map(getBlockSchema))

const getTypes = (sections: AllowedBlockSection[]) =>
  sections.flatMap((section) => section.types)

// Typed as any block, so code that handles every layout sees one content type.
const getPageContentSchema = (
  sections: AllowedBlockSection[],
  options: ArrayOptions = {},
) =>
  Type.Unsafe<IsomerComponent[]>(
    Type.Array(getBlocksSchema(getTypes(sections)), {
      title: "Page content",
      ...options,
    }),
  )

const CHILDREN_PAGES_BLOCKS: AllowedBlockSection[] = [
  { label: "Auto-link pages", types: ["childrenpages"] },
]

// Studio hides a child pages block instead of removing it, so a page keeps at
// most one.
const ONE_CHILDREN_PAGES_BLOCK: ArrayOptions = {
  contains: Type.Object({ type: Type.Literal("childrenpages") }),
  minContains: 0,
  maxContains: 1,
}

// The hero can only lead the homepage, where Studio pins it.
const HomePageContentSchema = Type.Unsafe<IsomerComponent[]>({
  type: "array",
  title: "Page content",
  items: [getBlocksSchema([...getTypes(HOMEPAGE_ALLOWED_BLOCKS), "hero"])],
  additionalItems: getBlocksSchema(getTypes(HOMEPAGE_ALLOWED_BLOCKS)),
})

const BaseItemSchema = Type.Object({
  version: Type.String({
    description: "The version of the Isomer Next schema to use",
    default: "0.1.0",
  }),
})

export const ArticlePageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Article, {
      default: ISOMER_PAGE_LAYOUTS.Article,
    }),
    meta: Type.Optional(ArticlePageMetaSchema),
    page: ArticlePagePageSchema,
    content: getPageContentSchema(ARTICLE_ALLOWED_BLOCKS),
  },
  {
    title: "Article",
    description:
      "Designed for the perfect reading experience. Use this layout for text-heavy content, such as news, press releases, and speeches",
  },
)

export const CollectionPageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Collection, {
      default: ISOMER_PAGE_LAYOUTS.Collection,
    }),
    meta: Type.Optional(CollectionPageMetaSchema),
    page: CollectionPagePageSchema,
    content: Type.Array(IsomerComponentsSchemas, {
      title: "Page content",
      description:
        "This should be empty for collection pages, make sure to remove any items here.",
      default: [],
      minItems: 0,
      maxItems: 0,
    }),
  },
  {
    title: "Collection",
    description:
      "Use this layout for displaying a list of items, such as events, publications, or news articles.",
  },
)

export const ContentPageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Content, {
      default: ISOMER_PAGE_LAYOUTS.Content,
    }),
    meta: Type.Optional(ContentPageMetaSchema),
    page: ContentPagePageSchema,
    // Folders' index pages can keep this layout, and Studio offers them the
    // child pages block.
    content: getPageContentSchema(
      [...CONTENT_ALLOWED_BLOCKS, ...CHILDREN_PAGES_BLOCKS],
      ONE_CHILDREN_PAGES_BLOCK,
    ),
  },
  {
    title: "Default",
    description: "This is the most basic layout for your content.",
  },
)

export const HomePageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Homepage, {
      default: ISOMER_PAGE_LAYOUTS.Homepage,
    }),
    meta: Type.Optional(HomePageMetaSchema),
    page: HomePagePageSchema,
    content: HomePageContentSchema,
  },
  {
    title: "Homepage",
    description: "This is the main landing page for your site.",
  },
)

export const SearchPageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Search, {
      default: ISOMER_PAGE_LAYOUTS.Search,
    }),
    meta: Type.Optional(SearchPageMetaSchema),
    page: SearchPagePageSchema,
    content: Type.Array(IsomerComponentsSchemas, {
      title: "Page content",
    }),
  },
  {
    title: "Search",
    description: "This is the search page for your site.",
  },
)

export const IndexPageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Index, {
      default: ISOMER_PAGE_LAYOUTS.Index,
    }),
    meta: Type.Optional(ContentPageMetaSchema),
    page: IndexPagePageSchema,
    content: getPageContentSchema(
      INDEX_ALLOWED_BLOCKS,
      ONE_CHILDREN_PAGES_BLOCK,
    ),
  },
  {
    title: "Default",
    description:
      "This is a special type of content page layout that is for index pages.",
  },
)

export const DatabasePageSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Database, {
      default: ISOMER_PAGE_LAYOUTS.Database,
    }),
    meta: Type.Optional(DatabasePageMetaSchema),
    page: DatabasePagePageSchema,
    content: getPageContentSchema(DATABASE_ALLOWED_BLOCKS),
  },
  {
    title: "Database",
    description:
      "This is a special kind of content page that also displays a searchable database of items at the bottom of the page.",
  },
)

export const LinkRefSchema = Type.Object(
  {
    layout: Type.Literal(ISOMER_PAGE_LAYOUTS.Link, {
      default: ISOMER_PAGE_LAYOUTS.Link,
    }),
    meta: Type.Optional(LinkRefMetaSchema),
    page: LinkRefPageSchema,
    content: Type.Array(IsomerComponentsSchemas, {
      title: "Page content",
      description:
        "This should be empty for link pages, make sure to remove any items here.",
      default: [],
      minItems: 0,
      maxItems: 0,
    }),
  },
  {
    title: "Link Reference",
    description:
      "This is a layout used exclusively within collections. Use this layout if you want to link to an external page from within a Collection page.",
  },
)

const PageLayoutSchemas = [
  ArticlePageSchema,
  CollectionPageSchema,
  ContentPageSchema,
  DatabasePageSchema,
  HomePageSchema,
  SearchPageSchema,
  IndexPageSchema,
  LinkRefSchema,
]

export const IsomerPageSchema = Type.Intersect([
  BaseItemSchema,
  // The discriminator makes Ajv check a page against its own layout only, and
  // fill that layout's defaults; under anyOf it would do neither.
  Type.Unsafe<Static<TUnion<typeof PageLayoutSchemas>>>({
    type: "object",
    required: ["layout"],
    discriminator: { propertyName: "layout" },
    oneOf: PageLayoutSchemas,
  }),
])

export type IsomerSchema = SimplifyDeep<Static<typeof IsomerPageSchema>>

// These props are required by the render engine, but are not enforced by the
// JSON schema, as the data should be provided by the template directly
interface BasePageAdditionalProps {
  site: IsomerSiteProps
}

export interface NotFoundPageSchemaType extends BasePageAdditionalProps {
  layout: typeof ISOMER_PAGE_LAYOUTS.NotFound
  meta?: NotFoundPageMetaProps
  page: NotFoundPagePageProps
}

export interface SearchPageSchemaType extends BasePageAdditionalProps {
  layout: typeof ISOMER_PAGE_LAYOUTS.Search
  meta?: SearchPageMetaProps
  page: SearchPagePageProps
}

export type ArticlePageSchemaType = Static<typeof ArticlePageSchema> &
  BasePageAdditionalProps & {
    page: ArticlePagePageProps
  }
export type CollectionPageSchemaType = Static<typeof CollectionPageSchema> &
  BasePageAdditionalProps & {
    page: CollectionPagePageProps
  }
export type ContentPageSchemaType = Static<typeof ContentPageSchema> &
  BasePageAdditionalProps & {
    page: ContentPagePageProps
  }
export type DatabasePageSchemaType = Static<typeof DatabasePageSchema> &
  BasePageAdditionalProps & {
    page: DatabasePagePageProps
  }
export type HomePageSchemaType = Static<typeof HomePageSchema> &
  BasePageAdditionalProps & {
    page: HomePagePageProps
  }

export type IndexPageSchemaType = Static<typeof IndexPageSchema> &
  BasePageAdditionalProps & {
    page: ContentPagePageProps
  }
export type LinkRefSchemaType = Static<typeof LinkRefSchema> &
  BasePageAdditionalProps & {
    page: LinkRefPageProps
  }

export type IsomerPageSchemaType =
  | ArticlePageSchemaType
  | CollectionPageSchemaType
  | ContentPageSchemaType
  | DatabasePageSchemaType
  | HomePageSchemaType
  | IndexPageSchemaType
  | NotFoundPageSchemaType
  | SearchPageSchemaType
  | LinkRefSchemaType

export type IsomerPageLayoutType = IsomerPageSchemaType["layout"]
