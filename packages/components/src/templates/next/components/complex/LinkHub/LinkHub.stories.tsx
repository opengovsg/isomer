import type { Meta, StoryObj } from "@storybook/react-vite"
import type { LinkHubProps } from "~/interfaces"
import { generateSiteConfig } from "~/stories/helpers"

import { LinkHub } from "./LinkHub"

const meta: Meta<LinkHubProps> = {
  title: "Next/Components/LinkHub",
  component: LinkHub,
  argTypes: {},
  parameters: {
    themes: {
      themeOverride: "Isomer Next",
    },
  },
  args: {
    site: generateSiteConfig({
      siteMap: {
        id: "1",
        title: "Home",
        permalink: "/",
        lastModified: "",
        layout: "homepage",
        summary: "",
        children: [
          {
            id: "2",
            title: "Services",
            permalink: "/services",
            lastModified: "",
            layout: "index",
            summary: "",
            children: [
              {
                id: "3",
                title: "Permits",
                permalink: "/services/permits",
                lastModified: "",
                layout: "index",
                summary: "",
                children: [
                  {
                    id: "4",
                    title: "Apply for a permit",
                    permalink: "/services/permits/apply",
                    lastModified: "",
                    layout: "content",
                    summary: "",
                  },
                ],
              },
            ],
          },
        ],
      },
    }),
    headingLevel: 2,
  },
}
export default meta
type Story = StoryObj<typeof LinkHub>

const links: LinkHubProps["links"] = [
  // A page reference, as Studio stores it. Resolves to the page's full path.
  { title: "Apply for a permit", url: "[resource:1:4]" },
  // An uploaded file, as Studio stores it: /<site id>/<uuid>/<file name>
  {
    title: "Download the application form",
    url: "/1/8f3b6c1e-2a4d-4e9b-9c7a-5d1f0e2b3a46/application-form.pdf",
  },
  { title: "Email us your questions", url: "mailto:enquiries@isomer.gov.sg" },
  { title: "Report scams on ScamShield", url: "tel:1799" },
]

export const Default: Story = {
  args: {
    title: "Quick links",
    description: {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Here are some links to help you get started.",
            },
          ],
        },
      ],
    },
    variant: "vertical",
    links,
  },
}

export const HorizontalVariant: Story = {
  name: "Horizontal variant",
  args: {
    title: "Quick links",
    description: {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Here are some links to help you get started.",
            },
          ],
        },
      ],
    },
    variant: "horizontal",
    links,
  },
}

export const NoTitleOrDescription: Story = {
  name: "No title or description",
  args: {
    links,
  },
}
