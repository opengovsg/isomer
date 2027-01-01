import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { DelayMode } from "msw"
import type { getPageById } from "~/server/modules/resource/resource.service"
import type { RouterOutput } from "~/utils/trpc"
import {
  DEFAULT_DATE_FILTER_STATUS_LABELS,
  DEFAULT_TAG_CATEGORY_DISPLAY,
  TAG_CATEGORY_TYPE,
} from "@opengovsg/isomer-components"
import { TRPCError } from "@trpc/server"
import { delay } from "msw"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { trpcMsw } from "../mockTrpc"

const getRootPageQuery = (wait?: DelayMode | number) => {
  return trpcMsw.page.getRootPage.query(async () => {
    if (wait !== undefined) {
      await delay(wait)
    }
    return {
      title: "A mock page",
      id: "1",
      draftBlobId: "1",
      publishedVersionId: null,
      scheduledAt: null,
      scheduledAction: null,
      lastPublishedAt: null,
    }
  })
}
export const DEFAULT_PAGE_ITEMS: RouterOutput["resource"]["listWithoutRoot"]["items"] =
  [
    {
      id: "1",
      permalink: "newsroom",
      title: "Press Releases",
      publishedVersionId: null,
      draftBlobId: null,
      type: "Collection",
      parentId: null,
      updatedAt: new Date("2024-09-12T07:00:00.000Z"),
      scheduledAt: null,
      scheduledAction: null,
      lastPublishedAt: null,
      liveStatus: "notLive",
    },
    {
      id: "4",
      permalink: "test-page-1",
      title: "Test page 1",
      publishedVersionId: null,
      draftBlobId: "3",
      type: "Page",
      parentId: null,
      updatedAt: new Date("2024-09-12T07:00:10.000Z"),
      scheduledAt: null,
      scheduledAction: null,
      lastPublishedAt: null,
      liveStatus: "notLive",
    },
    {
      id: "5",
      permalink: "test-page-2",
      title: "Test page 2",
      publishedVersionId: null,
      draftBlobId: "4",
      type: "Page",
      parentId: null,
      updatedAt: new Date("2024-09-12T07:00:20.000Z"),
      scheduledAt: null,
      scheduledAction: null,
      lastPublishedAt: null,
      liveStatus: "notLive",
    },
    {
      id: "6",
      permalink: "folder",
      title: "Test folder 1",
      publishedVersionId: null,
      draftBlobId: null,
      type: "Folder",
      parentId: null,
      updatedAt: new Date("2024-09-12T07:00:30.000Z"),
      scheduledAt: null,
      scheduledAction: null,
      lastPublishedAt: null,
      liveStatus: "notLive",
    },
  ]

const pageListQuery = (wait?: DelayMode | number) => {
  return trpcMsw.resource.listWithoutRoot.query(async () => {
    if (wait !== undefined) {
      await delay(wait)
    }
    return { items: DEFAULT_PAGE_ITEMS, totalCount: DEFAULT_PAGE_ITEMS.length }
  })
}

export const pageHandlers = {
  createPage: {
    default: () => trpcMsw.page.createPage.mutation(() => ({ pageId: "1" })),
    conflict: () =>
      trpcMsw.page.createPage.mutation(() => {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A resource with the same permalink already exists",
        })
      }),
  },
  getCategories: {
    default: () => {
      return trpcMsw.page.getCategories.query(() => {
        return {
          categories: ["Category 1", "Category 2", "Category 3"],
        }
      })
    },
  },
  getCollectionTags: {
    default: () => {
      return trpcMsw.collection.getCollectionTags.query(() => {
        return [
          {
            label: "Topic",
            id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
            display: DEFAULT_TAG_CATEGORY_DISPLAY,
            options: [
              {
                label: "Technology",
                id: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
              },
              { label: "Science", id: "6ba7b811-9dad-11d1-80b4-00c04fd430c8" },
              { label: "Health", id: "6ba7b812-9dad-11d1-80b4-00c04fd430c8" },
            ],
          },
          {
            label: "Empty Category",
            id: "123e4567-e89b-12d3-a456-426614174000",
            display: DEFAULT_TAG_CATEGORY_DISPLAY,
            options: [],
          },
          {
            label: "Industries",
            id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            display: DEFAULT_TAG_CATEGORY_DISPLAY,
            options: [
              {
                label: "Agriculture & Food",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
              },
              {
                label: "Automotive",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12",
              },
              {
                label: "Banking & Finance",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13",
              },
              {
                label: "Biotechnology",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14",
              },
              {
                label: "Construction",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a15",
              },
              { label: "Defense", id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a16" },
              {
                label: "Education",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a17",
              },
              {
                label: "Electronics",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a18",
              },
              {
                label: "Energy & Utilities",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a19",
              },
              {
                label: "Entertainment",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1a",
              },
              {
                label: "Healthcare",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1b",
              },
              {
                label: "Hospitality & Tourism",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1c",
              },
              {
                label: "Information Technology",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1d",
              },
              {
                label: "Insurance",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1e",
              },
              {
                label: "Legal Services",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a1f",
              },
              {
                label: "Logistics & Transportation",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a20",
              },
              {
                label: "Manufacturing",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a21",
              },
              { label: "Maritime", id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22" },
              {
                label: "Media & Communications",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a23",
              },
              {
                label: "Pharmaceuticals",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a24",
              },
              {
                label: "Real Estate",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a25",
              },
              {
                label: "Retail & Commerce",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a26",
              },
              {
                label: "Telecommunications",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a27",
              },
              {
                label: "Textiles & Apparel",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a28",
              },
              {
                label:
                  "This is a random industry that has a very long text and might overflow. what do we do with this industry? i don't know",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a29",
              },
            ],
          },
        ]
      })
    },
    empty: () => {
      return trpcMsw.collection.getCollectionTags.query(() => {
        return []
      })
    },
    withRequired: () => {
      return trpcMsw.collection.getCollectionTags.query(() => {
        return [
          {
            label: "Topic",
            id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
            isRequired: true,
            display: DEFAULT_TAG_CATEGORY_DISPLAY,
            options: [
              {
                label: "Technology",
                id: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
              },
              { label: "Science", id: "6ba7b811-9dad-11d1-80b4-00c04fd430c8" },
            ],
          },
          {
            label: "Industry",
            id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
            isRequired: false,
            display: DEFAULT_TAG_CATEGORY_DISPLAY,
            options: [
              {
                label: "Agriculture & Food",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
              },
              {
                label: "Automotive",
                id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12",
              },
            ],
          },
        ]
      })
    },
    withDateFilter: () => {
      return trpcMsw.collection.getCollectionTags.query(() => {
        return [
          {
            label: "Event date",
            id: "f47ac10b-58cc-4372-a567-0e02b2c3d480",
            type: TAG_CATEGORY_TYPE.Date,
            isRequired: true,
            statusLabels: DEFAULT_DATE_FILTER_STATUS_LABELS,
          },
        ]
      })
    },
  },
  updateSettings: {
    collection: () => {
      return trpcMsw.page.updateSettings.mutation(() => {
        return {
          id: "1",
          title: "Press Releases",
          permalink: "/collection/page",
          draftBlobId: "1",
          type: ResourceType.CollectionPage,
        }
      })
    },
  },
  updateMeta: {
    default: (onSave?: (meta: string) => void | Promise<void>) =>
      trpcMsw.page.updateMeta.mutation(async ({ input }) => {
        await onSave?.(input.meta)
      }),
  },
  updatePageBlob: {
    default: () => {
      return trpcMsw.page.updatePageBlob.mutation(() => {
        return {
          siteId: 1,
          pageId: 1,
          content: {
            page: {
              date: "04/01/2024",
              title: "Mock story book page",
              category: "I love stories",
              permalink: "/debug",
              lastModified: "2025-02-05T03:22:09.593Z",
              articlePageHeader: {
                summary: "",
              },
            },
            layout: "article",
            content: [
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    attrs: {
                      dir: null,
                    },
                  },
                ],
              },
            ],
            version: "0.1.0",
          },
        }
      })
    },
  },
  countWithoutRoot: {
    default: () =>
      trpcMsw.resource.countWithoutRoot.query(() => {
        return DEFAULT_PAGE_ITEMS.length
      }),
  },
  listWithoutRoot: {
    default: pageListQuery,
    loading: () => pageListQuery("infinite"),
  },
  getRootPage: {
    default: getRootPageQuery,
    loading: () => getRootPageQuery("infinite"),
  },
  readPageAndBlob: {
    homepage: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          type: "RootPage",
          permalink: "home",
          title: "Home",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          navbar: {
            id: 1,
            siteId: 1,
            content: {
              items: [
                {
                  url: "/item-one",
                  name: "Expandable nav item",
                  items: [
                    {
                      url: "/item-one/pa-network-one",
                      name: "PA's network one",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-two",
                      name: "PA's network two",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-three",
                      name: "PA's network three",
                    },
                    {
                      url: "/item-one/pa-network-four",
                      name: "PA's network four",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-five",
                      name: "PA's network five",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-six",
                      name: "PA's network six",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                  ],
                },
              ],
            },
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: { title: "Home" },
            layout: "homepage",
            content: [
              {
                type: "hero",
                title: "Ministry of Trade and Industry",
                variant: "gradient",
                subtitle:
                  "A leading global city of enterprise and talent, a vibrant nation of innovation and opportunity",
                buttonUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                buttonLabel: "Main CTA",
                backgroundUrl: "/hero-banner.png",
                secondaryButtonUrl:
                  "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                secondaryButtonLabel: "Sub CTA",
              },
              {
                type: "keystatistics",
                title: "Irrationality in numbers",
                statistics: [
                  {
                    label:
                      "Average all nighters pulled in a typical calendar month",
                    value: "3",
                  },
                  {
                    label: "Growth in tasks assigned Q4 2024 (YoY)",
                    value: "+12.2%",
                  },
                  {
                    label: "Creative blocks met per single evening",
                    value: "89",
                  },
                  { label: "Number of lies in this stat block", value: "4.0" },
                ],
              },
              {
                type: "infobar",
                title: "This is an infobar",
                description:
                  "This is the description that goes into the Infobar section",
              },
              {
                type: "infopic",
                title: "This is an infopic",
                imageSrc: "https://placehold.co/600x400",
              },
              {
                type: "infocards",
                title: "This is an infocards block",
                variant: "cardsWithoutImages",
                cards: [],
              },
              {
                type: "infocols",
                title: "This is an infocols block",
                infoBoxes: [],
              },
            ],
            version: "0.1.0",
          },
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    // extraBlocks are added after the default blocks, so a story can show a
    // block the default page does not have.
    content: (extraBlocks: IsomerComponent[] = []) => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          permalink: "page-title-here",
          title: "Content page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          navbar: {
            id: 1,
            siteId: 1,
            content: {
              items: [
                {
                  url: "/item-one",
                  name: "Expandable nav item",
                  items: [
                    {
                      url: "/item-one/pa-network-one",
                      name: "PA's network one",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-two",
                      name: "PA's network two",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-three",
                      name: "PA's network three",
                    },
                    {
                      url: "/item-one/pa-network-four",
                      name: "PA's network four",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-five",
                      name: "PA's network five",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-six",
                      name: "PA's network six",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                  ],
                },
              ],
            },
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              title: "Page title here",
              permalink: "page-title-here",
              lastModified:
                "Wed Sep 11 2024 16:32:44 GMT+0800 (Singapore Standard Time)",
              contentPageHeader: { summary: "" },
            },
            layout: "content",
            content: [
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    content: [{ text: "This is a prose block", type: "text" }],
                  },
                ],
              },
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        text: "Thisisaproseblockthathasnospacesandshouldautomaticallytruncatetopreventoverflow",
                        type: "text",
                      },
                    ],
                  },
                ],
              },
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    content: [],
                  },
                ],
              },
              {
                type: "image",
                src: "https://placehold.co/600x400",
                alt: "This is an image",
              },
              {
                type: "callout",
                content: {
                  type: "prose",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { text: "This is a callout block", type: "text" },
                      ],
                    },
                  ],
                },
              },
              {
                type: "callout",
                content: {
                  type: "prose",
                  content: [
                    {
                      type: "paragraph",
                      content: [],
                    },
                  ],
                },
              },
              {
                type: "contentpic",
                content: {
                  type: "prose",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { text: "This is a contentpic block", type: "text" },
                      ],
                    },
                  ],
                },
              },
              {
                type: "contentpic",
                content: {
                  type: "prose",
                  content: [],
                },
                imageSrc: "https://placehold.co/600x400",
              },
              {
                type: "infocards",
                title: "This is an infocards block",
                variant: "cardsWithoutImages",
                cards: [],
              },
              {
                type: "accordion",
                summary: "This is an accordion block",
                details: {
                  type: "prose",
                  content: [],
                },
              },
              {
                type: "infocols",
                title: "This is an infocols block",
                infoBoxes: [],
              },
              {
                type: "map",
                title: "Singapore region",
                url: "https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d127639.0647119137!2d103.79481771806647!3d1.343949056391766!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2ssg!4v1731681854346!5m2!1sen!2ssg",
              },
              {
                type: "video",
                title: "Rick Astley - Never Gonna Give You Up",
                url: "https://www.youtube.com/embed/dQw4w9WgXcQ?si=ggGGn4uvFWAIelWD",
              },
              ...extraBlocks,
            ],
            version: "0.1.0",
          },
          type: "Page",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    article: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Article page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "article-layout",
          navbar: {
            id: 1,
            siteId: 1,
            content: {
              items: [
                {
                  url: "/item-one",
                  name: "Expandable nav item",
                  items: [
                    {
                      url: "/item-one/pa-network-one",
                      name: "PA's network one",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-two",
                      name: "PA's network two",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-three",
                      name: "PA's network three",
                    },
                    {
                      url: "/item-one/pa-network-four",
                      name: "PA's network four",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-five",
                      name: "PA's network five",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-six",
                      name: "PA's network six",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                  ],
                },
              ],
            },
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              date: "11-09-2024",
              title: "article layout",
              category: "Feature Articles",
              articlePageHeader: { summary: "" },
            },
            layout: "article",
            content: [
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    content: [{ text: "This is a prose block", type: "text" }],
                  },
                ],
              },
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    content: [],
                  },
                ],
              },
              {
                type: "prose",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        text: "Thisisaproseblockthathasnospacesandshouldautomaticallytruncatetopreventoverflow",
                        type: "text",
                      },
                    ],
                  },
                ],
              },
              {
                type: "image",
                src: "https://placehold.co/600x400",
                alt: "This is an image",
              },
              {
                type: "callout",
                content: {
                  type: "prose",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { text: "This is a callout block", type: "text" },
                      ],
                    },
                  ],
                },
              },
              {
                type: "callout",
                content: {
                  type: "prose",
                  content: [
                    {
                      type: "paragraph",
                      content: [],
                    },
                  ],
                },
              },
            ],
            version: "0.1.0",
          },
          type: "Page",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    index: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Index page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "_index",
          navbar: {
            id: 1,
            siteId: 1,
            content: [
              {
                url: "/item-one",
                name: "Expandable nav item",
                items: [
                  {
                    url: "/item-one/pa-network-one",
                    name: "PA's network one",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-two",
                    name: "PA's network two",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-three",
                    name: "PA's network three",
                  },
                  {
                    url: "/item-one/pa-network-four",
                    name: "PA's network four",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-five",
                    name: "PA's network five",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-six",
                    name: "PA's network six",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                ],
              },
            ],
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              date: "11-09-2024",
              title: "article layout",
              category: "Feature Articles",
              articlePageHeader: { summary: "" },
            },
            layout: "index",
            content: [
              {
                type: "childrenpages",
                variant: "boxes",
                showSummary: false,
                showThumbnail: true,
                imageFit: "contain",
                childrenPagesOrdering: ["5", "4"],
              },
            ],
            version: "0.1.0",
          },
          type: "IndexPage",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    indexWithoutChildrenPages: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Index page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "_index",
          navbar: {
            id: 1,
            siteId: 1,
            content: [
              {
                url: "/item-one",
                name: "Expandable nav item",
                items: [
                  {
                    url: "/item-one/pa-network-one",
                    name: "PA's network one",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-two",
                    name: "PA's network two",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-three",
                    name: "PA's network three",
                  },
                  {
                    url: "/item-one/pa-network-four",
                    name: "PA's network four",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-five",
                    name: "PA's network five",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-six",
                    name: "PA's network six",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                ],
              },
            ],
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              date: "11-09-2024",
              title: "article layout",
              category: "Feature Articles",
              articlePageHeader: { summary: "" },
            },
            layout: "index",
            content: [],
            version: "0.1.0",
          },
          type: "IndexPage",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    collection: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Index page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "_index",
          navbar: {
            id: 1,
            siteId: 1,
            content: [
              {
                url: "/item-one",
                name: "Expandable nav item",
                items: [
                  {
                    url: "/item-one/pa-network-one",
                    name: "PA's network one",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-two",
                    name: "PA's network two",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-three",
                    name: "PA's network three",
                  },
                  {
                    url: "/item-one/pa-network-four",
                    name: "PA's network four",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-five",
                    name: "PA's network five",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-six",
                    name: "PA's network six",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                ],
              },
            ],
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              date: "11-09-2024",
              title: "article layout",
              category: "Feature Articles",
              subtitle: "This is a subtitle for the collection page",
            },
            layout: "collection",
            content: [],
            version: "0.1.0",
          },
          type: "IndexPage",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    collectionWithManyFilterOptions: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Index page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "_index",
          navbar: { id: 1, siteId: 1, content: [] },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              date: "11-09-2024",
              title: "article layout",
              category: "Feature Articles",
              subtitle: "This is a subtitle for the collection page",
              tagCategories: [
                {
                  id: "a1b2c3d4-0000-4000-8000-000000000001",
                  label: "Test filter",
                  isRequired: false,
                  options: Array.from({ length: 101 }, (_, i) => ({
                    id: `a1b2c3d4-0001-4000-8000-${String(i + 1).padStart(12, "0")}`,
                    label: `Option ${i + 1}`,
                  })),
                },
              ],
            },
            layout: "collection",
            content: [],
            version: "0.1.0",
          },
          type: "IndexPage",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    customIndex: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Index page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "_index",
          navbar: {
            id: 1,
            siteId: 1,
            content: [
              {
                url: "/item-one",
                name: "Expandable nav item",
                items: [
                  {
                    url: "/item-one/pa-network-one",
                    name: "PA's network one",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-two",
                    name: "PA's network two",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                  {
                    url: "/item-one/pa-network-three",
                    name: "PA's network three",
                  },
                  {
                    url: "/item-one/pa-network-four",
                    name: "PA's network four",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-five",
                    name: "PA's network five",
                    description:
                      "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                  },
                  {
                    url: "/item-one/pa-network-six",
                    name: "PA's network six",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                ],
              },
            ],
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              date: "11-09-2024",
              title: "article layout",
              category: "Feature Articles",
              articlePageHeader: { summary: "" },
            },
            childpages: {
              layout: "boxes",
              summary: false,
              thumbnail: false,
            },
            layout: "content",
            content: [],
            version: "0.1.0",
          },
          type: "IndexPage",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    indexWithInfocards: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          title: "Index page",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          permalink: "_index",
          navbar: {
            id: 1,
            siteId: 1,
            content: [
              {
                url: "/item-one",
                name: "Expandable nav item",
                items: [
                  {
                    url: "/item-one/pa-network-one",
                    name: "PA's network one",
                    description:
                      "Click here and brace yourself for mild disappointment.",
                  },
                ],
              },
            ],
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              title: "Index page with infocards",
            },
            childpages: {
              layout: "boxes",
              summary: false,
              thumbnail: false,
            },
            layout: "content",
            content: [
              {
                type: "infocards",
                title: "Info cards block",
                variant: "cardsWithImages",
                cards: [
                  {
                    title: "First card",
                    description: "Description for first card",
                    imageUrl: "https://placehold.co/600x400",
                    imageAlt: "Placeholder image for first card",
                  },
                  {
                    title: "Second card",
                    description: "Description for second card",
                    imageUrl: "https://placehold.co/600x400",
                    imageAlt: "Placeholder image for second card",
                  },
                ],
              },
            ],
            version: "0.1.0",
          },
          type: "IndexPage",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
    database: () => {
      // @ts-expect-error incomplete types
      return trpcMsw.page.readPageAndBlob.query(() => {
        return {
          permalink: "database-layout",
          title: "Database layout",
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          navbar: {
            id: 1,
            siteId: 1,
            content: {
              items: [
                {
                  url: "/item-one",
                  name: "Expandable nav item",
                  items: [
                    {
                      url: "/item-one/pa-network-one",
                      name: "PA's network one",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-two",
                      name: "PA's network two",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                    {
                      url: "/item-one/pa-network-three",
                      name: "PA's network three",
                    },
                    {
                      url: "/item-one/pa-network-four",
                      name: "PA's network four",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-five",
                      name: "PA's network five",
                      description:
                        "Click here and brace yourself for mild disappointment. This one has a pretty long one",
                    },
                    {
                      url: "/item-one/pa-network-six",
                      name: "PA's network six",
                      description:
                        "Click here and brace yourself for mild disappointment.",
                    },
                  ],
                },
              ],
            },
          },
          footer: {
            id: 1,
            siteId: 1,
            content: {
              siteNavItems: [
                { url: "/about", title: "About us" },
                { url: "/partners", title: "Our partners" },
                {
                  url: "/grants-and-programmes",
                  title: "Grants and programmes",
                },
                { url: "/contact-us", title: "Contact us" },
                { url: "/something-else", title: "Something else" },
                { url: "/resources", title: "Resources" },
              ],
              contactUsLink: "/contact-us",
              termsOfUseLink: "/terms-of-use",
              feedbackFormLink: "https://www.form.gov.sg",
              privacyStatementLink: "/privacy",
            },
          },
          content: {
            page: {
              title: "Page title here",
              permalink: "database-layout",
              lastModified:
                "Wed Sep 11 2024 16:32:44 GMT+0800 (Singapore Standard Time)",
              contentPageHeader: { summary: "" },
              database: {
                dataSource: {
                  type: "dgs",
                  resourceId: "d_3c55210de27fcccda2ed0c63fdd2b352", // hardcoded
                },
              },
            },
            layout: "database",
            content: [
              {
                type: "prose",
                content: [
                  {
                    type: "heading",
                    attrs: {
                      level: 2,
                    },
                    content: [
                      {
                        type: "text",
                        marks: [],
                        text: "How to use this layout",
                      },
                    ],
                  },
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        marks: [],
                        text: "Link a dataset you own from Data.gov.sg in the Data table block below. Users can search through large datasets without having to leave your website.",
                      },
                    ],
                  },
                ],
              },
            ],
            version: "0.1.0",
          },
          type: "Page",
          theme: "isomer-next",
          url: "https://www.isomer.gov.sg",
          logoUrl: "",
          siteName: "MTI",
          isGovernment: true,
        }
      })
    },
  },
  readPage: {
    homepage: (
      overrides: Partial<Awaited<ReturnType<typeof getPageById>>> = {},
    ) => {
      return trpcMsw.page.readPage.query(() => {
        return {
          id: "1",
          title: "Home",
          permalink: "",
          siteId: 1,
          parentId: null,
          publishedVersionId: null,
          draftBlobId: "1",
          type: "RootPage",
          state: "Draft",
          scheduledAt: null,
          scheduledBy: null,
          scheduledAction: null,
          lastPublishedAt: null,
          createdAt: new Date("2024-09-12T07:00:00.000Z"),
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          ...overrides,
        }
      })
    },
    content: (
      overrides: Partial<Awaited<ReturnType<typeof getPageById>>> = {},
    ) => {
      return trpcMsw.page.readPage.query(() => {
        return {
          id: "3",
          title: "Page title here",
          permalink: "page-title-here",
          siteId: 1,
          parentId: null,
          publishedVersionId: null,
          draftBlobId: "2",
          type: "Page",
          state: "Draft",
          scheduledAt: null,
          scheduledBy: null,
          scheduledAction: null,
          lastPublishedAt: null,
          createdAt: new Date("2024-09-12T07:00:00.000Z"),
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          ...overrides,
        }
      })
    },
    article: (
      overrides: Partial<Awaited<ReturnType<typeof getPageById>>> = {},
    ) => {
      return trpcMsw.page.readPage.query(() => {
        return {
          id: "4",
          title: "article layout",
          permalink: "article-layout",
          siteId: 1,
          parentId: null,
          publishedVersionId: null,
          draftBlobId: "3",
          type: "Page",
          state: "Draft",
          scheduledAt: null,
          scheduledBy: null,
          scheduledAction: null,
          lastPublishedAt: null,
          createdAt: new Date("2024-09-12T07:00:00.000Z"),
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          ...overrides,
        }
      })
    },
    index: (
      overrides: Partial<Awaited<ReturnType<typeof getPageById>>> = {},
    ) => {
      return trpcMsw.page.readPage.query(() => {
        return {
          id: "4",
          title: "index layout",
          permalink: "_index",
          siteId: 1,
          parentId: "2",
          publishedVersionId: null,
          draftBlobId: "3",
          type: "IndexPage",
          state: "Draft",
          scheduledAt: null,
          scheduledBy: null,
          scheduledAction: null,
          lastPublishedAt: null,
          createdAt: new Date("2024-09-12T07:00:00.000Z"),
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          ...overrides,
        }
      })
    },
    database: (
      overrides: Partial<Awaited<ReturnType<typeof getPageById>>> = {},
    ) => {
      return trpcMsw.page.readPage.query(() => {
        return {
          id: "4",
          title: "Page title here",
          permalink: "page-title-here",
          siteId: 1,
          parentId: null,
          publishedVersionId: null,
          draftBlobId: "2",
          type: "Page",
          state: "Draft",
          scheduledAt: null,
          scheduledBy: null,
          scheduledAction: null,
          lastPublishedAt: null,
          createdAt: new Date("2024-09-12T07:00:00.000Z"),
          updatedAt: new Date("2024-09-12T07:00:00.000Z"),
          ...overrides,
        }
      })
    },
  },
  getFullPermalink: {
    homepage: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "/"
      }),
    content: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "/page-title-here"
      }),
    article: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "/article-layout"
      }),
    collection: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "/collection"
      }),
    nestedCollectionLink: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "/resources/circulars/my-link"
      }),
    index: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "parent"
      }),
    database: () =>
      trpcMsw.page.getFullPermalink.query(() => {
        return "/database-layout"
      }),
  },
  getPrefill: {
    default: () =>
      trpcMsw.page.getPrefill.query(() => {
        return {
          title: "Page 1",
          description: "This is a description for Page 1",
          thumbnail:
            "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
          thumbnailAlt: "Mountain landscape with snow peaks",
        }
      }),
  },
  getPermalinkTree: {
    root: () =>
      trpcMsw.page.getPermalinkTree.query(() => {
        return [""]
      }),
    withParent: () =>
      trpcMsw.page.getPermalinkTree.query(() => {
        return ["newsroom", "collection-page"]
      }),
    withGrandParent: () =>
      trpcMsw.page.getPermalinkTree.query(() => {
        return ["newsroom", "collection-page", "sub-collection-page"]
      }),
  },
  unpublishPage: {
    default: () => {
      return trpcMsw.page.unpublishPage.mutation(() => {
        return undefined
      })
    },
    loading: () => {
      return trpcMsw.page.unpublishPage.mutation(() => {
        return new Promise(() => {
          // Never resolve to simulate infinite loading
        })
      })
    },
    error: () => {
      return trpcMsw.page.unpublishPage.mutation(() => {
        throw new Error("Failed to unpublish page")
      })
    },
  },
  scheduleUnpublish: {
    default: () => {
      return trpcMsw.page.scheduleUnpublish.mutation(() => {
        return undefined
      })
    },
    error: () => {
      return trpcMsw.page.scheduleUnpublish.mutation(() => {
        throw new Error("Failed to schedule unpublish")
      })
    },
  },
}
