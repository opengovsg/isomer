import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, waitFor, within } from "storybook/test"
import { generateDgsUrl } from "~/hooks/useDgsData/generateDgsUrl"
import { generateSiteConfig } from "~/stories/helpers"

import { withArgosModes } from "@isomer/storybook-config"

import { ContentLayout } from "./Content"

const meta: Meta<typeof ContentLayout> = {
  title: "Next/Layouts/Content",
  component: ContentLayout,
  argTypes: {},
  tags: ["!autodocs"],
  parameters: {
    layout: "fullscreen",
    argos: withArgosModes(["mobile", "tablet", "desktop"]),
    themes: {
      themeOverride: "Isomer Next",
    },
  },
}
export default meta
type Story = StoryObj<typeof ContentLayout>

export const Default: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title:
              "Parent page with a very long title that will likely cause an overflow",
            permalink: "/parent",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title:
                  "Irrationality this should have a long long long long long long long title that wraps to the max width of the content header, and its' breadcrumb truncates, but ideally should not be this long",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title:
                  "Sibling with a long title that will likely cause an overflow",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "8",
                title:
                  "IrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationality",
                permalink: "/parent/rationality2",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "9",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "10",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "11",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "12",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "13",
                title: "Irrationality3",
                permalink: "/parent/rationality3",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "14",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "15",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "16",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "17",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "18",
                title: "Irrationality4",
                permalink: "/parent/rationality4",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "19",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "20",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "21",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "22",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "23",
                title: "Irrationality5",
                permalink: "/parent/rationality5",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "24",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "25",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "26",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "27",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "28",
                title: "Irrationality6",
                permalink: "/parent/rationality6",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "29",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "30",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "31",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "32",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "33",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/parent/rationality",
      lastModified: "2024-05-02T14:12:57.160Z",
      title:
        "Irrationality this should have a long long long long long long long title that wraps to the max width of the content header, and its' breadcrumb truncates, but ideally should not be this long",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 2,
            },
            content: [
              {
                type: "text",
                text: "What does the Irrationality Principle support?",
              },
            ],
          },
        ],
      },
      {
        type: "callout",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "As of December 1, 2024, the scheme is being reviewed for new criteria in 2025. To view the new criteria please refer to ",
                },
                {
                  type: "text",
                  text: "New Idea Scheme Proposal",
                  marks: [{ type: "link", attrs: { href: "/faq" } }],
                },
                {
                  type: "text",
                  text: " while it is being updated.",
                },
              ],
            },
          ],
        },
      },
      {
        type: "callout",
        variant: "urgent",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Applications close on 31 December 2024. Submissions received after this date will not be considered.",
                },
              ],
            },
          ],
        },
      },
      {
        type: "callout",
        variant: "information",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Processing of proposals typically takes 6 to 8 weeks. You will be notified of the outcome via email.",
                },
              ],
            },
          ],
        },
      },
      {
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                  {
                    type: "unorderedList",
                    content: [
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                type: "text",
                                text: "Like this, you might have a list of equipments to bring to the luncheon",
                              },
                            ],
                          },
                          {
                            type: "unorderedList",
                            content: [
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [
                                      { type: "text", text: "Luncheon meat" },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "Spam" }],
                                  },
                                  {
                                    type: "unorderedList",
                                    content: [
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "Another level below",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "This is very deep",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "hello" }],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [{ type: "text", text: "Back out again" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section2",
              level: 2,
            },
            content: [
              { type: "text", text: "Checklist for sheer irrationality" },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 3,
            },
            content: [{ type: "text", text: "If you are a small business" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Your business must have:" }],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "(Suitable for those interested in the interdisciplinary study of cognitive science and psychology.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Practical applications of rationality in daily life are elucidated by Pinker, offering actionable insights for better decision-making. (Beneficial for individuals seeking practical strategies to improve their decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "table",
            attrs: {
              caption: "A table of IIA countries (2024)",
            },
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Countries" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          { type: "text", text: "Date of Entry into Force" },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "IIA Text" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some numbers" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Remarks" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "ASEAN" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "2 Aug 1998" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (3.2 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: {
                                  href: "https://www.asean.org/asean/asean-agreements-on-investment/",
                                },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN IGA was terminated when ",
                          },
                          {
                            type: "text",
                            text: "ACIA",
                            marks: [
                              {
                                type: "link",
                                attrs: {
                                  href: "https://www.asean.org/asean/asean-agreements-on-investment/",
                                },
                              },
                            ],
                          },
                          {
                            type: "text",
                            text: " entered into force on 29 Mar 2012.",
                          },
                        ],
                      },
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN Member States are parties to the following FTAs with Investment chapters (which also contain provisions on investment promotion):",
                          },
                        ],
                      },
                      {
                        type: "unorderedList",
                        content: [
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AANZFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "ACFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AKFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AIFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Bahrain" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "8 Dec 2004" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN IGA was terminated when ",
                          },
                          {
                            type: "text",
                            text: "ACIA",
                            marks: [
                              {
                                type: "link",
                                attrs: {
                                  href: "https://www.asean.org/asean/asean-agreements-on-investment/",
                                },
                              },
                            ],
                          },
                          {
                            type: "text",
                            text: " entered into force on 29 Mar 2012.",
                          },
                        ],
                      },
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN Member States are parties to the following FTAs with Investment chapters (which also contain provisions on investment promotion):",
                          },
                        ],
                      },
                      {
                        type: "orderedList",
                        content: [
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AANZFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "ACFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AKFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AIFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Bangladesh" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "19 Nov 2004" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Belarus" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "13 Jan 2001" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          { type: "text", text: "Belgium and Luxembourg" },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "27 Nov 1980" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "List item directly below a table",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      { type: "text", text: "Second item to show the rhythm" },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "This is yet another paragraph" }],
          },
          {
            type: "heading",
            attrs: {
              id: "section3",
              level: 4,
            },
            content: [{ type: "text", text: "But then, if you are listed" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "In the realm of human cognition, irrationality often reigns supreme, defying the logic that ostensibly governs our decisions and actions. It manifests in myriad ways, from the subtle biases that influence our perceptions to the outright contradictions that confound our rational minds. We find ourselves ensnared in cognitive dissonance, grappling with conflicting beliefs and emotions that lead us astray from the path of reason. Despite our best intentions, we succumb to the allure of irrationality, surrendering to the whims of impulse and emotion. Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
        ],
      },
      {
        type: "image",
        src: "https://images.unsplash.com/photo-1527436826045-8805c615a6df?w=1280",
        alt: "Two rhinos. A rhino is peacefully grazing on grass in a field in front of the other rhino.",
        caption: "An image directly followed by a list",
      },
      {
        type: "prose",
        content: [
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "List item directly below an image",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      { type: "text", text: "Second item to show the rhythm" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: "accordion",
        details: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [{ text: "this is the first item", type: "text" }],
            },
          ],
        },
        summary: "First title for an accordion item",
      },
      {
        type: "accordion",
        details: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [{ text: "this is the second item", type: "text" }],
            },
          ],
        },
        summary: "Second title for the accordion item",
      },
      {
        type: "contentpic",
        imageAlt:
          "Two rhinos. A rhino is peacefully grazing on grass in a field in front of the other rhino.",
        imageSrc:
          "https://images.unsplash.com/photo-1527436826045-8805c615a6df?w=1280",

        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  marks: [
                    {
                      type: "bold",
                    },
                  ],
                  text: "Professor Rhino Bean",
                },
                { type: "hardBreak" },
                {
                  type: "text",
                  marks: [
                    {
                      type: "bold",
                    },
                  ],
                  text: "Executive Bean",
                },
              ],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  marks: [],
                  text: "Rhinos are large, sturdy mammals known for their thick, protective skin and one or two horns on their snouts. They inhabit parts of Africa and Asia and are primarily herbivores, feeding on grasses, leaves, and shoots. Despite their imposing size and strength, rhinos are endangered due to habitat loss and poaching. Conservation efforts are crucial to ensuring their survival.",
                },
              ],
            },
            {
              type: "unorderedList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Impressive Size and Strength: ",
                        },
                        {
                          type: "text",
                          text: "Rhinos are among the largest land mammals, with powerful builds that make them formidable in the wild.",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Unique Horns: ",
                        },
                        {
                          type: "text",
                          text: "Their distinctive horns are not only a symbol of their strength but also serve important roles in defense and foraging.",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Ancient Survivors: ",
                        },
                        {
                          type: "text",
                          text: "Rhinos have been around for millions of years, representing a living link to prehistoric times.",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Ecological Impact: ",
                        },
                        {
                          type: "text",
                          text: "Rhinos play a key role in their ecosystems by helping to maintain the balance of vegetation and supporting other wildlife.",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  marks: [
                    {
                      type: "link",
                      attrs: {
                        href: "https://www.traffic.org/news/singapore-rhino-horn-smuggler-24/",
                      },
                    },
                  ],
                  text: "Singapore court gets tough on rhino horn smuggler",
                },
              ],
            },
          ],
        },
      },
      {
        type: "infobar",
        title: "This is a place where you can put nice content",
        description: "About a sentence worth of description here",
        buttonLabel: "Primary CTA",
        buttonUrl: "/",
        secondaryButtonLabel: "Secondary CTA",
        secondaryButtonUrl: "/",
      },
      {
        type: "infocards",
        maxColumns: "3",
        title:
          "Explore your great neighbourhood with us can’t stretch all the way so this needs a max width",
        subtitle:
          "They will try to close the door on you, just open it. Lion! The other day the grass was brown, now it’s green because I ain’t give up. Never surrender.",
        variant: "cardsWithImages",
        cards: [
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            description:
              "Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile.",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            description:
              "Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile. Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile. Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile.",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
        ],
      },
      {
        type: "infocols",
        title: "Highlights",
        subtitle: "Some of the things that we are working on",
        infoBoxes: [
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "/faq",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "https://google.com",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "/faq",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "https://google.com",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "/faq",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "https://google.com",
            icon: "bar-chart",
          },
        ],
      },
      {
        type: "steps",
        title: "How to apply",
        subtitle:
          "Applying takes about 15 minutes. Have your documents ready before you start.",
        numberStyle: "numeral",
        steps: [
          {
            title: "Check if you are eligible",
            description:
              "You must be a Singapore Citizen or Permanent Resident aged 21 and above.",
          },
          {
            title: "Prepare your documents",
            description:
              "You will need your NRIC and proof of income for the past 3 months.",
            buttonLabel: "See the full document checklist",
            buttonUrl: "/faq",
          },
          {
            title: "Submit your application",
            description:
              "Applications are submitted online and take about 15 minutes to complete.",
            buttonLabel: "Start your application",
            buttonUrl: "https://form.gov.sg",
          },
          {
            title: "Wait for the outcome",
            description: "We will email you the outcome within 4 weeks.",
          },
        ],
      },
      {
        type: "keystatistics",
        title: "Key economic indicators",
        statistics: [
          {
            label: "Advance GDP Estimates, 4Q 2023 (YoY)",
            value: "+2.8%",
          },
          { label: "Total Merchandise Trade, Dec 2023 (YoY)", value: "-6.8%" },
          { label: "Industrial Production, Dec 2023 (YoY)", value: "-2.5%" },
        ],
      },
      {
        type: "blockquote",
        quote:
          "When I was a rookie, I had trouble overcoming the low rope at first. But when it came to my turn, my buddies knew being there would help spur me to prevail.",
        source:
          "ME2 Jenny Teng, Recipient of SAF Polytechnic Sponsorship, Army Medical Services",
        imageSrc: "https://placehold.co/600x600",
        imageAlt: "This is the alt text",
      },
      {
        type: "imagegallery",
        images: [
          {
            src: "https://images.unsplash.com/photo-1688420622107-9e7c9aefd30c?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 1",
            caption: "You're so cute, I want to boop your little nose.",
          },
          {
            src: "https://images.unsplash.com/photo-1621961095257-eb44404a4dd0?q=80&w=2267&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 2",
            caption: "I hate hairballs, but you're my favorite furball.",
          },
          {
            src: "https://images.unsplash.com/photo-1496285138399-b5d7d20d1e16?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 3",
            caption: "Let's curl up to shoegaze until we fall asleep.",
          },
          {
            src: "https://plus.unsplash.com/premium_photo-1736437252009-634e1b2a41a0?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 4",
            caption: "You asked if I love you? I said 1 2 3 4ever... meow.",
          },
          {
            src: "https://images.unsplash.com/photo-1628406639294-5b87bae55f7c?q=80&w=3730&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 5",
            caption: "If curiosity were water, I'd be the entire fish tank.",
          },
          {
            src: "https://images.unsplash.com/photo-1577199732177-90d51f8e8601?q=80&w=3687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 6",
            caption: "I can't do anything now that the laser pointer's gone.",
          },
          {
            src: "https://images.unsplash.com/photo-1632748635837-b0ff1acf5596?q=80&w=3136&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 7",
            caption: "You're a bird I can't catch.",
          },
          {
            src: "https://images.unsplash.com/photo-1694375073673-fc3f0b706d8c?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 8",
            caption: "You nap on my keyboard rent-free.",
          },
          {
            src: "https://images.unsplash.com/photo-1742459396394-4bad6dcf0e0e?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 9",
            caption: "This house needs more catnip.",
          },
          {
            src: "https://images.unsplash.com/photo-1549141022-6b68900e53af?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            alt: "Image 10",
            caption: "Climbing curtains like we did when we were kittens.",
          },
        ],
      },
      {
        type: "contactinformation",
        title: "This is the title e.g. Office Name 123",
        description: "This is the description e.g. Established in 1965",
        methods: [
          {
            method: "person",
            label: "Ambassador (Non-Resident)",
            values: ["Mr John Doe"],
          },
          {
            method: "address",
            label: "Chancery",
            values: [
              "c/o Ministry of Isomer",
              "Lazada One",
              "Singapore 123456",
            ],
          },
          {
            method: "telephone",
            label: "Telephone",
            values: ["+65-12345678 (MFA)"],
          },
          {
            method: "fax",
            label: "Fax (MFA)",
            values: ["+65-64747885"],
            caption: "Recommended to email instead",
          },
          {
            method: "email",
            label: "Email",
            values: ["hello@isomer.gov.sg", "hello-too@isomer.gov.sg"],
          },
          {
            method: "website",
            label: "Website",
            values: [
              "https://www.isomer.gov.sg",
              "https://sample.isomer.gov.sg",
            ],
          },
          {
            method: "emergency_contact",
            label: "In the case of emergency",
            values: ["+65 5678 1234"],
            caption: "(after hours)",
          },
          {
            method: "operating_hours",
            label: "Operating Hours",
            values: ["Mon - Fri", "8.30 am to 5.00 pm", "Sat & Sun - Closed"],
          },
        ],
        otherInformation: {
          label: "Other Information",
          value:
            "For cats and dogs enquiries, please write to this-should-not-by-hyperlinked@isomer.gov.sg. Please note that the Isomer is the <b>bold authority</b> responsible for <a href='https://this-should-not-be-showup.isomer.gov.sg'>cats and dogs matters</a>.",
        },
        url: "/",
        label: "I can't even help myself",
      },
      {
        type: "video",
        title: "This is the video",
        url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      },
    ],
  },
}

export const Image: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title:
              "Parent page with a very long title that will likely cause an overflow",
            permalink: "/parent",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title:
                  "Irrationality this should have a long long long long long long long title that wraps to the max width of the content header, and its' breadcrumb truncates, but ideally should not be this long",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title:
                  "Sibling with a long title that will likely cause an overflow",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "8",
                title:
                  "IrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationalityIrrationality",
                permalink: "/parent/rationality2",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "9",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "10",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "11",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "12",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "13",
                title: "Irrationality3",
                permalink: "/parent/rationality3",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "14",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "15",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "16",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "17",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "18",
                title: "Irrationality4",
                permalink: "/parent/rationality4",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "19",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "20",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "21",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "22",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "23",
                title: "Irrationality5",
                permalink: "/parent/rationality5",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "24",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "25",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "26",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "27",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "28",
                title: "Irrationality6",
                permalink: "/parent/rationality6",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "29",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "30",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "31",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "32",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "33",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/parent/rationality",
      lastModified: "2024-05-02T14:12:57.160Z",
      title:
        "Irrationality this should have a long long long long long long long title that wraps to the max width of the content header, and its' breadcrumb truncates, but ideally should not be this long",
      contentPageHeader: {
        showThumbnail: true,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
      image: {
        src: "https://plus.unsplash.com/premium_photo-1677545183884-421157b2da02?q=80&w=3272&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
        alt: "Sunflower ket ",
      },
    },
    content: [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 2,
            },
            content: [
              {
                type: "text",
                text: "What does the Irrationality Principle support?",
              },
            ],
          },
        ],
      },
      {
        type: "callout",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "As of December 1, 2024, the scheme is being reviewed for new criteria in 2025. To view the new criteria please refer to ",
                },
                {
                  type: "text",
                  text: "New Idea Scheme Proposal",
                  marks: [{ type: "link", attrs: { href: "/faq" } }],
                },
                {
                  type: "text",
                  text: " while it is being updated.",
                },
              ],
            },
          ],
        },
      },
      {
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                  {
                    type: "unorderedList",
                    content: [
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                type: "text",
                                text: "Like this, you might have a list of equipments to bring to the luncheon",
                              },
                            ],
                          },
                          {
                            type: "unorderedList",
                            content: [
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [
                                      { type: "text", text: "Luncheon meat" },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "Spam" }],
                                  },
                                  {
                                    type: "unorderedList",
                                    content: [
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "Another level below",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "This is very deep",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "hello" }],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [{ type: "text", text: "Back out again" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section2",
              level: 2,
            },
            content: [
              { type: "text", text: "Checklist for sheer irrationality" },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 3,
            },
            content: [{ type: "text", text: "If you are a small business" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Your business must have:" }],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "(Suitable for those interested in the interdisciplinary study of cognitive science and psychology.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Practical applications of rationality in daily life are elucidated by Pinker, offering actionable insights for better decision-making. (Beneficial for individuals seeking practical strategies to improve their decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "table",
            attrs: {
              caption: "A table of IIA countries (2024)",
            },
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Countries" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          { type: "text", text: "Date of Entry into Force" },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "IIA Text" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some numbers" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Remarks" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "ASEAN" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "2 Aug 1998" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (3.2 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: {
                                  href: "https://www.asean.org/asean/asean-agreements-on-investment/",
                                },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN IGA was terminated when ",
                          },
                          {
                            type: "text",
                            text: "ACIA",
                            marks: [
                              {
                                type: "link",
                                attrs: {
                                  href: "https://www.asean.org/asean/asean-agreements-on-investment/",
                                },
                              },
                            ],
                          },
                          {
                            type: "text",
                            text: " entered into force on 29 Mar 2012.",
                          },
                        ],
                      },
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN Member States are parties to the following FTAs with Investment chapters (which also contain provisions on investment promotion):",
                          },
                        ],
                      },
                      {
                        type: "unorderedList",
                        content: [
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AANZFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "ACFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AKFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AIFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Bahrain" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "8 Dec 2004" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN IGA was terminated when ",
                          },
                          {
                            type: "text",
                            text: "ACIA",
                            marks: [
                              {
                                type: "link",
                                attrs: {
                                  href: "https://www.asean.org/asean/asean-agreements-on-investment/",
                                },
                              },
                            ],
                          },
                          {
                            type: "text",
                            text: " entered into force on 29 Mar 2012.",
                          },
                        ],
                      },
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "The ASEAN Member States are parties to the following FTAs with Investment chapters (which also contain provisions on investment promotion):",
                          },
                        ],
                      },
                      {
                        type: "orderedList",
                        content: [
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AANZFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "ACFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AKFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            type: "listItem",
                            content: [
                              {
                                type: "paragraph",
                                content: [
                                  {
                                    type: "text",
                                    text: "AIFTA",
                                    marks: [
                                      {
                                        type: "link",
                                        attrs: { href: "https://google.com" },
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Bangladesh" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "19 Nov 2004" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Belarus" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "13 Jan 2001" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          { type: "text", text: "Belgium and Luxembourg" },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "27 Nov 1980" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          {
                            type: "text",
                            text: "EN download (2.4 MB)",
                            marks: [
                              {
                                type: "link",
                                attrs: { href: "https://google.com/" },
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "123,456" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "This is yet another paragraph" }],
          },
          {
            type: "heading",
            attrs: {
              id: "section3",
              level: 4,
            },
            content: [{ type: "text", text: "But then, if you are listed" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "In the realm of human cognition, irrationality often reigns supreme, defying the logic that ostensibly governs our decisions and actions. It manifests in myriad ways, from the subtle biases that influence our perceptions to the outright contradictions that confound our rational minds. We find ourselves ensnared in cognitive dissonance, grappling with conflicting beliefs and emotions that lead us astray from the path of reason. Despite our best intentions, we succumb to the allure of irrationality, surrendering to the whims of impulse and emotion. Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
        ],
      },
      {
        type: "accordion",
        details: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [{ text: "this is the first item", type: "text" }],
            },
          ],
        },
        summary: "First title for an accordion item",
      },
      {
        type: "accordion",
        details: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [{ text: "this is the second item", type: "text" }],
            },
          ],
        },
        summary: "Second title for the accordion item",
      },
      {
        type: "contentpic",
        imageAlt:
          "Two rhinos. A rhino is peacefully grazing on grass in a field in front of the other rhino.",
        imageSrc:
          "https://images.unsplash.com/photo-1527436826045-8805c615a6df?w=1280",

        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  marks: [
                    {
                      type: "bold",
                    },
                  ],
                  text: "Professor Rhino Bean",
                },
                { type: "hardBreak" },
                {
                  type: "text",
                  marks: [
                    {
                      type: "bold",
                    },
                  ],
                  text: "Executive Bean",
                },
              ],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  marks: [],
                  text: "Rhinos are large, sturdy mammals known for their thick, protective skin and one or two horns on their snouts. They inhabit parts of Africa and Asia and are primarily herbivores, feeding on grasses, leaves, and shoots. Despite their imposing size and strength, rhinos are endangered due to habitat loss and poaching. Conservation efforts are crucial to ensuring their survival.",
                },
              ],
            },
            {
              type: "unorderedList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Impressive Size and Strength: ",
                        },
                        {
                          type: "text",
                          text: "Rhinos are among the largest land mammals, with powerful builds that make them formidable in the wild.",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Unique Horns: ",
                        },
                        {
                          type: "text",
                          text: "Their distinctive horns are not only a symbol of their strength but also serve important roles in defense and foraging.",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Ancient Survivors: ",
                        },
                        {
                          type: "text",
                          text: "Rhinos have been around for millions of years, representing a living link to prehistoric times.",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          marks: [
                            {
                              type: "bold",
                            },
                          ],
                          text: "Ecological Impact: ",
                        },
                        {
                          type: "text",
                          text: "Rhinos play a key role in their ecosystems by helping to maintain the balance of vegetation and supporting other wildlife.",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  marks: [
                    {
                      type: "link",
                      attrs: {
                        href: "https://www.traffic.org/news/singapore-rhino-horn-smuggler-24/",
                      },
                    },
                  ],
                  text: "Singapore court gets tough on rhino horn smuggler",
                },
              ],
            },
          ],
        },
      },
      {
        type: "infobar",
        title: "This is a place where you can put nice content",
        description: "About a sentence worth of description here",
        buttonLabel: "Primary CTA",
        buttonUrl: "/",
        secondaryButtonLabel: "Secondary CTA",
        secondaryButtonUrl: "/",
      },
      {
        type: "formsg",
        url: "https://form.gov.sg/6041e9f8bd47260012395250",
        title: "Post ICT Survey",
      },
      {
        type: "infocards",
        maxColumns: "3",
        title:
          "Explore your great neighbourhood with us can’t stretch all the way so this needs a max width",
        subtitle:
          "They will try to close the door on you, just open it. Lion! The other day the grass was brown, now it’s green because I ain’t give up. Never surrender.",
        variant: "cardsWithImages",
        cards: [
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            description:
              "Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile.",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            description:
              "Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile. Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile. Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile.",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
        ],
      },
      {
        type: "infocols",
        title: "Highlights",
        subtitle: "Some of the things that we are working on",
        infoBoxes: [
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "/faq",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "https://google.com",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "/faq",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "https://google.com",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "/faq",
            icon: "bar-chart",
          },
          {
            title: "Committee of Supply (COS) 2023",
            description: "Building a Vibrant Economy, Nurturing Enterprises",
            buttonLabel: "Read article",
            buttonUrl: "https://google.com",
            icon: "bar-chart",
          },
        ],
      },
      {
        type: "steps",
        title: "How to apply",
        subtitle:
          "Applying takes about 15 minutes. Have your documents ready before you start.",
        numberStyle: "numeral",
        steps: [
          {
            title: "Check if you are eligible",
            description:
              "You must be a Singapore Citizen or Permanent Resident aged 21 and above.",
          },
          {
            title: "Prepare your documents",
            description:
              "You will need your NRIC and proof of income for the past 3 months.",
            buttonLabel: "See the full document checklist",
            buttonUrl: "/faq",
          },
          {
            title: "Submit your application",
            description:
              "Applications are submitted online and take about 15 minutes to complete.",
            buttonLabel: "Start your application",
            buttonUrl: "https://form.gov.sg",
          },
          {
            title: "Wait for the outcome",
            description: "We will email you the outcome within 4 weeks.",
          },
        ],
      },
      {
        type: "keystatistics",
        title: "Key economic indicators",
        statistics: [
          {
            label: "Advance GDP Estimates, 4Q 2023 (YoY)",
            value: "+2.8%",
          },
          { label: "Total Merchandise Trade, Dec 2023 (YoY)", value: "-6.8%" },
          { label: "Industrial Production, Dec 2023 (YoY)", value: "-2.5%" },
        ],
      },
    ],
  },
}

export const NoTable: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title: "Parent page",
            permalink: "/parent",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title: "Irrationality",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "8",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/parent/rationality",
      title: "Irrationality",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 2,
            },
            content: [
              {
                type: "text",
                text: "What does the Irrationality Principle support?",
              },
            ],
          },
        ],
      },
      {
        type: "callout",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "As of December 1, 2024, the scheme is being reviewed for new criteria in 2025. To view the new criteria please refer to ",
                },
                {
                  type: "text",
                  text: "New Idea Scheme Proposal",
                  marks: [{ type: "link", attrs: { href: "/faq" } }],
                },
                {
                  type: "text",
                  text: " while it is being updated.",
                },
              ],
            },
          ],
        },
      },

      {
        type: "map",
        title: "Public AED locations",
        url: "https://maps.gov.sg/scdf-aed",
      },
      {
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                  {
                    type: "unorderedList",
                    content: [
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                type: "text",
                                text: "Like this, you might have a list of equipments to bring to the luncheon",
                              },
                            ],
                          },
                          {
                            type: "unorderedList",
                            content: [
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [
                                      { type: "text", text: "Luncheon meat" },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "Spam" }],
                                  },
                                  {
                                    type: "unorderedList",
                                    content: [
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "Another level below",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "This is very deep",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "hello" }],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [{ type: "text", text: "Back out again" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section2",
              level: 2,
            },
            content: [
              { type: "text", text: "Checklist for sheer irrationality" },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 3,
            },
            content: [{ type: "text", text: "If you are a small business" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Your business must have:" }],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "(Suitable for those interested in the interdisciplinary study of cognitive science and psychology.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Practical applications of rationality in daily life are elucidated by Pinker, offering actionable insights for better decision-making. (Beneficial for individuals seeking practical strategies to improve their decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                marks: [
                  {
                    type: "link",
                    attrs: {
                      href: "[resource:1:8]",
                    },
                  },
                ],
                text: "This is yet another paragraph",
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section3",
              level: 4,
            },
            content: [{ type: "text", text: "But then, if you are listed" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "In the realm of human cognition, irrationality often reigns supreme, defying the logic that ostensibly governs our decisions and actions. It manifests in myriad ways, from the subtle biases that influence our perceptions to the outright contradictions that confound our rational minds. We find ourselves ensnared in cognitive dissonance, grappling with conflicting beliefs and emotions that lead us astray from the path of reason. Despite our best intentions, we succumb to the allure of irrationality, surrendering to the whims of impulse and emotion. Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
        ],
      },
      {
        type: "map",
        title: "Error map",
        url: "https://maps.gov.sg/this-map-should-not-exist!",
      },
      {
        type: "image",
        src: "/placeholder_no_image.png",
        size: "smaller",
        alt: "alt",
        caption: "A caption",
      },
    ],
  },
}

export const SmallTable: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title: "Parent page",
            permalink: "/parent",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title: "Irrationality",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "8",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/parent/rationality",
      title: "Irrationality",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 2,
            },
            content: [
              {
                type: "text",
                text: "What does the Irrationality Principle support?",
              },
            ],
          },
        ],
      },
      {
        type: "callout",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "As of December 1, 2024, the scheme is being reviewed for new criteria in 2025. To view the new criteria please refer to ",
                },
                {
                  type: "text",
                  text: "New Idea Scheme Proposal",
                  marks: [{ type: "link", attrs: { href: "/faq" } }],
                },
                {
                  type: "text",
                  text: " while it is being updated.",
                },
              ],
            },
          ],
        },
      },
      {
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                  {
                    type: "unorderedList",
                    content: [
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                type: "text",
                                text: "Like this, you might have a list of equipments to bring to the luncheon",
                              },
                            ],
                          },
                          {
                            type: "unorderedList",
                            content: [
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [
                                      { type: "text", text: "Luncheon meat" },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "Spam" }],
                                  },
                                  {
                                    type: "unorderedList",
                                    content: [
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "Another level below",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "This is very deep",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "hello" }],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [{ type: "text", text: "Back out again" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section2",
              level: 2,
            },
            content: [
              { type: "text", text: "Checklist for sheer irrationality" },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "In the realm of human cognition, irrationality often reigns supreme, defying the logic that ostensibly governs our decisions and actions.",
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 3,
            },
            content: [{ type: "text", text: "If you are a small business" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Your business must have:" }],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "(Suitable for those interested in the interdisciplinary study of cognitive science and psychology.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Practical applications of rationality in daily life are elucidated by Pinker, offering actionable insights for better decision-making. (Beneficial for individuals seeking practical strategies to improve their decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "table",
            attrs: {
              caption: "A table of IIA countries (2024)",
            },
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Countries" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "ASEAN" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text here" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Bahrain" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text here" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Bangladesh" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text here" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Belarus" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text here" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [
                          { type: "text", text: "Belgium and Luxembourg" },
                        ],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "Some text here" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "This is yet another paragraph" }],
          },
          {
            type: "heading",
            attrs: {
              id: "section3",
              level: 3,
            },
            content: [
              {
                type: "text",
                text: "Test this is a long heading that comes right before a h4",
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "What if got some small text here like the section below this is going to explain blah blah",
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section3",
              level: 4,
            },
            content: [{ type: "text", text: "But then, if you are listed" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "In the realm of human cognition, irrationality often reigns supreme, defying the logic that ostensibly governs our decisions and actions. It manifests in myriad ways, from the subtle biases that influence our perceptions to the outright contradictions that confound our rational minds. We find ourselves ensnared in cognitive dissonance, grappling with conflicting beliefs and emotions that lead us astray from the path of reason.",
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Despite our best intentions, we succumb to the allure of irrationality, surrendering to the whims of impulse and emotion. Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
        ],
      },
    ],
  },
}

export const FirstLevelPage: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title: "Content page",
            permalink: "/content",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title: "Irrationality",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "8",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 2,
            },
            content: [
              {
                type: "text",
                text: "What does the Irrationality Principle support?",
              },
            ],
          },
        ],
      },
      {
        type: "callout",
        content: {
          type: "prose",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "As of December 1, 2024, the scheme is being reviewed for new criteria in 2025. To view the new criteria please refer to ",
                },
                {
                  type: "text",
                  text: "New Idea Scheme Proposal",
                  marks: [{ type: "link", attrs: { href: "/faq" } }],
                },
                {
                  type: "text",
                  text: " while it is being updated.",
                },
              ],
            },
          ],
        },
      },
      {
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Steven Pinker's Rationality: An Overview Steven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An OverviewSteven Pinker's Rationality: An Overview",
                      },
                    ],
                  },
                  {
                    type: "unorderedList",
                    content: [
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [
                              {
                                type: "text",
                                text: "Like this, you might have a list of equipments to bring to the luncheon",
                              },
                            ],
                          },
                          {
                            type: "unorderedList",
                            content: [
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [
                                      { type: "text", text: "Luncheon meat" },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "Spam" }],
                                  },
                                  {
                                    type: "unorderedList",
                                    content: [
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "Another level below",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        type: "listItem",
                                        content: [
                                          {
                                            type: "paragraph",
                                            content: [
                                              {
                                                type: "text",
                                                text: "This is very deep",
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                              {
                                type: "listItem",
                                content: [
                                  {
                                    type: "paragraph",
                                    content: [{ type: "text", text: "hello" }],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [{ type: "text", text: "Back out again" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section2",
              level: 2,
            },
            content: [
              { type: "text", text: "Checklist for sheer irrationality" },
            ],
          },
          {
            type: "heading",
            attrs: {
              id: "section1",
              level: 3,
            },
            content: [{ type: "text", text: "If you are a small business" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Your business must have:" }],
          },
          {
            type: "unorderedList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Through Pinker's exploration, readers gain a deeper appreciation for the complexities and nuances of human rationality. (Engaging for individuals curious about the intricacies of human behavior and decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "(Suitable for those interested in the interdisciplinary study of cognitive science and psychology.)",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        text: "Practical applications of rationality in daily life are elucidated by Pinker, offering actionable insights for better decision-making. (Beneficial for individuals seeking practical strategies to improve their decision-making processes.)",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "This is yet another paragraph" }],
          },
          {
            type: "heading",
            attrs: {
              id: "section3",
              level: 4,
            },
            content: [{ type: "text", text: "But then, if you are listed" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "In the realm of human cognition, irrationality often reigns supreme, defying the logic that ostensibly governs our decisions and actions. It manifests in myriad ways, from the subtle biases that influence our perceptions to the outright contradictions that confound our rational minds. We find ourselves ensnared in cognitive dissonance, grappling with conflicting beliefs and emotions that lead us astray from the path of reason. Despite our best intentions, we succumb to the allure of irrationality, surrendering to the whims of impulse and emotion. Our choices become a tangled web of contradictions, driven by instinct rather than careful deliberation. We cling to superstitions and fallacies, seeking comfort in the irrationality that offers solace amidst life's uncertainties. It is a paradoxical dance, where the irrational often masquerades as wisdom, leading us down paths fraught with confusion and folly. Yet, in embracing our irrationality, we find a peculiar sort of freedom, liberated from the constraints of logic and reason. We navigate the world with a blend of intuition and irrationality, embracing the chaos that defines the human experience. And so, in the tapestry of existence, irrationality weaves its intricate threads, adding depth and complexity to the fabric of our lives.",
              },
            ],
          },
        ],
      },
    ],
  },
}

export const MultipleAccordions: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title: "Content page",
            permalink: "/content",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title: "Irrationality",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "8",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "accordion",
        summary: "This accordion should not have a margin above",
        details: {
          type: "prose",
          content: [],
        },
      },
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              level: 3,
            },
            content: [
              {
                type: "text",
                text: "Some heading",
              },
            ],
          },
        ],
      },
      {
        type: "accordion",
        summary: "Some accordion",
        details: {
          type: "prose",
          content: [],
        },
      },
      {
        type: "accordion",
        summary: "More accordion",
        details: {
          type: "prose",
          content: [],
        },
      },
      {
        type: "accordion",
        summary: "Last accordion in this section",
        details: {
          type: "prose",
          content: [],
        },
      },
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: {
              level: 3,
            },
            content: [
              {
                type: "text",
                text: "More heading",
              },
            ],
          },
        ],
      },
      {
        type: "accordion",
        summary: "Should have a spacing above",
        details: {
          type: "prose",
          content: [],
        },
      },
    ],
  },
}

export const MultipleInfobars: Story = {
  args: {
    layout: "content",
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Isomer Next",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title: "Content page",
            permalink: "/content",
            lastModified: "",
            layout: "content",
            summary: "",
            children: [
              {
                id: "3",
                title: "Irrationality",
                permalink: "/parent/rationality",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "For Individuals",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                  {
                    id: "5",
                    title: "Steven Pinker's Rationality",
                    permalink: "/parent/rationality/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
              {
                id: "6",
                title: "Sibling",
                permalink: "/parent/sibling",
                lastModified: "",
                layout: "content",
                summary: "",
                children: [
                  {
                    id: "7",
                    title: "Child that should not appear",
                    permalink: "/parent/sibling/child-page-2",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
          {
            id: "8",
            title: "Aunt/Uncle that should not appear",
            permalink: "/aunt-uncle",
            lastModified: "",
            layout: "content",
            summary: "",
          },
        ],
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "infobar",
        title: "First item in the page - should not have a gap above",
        description: "About a sentence worth of description here",
      },
      {
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "should have a gap below",
              },
            ],
          },
        ],
      },
      {
        type: "infobar",
        title: "This is a place where you can put nice content",
        description: "About a sentence worth of description here",
      },
      {
        type: "infobar",
        title: "Should have a gap above",
        description: "About a sentence worth of description here",
      },
    ],
  },
}

const DgsUrl = generateDgsUrl({
  resourceId: "PLACEHOLDER_RESOURCE_ID",
  filters: {
    headerKey1: "value1",
    headerKey2: "value2",
  },
})

export const DynamicComponentList: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(DgsUrl, () => {
          return HttpResponse.json({
            success: true,
            result: {
              records: [
                {
                  entity_name: "Sentosa",
                  description: "Embassy of the Republic of Singapore - Algeria",
                  methods: JSON.stringify([
                    {
                      method: "person",
                      label: "Ambassador (Non-Resident)",
                      values: ["Mr MOHAMMAD Alami Musa"],
                    },
                    {
                      method: "address",
                      label: "Chancery",
                      values: ["c/o Ministry of Foreign Affairs"],
                    },
                    {
                      method: "telephone",
                      label: "Telephone",
                      values: ["+65-63798000 (MFA)"],
                    },
                    {
                      method: "fax",
                      label: "Fax",
                      values: ["+65-64747885 (MFA)"],
                    },
                    {
                      method: "email",
                      label: "Email",
                      values: ["do-not-reply@isomer.gov.sg"],
                    },
                    {
                      method: "website",
                      label: "Website",
                      values: ["https://www.isomer.gov.sg"],
                    },
                    {
                      method: "operating_hours",
                      label: "Operating Hours",
                      values: ["8.30 am to 5.00 pm"],
                    },
                    {
                      label: "Not Telegram",
                      values: [
                        "https://this-should-still-be-hyperlinked.isomer.gov.sg",
                      ],
                    },
                  ]),
                  other_information: JSON.stringify({
                    label: "Other Information",
                    value:
                      "For cats and dogs enquiries, please write to this-should-not-by-hyperlinked@isomer.gov.sg. Please note that the Isomer is the <b>bold authority</b> responsible for <a href='https://this-should-not-be-showup.isomer.gov.sg'>cats and dogs matters</a>.",
                  }),
                },
                {
                  entity_name: "Sentosa 2",
                  description:
                    "Embassy of the Republic of Singapore - Algeria 2",
                  methods: JSON.stringify([
                    {
                      method: "person",
                      label: "Ambassador (Non-Resident) 2",
                      values: ["Mr MOHAMMAD Alami Musa 2"],
                    },
                    {
                      method: "address",
                      label: "Chancery 2",
                      values: ["c/o Ministry of Foreign Affairs 2"],
                    },
                    {
                      method: "telephone",
                      label: "Telephone",
                      values: ["+65-63798000 (MFA)"],
                    },
                    {
                      method: "fax",
                      label: "Fax 2",
                      values: ["+65-64747885 (MFA) 2"],
                    },
                    {
                      method: "email",
                      label: "Email 2",
                      values: ["do-not-reply-2@isomer.gov.sg"],
                    },
                    {
                      method: "website",
                      label: "Website 2",
                      values: ["https://www.isomer-2.gov.sg"],
                    },
                    {
                      method: "operating_hours",
                      label: "Operating Hours 2",
                      values: ["8.30 am to 5.00 pm 2"],
                    },
                    {
                      label: "Not Telegram 2",
                      values: [
                        "https://this-should-still-be-hyperlinked-2.isomer.gov.sg",
                      ],
                    },
                  ]),
                  other_information: JSON.stringify({
                    label: "Other Information 2",
                    value:
                      "2 For cats and dogs enquiries, please write to this-should-not-by-hyperlinked@isomer.gov.sg. Please note that the Isomer is the <b>bold authority</b> responsible for <a href='https://this-should-not-be-showup.isomer.gov.sg'>cats and dogs matters</a>.",
                  }),
                },
              ],
            },
          })
        }),
      ],
    },
  },
  args: {
    layout: "content",
    site: generateSiteConfig({}),
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "dynamiccomponentlist",
        dataSource: {
          type: "dgs",
          resourceId: "PLACEHOLDER_RESOURCE_ID",
          filters: [
            {
              fieldKey: "headerKey1",
              fieldValue: "value1",
            },
            {
              fieldKey: "headerKey2",
              fieldValue: "value2",
            },
          ],
        },
        component: {
          type: "contactinformation",
          title: "[dgs:entity_name]",
          description: "[dgs:description]",
          methods: "[dgs:methods]",
          otherInformation: "[dgs:other_information]",
        },
      },
    ],
  },
}

export const DynamicComponentListLoading: Story = {
  name: "DynamicComponentList (Loading)",
  parameters: {
    msw: {
      handlers: [
        http.get(DgsUrl, () => {
          return new Promise(() => {
            // Never resolve the promise
          })
        }),
      ],
    },
  },
  args: {
    layout: "content",
    site: generateSiteConfig({}),
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "dynamiccomponentlist",
        dataSource: {
          type: "dgs",
          resourceId: "PLACEHOLDER_RESOURCE_ID",
          filters: [
            {
              fieldKey: "headerKey1",
              fieldValue: "value1",
            },
            {
              fieldKey: "headerKey2",
              fieldValue: "value2",
            },
          ],
        },
        component: {
          type: "contactinformation",
          title: "[dgs:entity_name]",
          description: "[dgs:description]",
          methods: "[dgs:methods]",
          otherInformation: "[dgs:other_information]",
        },
      },
    ],
  },
}

export const AudioEmbedStory: Story = {
  parameters: {
    // Delay the Argos snapshot so iframes have time to load and don’t appear as white blocks.
    argos: {
      ...withArgosModes(["mobile", "tablet", "desktop"]),
      delay: 5000,
    },
  },
  args: {
    layout: "content",
    site: generateSiteConfig({}),
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Steven Pinker's exploration of rationality delves into the intricacies of human cognition, shedding light on the mechanisms behind our decision-making processes. Through empirical research and insightful analysis, Pinker illuminates the rationality that underpins human behavior, challenging conventional wisdom and offering new perspectives on the rational mind.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "audio",
        title: "Spotify show embed",
        url: "https://open.spotify.com/embed/show/66PYiIthr1KqQhJ82XH4DN",
      },
      {
        type: "audio",
        title: "Apple Podcast show embed",
        url: "https://embed.podcasts.apple.com/us/podcast/biblioasia-podcast/id1688142751",
      },
    ],
  },
}

export const VideoEmbedStory: Story = {
  parameters: {
    // Delay the Argos snapshot so iframes have time to load and don’t appear as white blocks.
    argos: {
      ...withArgosModes(["mobile", "tablet", "desktop"]),
      delay: 10000,
    },
  },
  args: {
    layout: "content",
    site: generateSiteConfig({}),
    page: {
      permalink: "/content",
      title: "Content page",
      lastModified: "2024-05-02T14:12:57.160Z",
      contentPageHeader: {
        showThumbnail: false,
        summary:
          "Showing how different video embeds render within a content page layout, including a vertical Facebook Reel.",
        buttonLabel: "Submit a proposal",
        buttonUrl: "/submit-proposal",
      },
    },
    content: [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { id: "facebook-reel", level: 2 },
            content: [{ type: "text", text: "Vertical video (Facebook Reel)" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Facebook Reels are vertical (9:16) videos. They render in a width-capped portrait box, centred within the content column, so they are not clipped or blown up to full-page height.",
              },
            ],
          },
        ],
      },
      {
        type: "video",
        title: "Facebook Reel",
        url: "https://www.facebook.com/plugins/video.php?height=476&href=https%3A%2F%2Fwww.facebook.com%2Freel%2F3028033664054832%2F&show_text=false&width=267&t=0",
      },
    ],
  },
}

// The site-wide "Bar" choice: the table of contents becomes a sticky bar under
// the page header (a row of links, or the "On this page" menu if they do not fit).
export const WithTableOfContentsBar: Story = {
  args: {
    ...Default.args,
    site: Default.args?.site && {
      ...Default.args.site,
      tableOfContents: { display: "bar" },
    },
  },
  // The bar and "Back to top" both stick to the top of the screen, so check
  // readers can still reach the button once they have scrolled.
  play: async ({ canvasElement }) => {
    const win = canvasElement.ownerDocument.defaultView
    // The right column that holds the button only shows from 1024px.
    if (!win?.matchMedia("(min-width: 1024px)").matches) return

    const button = await within(canvasElement).findByRole("button", {
      name: /back to top/i,
    })
    win.scrollTo(0, 2600)
    await waitFor(async () => {
      const { left, top, width, height } = button.getBoundingClientRect()
      await expect(top).toBeLessThan(200)
      const topmost = button.ownerDocument.elementFromPoint(
        left + width / 2,
        top + height / 2,
      )
      await expect(button.contains(topmost)).toBe(true)
    })
    win.scrollTo(0, 0)
  },
}
