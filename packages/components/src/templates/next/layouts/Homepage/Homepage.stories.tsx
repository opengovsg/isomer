import type { Meta, StoryObj } from "@storybook/react-vite"
import type { HeroProps } from "~/interfaces/complex/Hero/Hero"
import type { HomePageSchemaType } from "~/types"
import { http, HttpResponse } from "msw"
import { INFOCARDS_CAROUSEL_MAX_CARDS, INFOCARDS_DISPLAY } from "~/interfaces"
import {
  HERO_BLOCK_IMAGE_POSITION,
  HERO_CAROUSEL_CONTENT_ALIGNMENT,
  HERO_CAROUSEL_LAYOUT,
} from "~/interfaces/complex/Hero/constants"
import {
  SEARCHSG_TEST_CLIENT_ID,
  withSearchSgSetup,
} from "~/stories/decorators"
import { generateSiteConfig } from "~/stories/helpers"
import { TAG_CATEGORY_DISPLAY_OPTIONS } from "~/types/constants"
import { getSingaporeDateYYYYMMDD } from "~/utils/getSingaporeDate"

import { withArgosModes } from "@isomer/storybook-config"

import { HomepageLayout } from "./Homepage"

const meta: Meta<typeof HomepageLayout> = {
  title: "Next/Layouts/Homepage",
  component: HomepageLayout,
  decorators: [withSearchSgSetup()],
  argTypes: {},
  tags: ["!autodocs"],
  parameters: {
    layout: "fullscreen",
    argos: withArgosModes(["mobileSmall", "mobile", "tablet", "desktop"]),
    themes: {
      themeOverride: "Isomer Next",
    },
    msw: {
      handlers: [
        http.get("https://jsonplaceholder.com/muis_prayers_time", () => {
          return HttpResponse.json({
            [getSingaporeDateYYYYMMDD()]: {
              hijriDate: "17 Jamadilawal 1442H",
              subuh: "5:44am",
              syuruk: "7:08am",
              zohor: "1:10pm",
              asar: "4:34pm",
              maghrib: "7:11pm",
              isyak: "8:25pm",
            },
          })
        }),
      ],
    },
  },
}
export default meta
type Story = StoryObj<typeof HomepageLayout>

const argosWithoutMobileSmall = {
  modes: {
    // Argos stacks story modes with the modes inherited from meta.
    mobileSmall: { disabled: true },
  },
}

// Category is now an ordinary tagCategories group — the option a card is
// tagged with is what CollectionBlock displays under its title.
const HOMEPAGE_CATEGORY_OPTION_ID = "homepage-category-option"

const generateArgs = ({
  heroProps,
  isDarkVariant = false,
}: {
  heroProps: Partial<HeroProps>
  isDarkVariant?: boolean
}): HomePageSchemaType => {
  return {
    layout: "homepage",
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
            title: "Corrections and Clarifications",
            permalink: "/collection",
            layout: "collection",
            summary:
              "Clarifying widespread or common misperceptions of Government policy, or inaccurate assertions on matters of public concern that can harm Singapore's social fabric.",
            lastModified: "2021-01-01",
            collectionPagePageProps: {
              tagCategories: [
                {
                  label: "Category",
                  id: "category-group",
                  isRequired: true,
                  display: TAG_CATEGORY_DISPLAY_OPTIONS.Plaintext,
                  options: [
                    {
                      label: "yes i am a category",
                      id: HOMEPAGE_CATEGORY_OPTION_ID,
                    },
                  ],
                },
              ],
            },
            children: [
              {
                id: "3",
                title:
                  "Date of Government Gazette Notification on Dissolution of Parliament",
                tagged: [HOMEPAGE_CATEGORY_OPTION_ID],
                permalink: "/collection-1/item-1",
                layout: "article",
                summary: "",
                date: "2021-01-03",
                lastModified: "2021-01-03",
                children: [],
                image: {
                  src: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?q=80&w=3715&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                  alt: "Image 1",
                },
              },
              {
                id: "4",
                title:
                  "Impact of Foreign Professionals on our Economy and Society",
                tagged: [HOMEPAGE_CATEGORY_OPTION_ID],
                permalink: "/collection-1/item-2",
                layout: "article",
                summary: "",
                date: "2021-01-02",
                lastModified: "2021-01-02",
                children: [],
                image: {
                  src: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?q=80&w=3024&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                  alt: "Image 2",
                },
              },
              {
                id: "5",
                title: "Where does Government revenue come from?",
                tagged: [HOMEPAGE_CATEGORY_OPTION_ID],
                permalink: "/collection-1/item-3",
                layout: "article",
                summary: "",
                date: "2021-01-01",
                lastModified: "2021-01-01",
                children: [],
                image: {
                  src: "https://images.unsplash.com/photo-1511044568932-338cba0ad803?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                  alt: "Image 3",
                },
              },
            ],
          },
        ],
      },
      navbar: {
        items: [
          {
            name: "About us",
            url: "/item-one",
            items: [
              {
                name: "PA's network one",
                url: "/item-one/pa-network-one",
                description:
                  "Click here and brace yourself for mild disappointment.",
              },
              {
                name: "PA's network two",
                url: "/item-one/pa-network-two",
                description:
                  "Click here and brace yourself for mild disappointment.",
              },
              {
                name: "PA's network three",
                url: "/item-one/pa-network-three",
              },
              {
                name: "PA's network four",
                url: "/item-one/pa-network-four",
                description:
                  "Click here and brace yourself for mild disappointment. This one has a pretty long one",
              },
              {
                name: "PA's network five",
                url: "/item-one/pa-network-five",
                description:
                  "Click here and brace yourself for mild disappointment. This one has a pretty long one",
              },
              {
                name: "PA's network six",
                url: "/item-one/pa-network-six",
                description:
                  "Click here and brace yourself for mild disappointment.",
              },
            ],
          },
          {
            name: "Industries",
            url: "/item-two",
            description: "This is a description of the item.",
            items: [
              {
                name: "A sub item",
                url: "/item-two/sub-item",
                description:
                  "Click here and brace yourself for mild disappointment.",
              },
              {
                name: "Another sub item",
                url: "/item-two/another-sub-item",
              },
            ],
          },
          {
            name: "Media",
            url: "/item-three",
            items: [
              {
                name: "A sub item",
                url: "/item-three/sub-item",
              },
              {
                name: "Another sub item",
                url: "/item-three/another-sub-item",
                description:
                  "Click here and brace yourself for mild disappointment.",
              },
            ],
          },
          {
            name: "Careers",
            url: "/item-four",
            items: [
              {
                name: "A sub item",
                url: "/item-four/sub-item",
              },
              {
                name: "Another sub item",
                url: "/item-four/another-sub-item",
              },
            ],
          },
          {
            name: "Publications",
            url: "/item-five",
            items: [
              {
                name: "A sub item",
                url: "/item-five/sub-item",
              },
              {
                name: "Another sub item",
                url: "/item-five/another-sub-item",
              },
            ],
          },
          {
            name: "Newsroom",
            url: "/item-six",
            items: [
              {
                name: "A sub item",
                url: "/item-six/sub-item",
              },
              {
                name: "Another sub item",
                url: "/item-six/another-sub-item",
              },
            ],
          },
          {
            name: "Contact us",
            url: "/single-item",
          },
        ],
      },
      search: {
        type: "searchSG",
        clientId: SEARCHSG_TEST_CLIENT_ID,
      },
    }),
    meta: {
      description: "A Next.js starter for Isomer",
    },
    page: {
      permalink: "/",
      lastModified: "2024-05-02T14:12:57.160Z",
      title: "Home page",
    },
    content: [
      {
        type: "dynamicdatabanner",
        apiEndpoint: "https://jsonplaceholder.com/muis_prayers_time",
        title: "hijriDate",
        data: [
          {
            label: "Subuh",
            key: "subuh",
          },
          {
            label: "Syuruk",
            key: "syuruk",
          },
          {
            label: "Zohor",
            key: "zohor",
          },
          {
            label: "Asar",
            key: "asar",
          },
          {
            label: "Maghrib",
            key: "maghrib",
          },
          {
            label: "Ishak",
            key: "isyak",
          },
        ],
        url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        label: "View all dates",
        errorMessage: [
          {
            text: "Couldn’t load prayer times. Try refreshing the page.",
            type: "text",
          },
        ],
      },
      heroProps as HeroProps,
      {
        type: "infobar",
        variant: isDarkVariant ? "dark" : "light",
        title: "This is a place where you can put nice content",
        description: "About a sentence worth of description here",
        buttonLabel: "Primary CTA",
        buttonUrl: "/",
        secondaryButtonLabel: "Secondary CTA",
        secondaryButtonUrl: "/",
      },
      {
        type: "infopic",
        title:
          "Explore your great neighbourhood with us can’t stretch all the way so this needs a max width",
        description:
          "They will try to close the door on you, just open it. Lion! The other day the grass was brown, now it’s green because I ain’t give up. Never surrender.",
        imageAlt: "alt",
        imageSrc: "https://placehold.co/200x200",
        buttonLabel: "Primary CTA",
        buttonUrl: "/",
      },
      {
        type: "infopic",
        title:
          "Explore your great neighbourhood with us can’t stretch all the way so this needs a max width",
        description:
          "They will try to close the door on you, just open it. Lion! The other day the grass was brown, now it’s green because I ain’t give up. Never surrender.",
        imageAlt: "alt",
        imageSrc: "https://placehold.co/200x200",
        buttonLabel: "Primary CTA",
        buttonUrl: "[resource:1:1]",
      },
      {
        type: "infocards",
        variant: "cardsWithFullImages",
        title: "Section title ministry highlights",
        subtitle:
          "Section subtitle, maximum 150 chars. These are some of the things we are working on. As a ministry, we focus on delivering value to the members of public.",
        label: "This is a CTA",
        url: "/",
        cards: [
          {
            title: "Card with short title",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "Hover on me to see me change colors",
            url: "https://www.google.com",
            imageUrl:
              "https://images.unsplash.com/photo-1722260613137-f8f5ac432d69?q=80&w=3570&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "Testing a card with a larger image and no description",
            imageUrl: "https://placehold.co/500x500",
            imageAlt: "alt text",
          },
        ],
      },
      {
        type: "infocards",
        maxColumns: "3",
        title: "Section title ministry highlights",
        subtitle:
          "Section subtitle, maximum 150 chars. These are some of the things we are working on. As a ministry, we focus on delivering value to the members of public.",
        variant: "cardsWithImages",
        label: "This is a CTA",
        url: "/",
        cards: [
          {
            title: "Card with short title",
            url: "https://www.google.com",
            description:
              "Card description, 200 chars. In the kingdom of Veridonia, the government operates as a benevolent monarchy, guided by ancient traditions and the wisdom of its sovereign.",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "Hover on me to see me change colors",
            url: "https://www.google.com",
            description:
              "Card description, 200 chars. In the kingdom of Veridonia, the government operates as a benevolent monarchy, guided by ancient traditions and the wisdom of its sovereign.",
            imageUrl:
              "https://images.unsplash.com/photo-1722260613137-f8f5ac432d69?q=80&w=3570&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
            imageAlt: "alt text",
          },
          {
            title: "A yummy, tipsy evening at Duxton",
            url: "https://www.google.com",
            imageUrl: "https://placehold.co/200x300",
            imageAlt: "alt text",
          },
          {
            title: "Testing a card with a larger image and no description",
            imageUrl: "https://placehold.co/500x500",
            imageAlt: "alt text",
          },
        ],
      },
      {
        type: "infopic",
        title:
          "Explore your great neighbourhood with us can’t stretch all the way so this needs a max width",
        description:
          "They will try to close the door on you, just open it. Lion! The other day the grass was brown, now it’s green because I ain’t give up. Never surrender.",
        imageAlt: "alt",
        imageSrc: "https://placehold.co/200x200",
        buttonLabel: "Primary CTA",
        buttonUrl: "[resource:1:1]",
      },
      {
        type: "blockquote",
        quote:
          "I managed to experience new things: saw a dead fish in a plastic bag for the first time, which was an eye-opener because I never thought I would actually get to see something like this ever.",
        source: "Hannah Teo, Greenies ambassador",
        imageSrc: "https://placehold.co/600x600",
        imageAlt: "This is the alt text",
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
        type: "collectionblock",
        collectionReferenceLink: "[resource:1:2]",
        displayThumbnail: true,
        displayCategory: true,
        buttonLabel: "View all corrections",
      },
      {
        type: "blockquote",
        quote:
          "I managed to experience new things: saw a dead fish in a plastic bag for the first time, which was an eye-opener because I never thought I would actually get to see something like this ever.",
        source: "Hannah Teo, Greenies ambassador",
        imageSrc: "https://placehold.co/600x600",
        imageAlt: "This is the alt text",
      },
      {
        type: "contactinformation",
        title: "Contact the High Commission of Canberra",
        description:
          "Click “More ways to contact us” to find our address, fax number, and other contact details.",
        methods: [
          {
            method: "person",
            label: "Ambassador (Non-Resident)",
            values: ["Mr MOHAMMAD Alami Musa"],
          },
          {
            method: "address",
            label: "Chancery",
            values: [
              "c/o Ministry of Foreign Affairs",
              "Tanglin",
              "Singapore 248163",
            ],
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
            caption: "Got people use meh?",
          },
          {
            method: "email",
            label: "Email",
            values: [
              "do-not-reply@isomer.gov.sg",
              "do-not-reply-pelase@isomer.gov.sg",
            ],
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
          {
            label: "Telegram",
            values: ["https://t.me/isomer_gov_sg"],
          },
          {
            label: "WhatsApp",
            values: ["+65-63798000 (MFA)"],
          },
        ],
        url: "/",
        label: "More ways to contact us",
      },
      {
        type: "logocloud",
        title: "Our partners",
        images: [
          {
            src: "https://placehold.co/150",
            alt: "placeholder logo",
          },
          {
            src: "https://placehold.co/150",
            alt: "placeholder logo",
          },
          {
            src: "https://placehold.co/150",
            alt: "placeholder logo",
          },
        ],
      },
      {
        type: "antiscambanner",
      },
    ],
  }
}

export const Default: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Ministry of Trade and Industry",
      subtitle:
        "A leading global city of enterprise and talent, a vibrant nation of innovation and opportunity",
      buttonLabel: "Main CTA",
      buttonUrl: "/",
      secondaryButtonLabel: "Sub CTA",
      secondaryButtonUrl: "/",
    },
  }),
}

export const Dark: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Ministry of Trade and Industry",
      subtitle:
        "A leading global city of enterprise and talent, a vibrant nation of innovation and opportunity",
      buttonLabel: "Main CTA",
      buttonUrl: "/",
      secondaryButtonLabel: "Sub CTA",
      secondaryButtonUrl: "/",
    },
    isDarkVariant: true,
  }),
}

export const HeroBlock: Story = {
  // The full page exceeds Argos's capture pixel limit at 320px wide.
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "block",
      backgroundUrl: "/hero-banner.png",
      title: "Authorisations for new initiatives",
      subtitle:
        "Empowering the next generation to lead with courage, creativity, and community spirit. Today's youth are shaping tomorrow’s world — and the future looks bright.",
      buttonLabel: "Explore now",
      buttonUrl: "/",
      secondaryButtonLabel: "Explore now",
      secondaryButtonUrl: "/",
    },
  }),
}

const heroBlockCurvedHomepageProps = {
  type: "hero" as const,
  variant: "block" as const,
  backgroundUrl:
    "https://images.unsplash.com/photo-1725652264563-9f8eea4e2995?q=80&w=1887&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  title: "Block hero image position and edge",
  subtitle:
    "Use mobile and tablet viewports to check stack order and curved edges.",
  buttonLabel: "Main CTA",
  buttonUrl: "/",
  secondaryButtonLabel: "Sub CTA",
  secondaryButtonUrl: "/",
}

export const HeroBlockLeftCurved: Story = {
  name: "Curve+Left",
  // The full page exceeds the capture pixel limit at 320px wide.
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroBlockCurvedHomepageProps,
      blockImage: { imagePosition: "left", imageEdge: "curved" },
    },
  }),
}

export const HeroBlockRightCurved: Story = {
  name: "Curve+Right",
  // The full page exceeds the capture pixel limit at 320px wide.
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroBlockCurvedHomepageProps,
      blockImage: { imagePosition: "right", imageEdge: "curved" },
    },
  }),
}

export const HeroLargeImage: Story = {
  // The full page exceeds Argos's capture pixel limit at 320px wide.
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "largeImage",
      backgroundUrl: "/hero-banner.png",
      title: "Hi I am a ministry’s title keep it under 50 please",
      subtitle:
        "Max 250 chars please. A leading global city of enterprise and talent, a vibrant nation of innovation and opportunity. A leading global city of enterprise and talent, a vibrant nation of innovation and opportunity. A leading global city of enterprise",
      buttonLabel: "Learn more about us",
      buttonUrl: "/",
      secondaryButtonLabel: "Learn more about us",
      secondaryButtonUrl: "/",
    },
  }),
}

export const HeroFloating: Story = {
  // The full page exceeds Argos's capture pixel limit at 320px wide.
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "floating",
      backgroundUrl: "/hero-banner.png",
      title: "Youths, the future of our nation",
      subtitle:
        "Empowering the next generation to lead with courage, creativity, and community spirit. Today's youth are shaping tomorrow’s world — and the future looks bright.",
      buttonLabel: "Explore now",
      buttonUrl: "/",
      secondaryButtonLabel: "Explore now",
      secondaryButtonUrl: "/",
    },
  }),
}

export const HeroFloatingShortText: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "floating",
      backgroundUrl: "/hero-banner.png",
      title: "Short",
      subtitle: "Is Still Full Width",
      buttonLabel: "Explore now",
      buttonUrl: "/",
      secondaryButtonLabel: "Explore now",
      secondaryButtonUrl: "/",
    },
  }),
}

const homepageQuickLinksItems = [
  {
    icon: "stars" as const,
    title: "Explore Isomer's features",
    description:
      "Isomer is a website builder that helps government agencies create and maintain official websites easily.",
    buttonUrl: "/",
  },
  {
    icon: "line-chart" as const,
    title: "See how others use Isomer",
    description:
      "Browse websites built with Isomer across agencies and see what good government digital service looks like.",
    buttonUrl: "/",
  },
  {
    icon: "globe" as const,
    title: "Start building your site",
    description:
      "Get guidance on setting up your agency site, from content planning to launch.",
    buttonUrl: "/",
  },
  {
    icon: "users" as const,
    title: "Join the community",
    description:
      "Connect with other agencies using Isomer and learn from shared playbooks.",
    buttonUrl: "/",
  },
]

export const HeroGradientQuickLinks: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Set up a good government website, fast",
      subtitle:
        "Isomer is a website builder that helps government agencies create and maintain official websites easily.",
      actions: {
        layout: "quickLinks",
        title: "Get started",
        showIcon: true,
        items: homepageQuickLinksItems,
      },
    },
  }),
}

export const HeroGradientQuickLinksTwoItems: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Set up a good government website, fast",
      subtitle:
        "Isomer is a website builder that helps government agencies create and maintain official websites easily.",
      actions: {
        layout: "quickLinks",
        title: "Get started",
        showIcon: true,
        items: homepageQuickLinksItems.slice(0, 2),
      },
    },
  }),
}

// Minimal copy so tray width is driven by layout, not content length (see FloatingShortText).
export const HeroGradientQuickLinksTwoItemsShortText: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Title",
      subtitle: "Subtitle",
      actions: {
        layout: "quickLinks",
        title: "Tray",
        showIcon: true,
        items: [
          {
            icon: "stars",
            title: "One",
            description: "A",
            buttonUrl: "/",
          },
          {
            icon: "line-chart",
            title: "Two",
            description: "B",
            buttonUrl: "/",
          },
        ],
      },
    },
  }),
}

export const HeroGradientQuickLinksThreeItems: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Set up a good government website, fast",
      subtitle:
        "Isomer is a website builder that helps government agencies create and maintain official websites easily.",
      actions: {
        layout: "quickLinks",
        title: "Get started",
        showIcon: true,
        items: homepageQuickLinksItems.slice(0, 3),
      },
    },
  }),
}

export const HeroGradientQuickLinksNoTitle: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "gradient",
      backgroundUrl: "/hero-banner.png",
      title: "Set up a good government website, fast",
      subtitle:
        "Isomer is a website builder that helps government agencies create and maintain official websites easily.",
      actions: {
        layout: "quickLinks",
        showIcon: true,
        items: homepageQuickLinksItems,
      },
    },
  }),
}

export const HeroSearchbar: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "searchbar",
      title: "Temasek Polytechnic",
      subtitle:
        "APEX connects agencies and the public through a single, secure hub for Singapore’s government APIs.",
    },
  }),
}

export const HeroSearchbarWithImage: Story = {
  args: generateArgs({
    heroProps: {
      type: "hero",
      variant: "searchbar",
      title: "Temasek Polytechnic",
      subtitle:
        "APEX connects agencies and the public through a single, secure hub for Singapore’s government APIs.",
      backgroundUrl: "/hero-banner.png",
    },
  }),
}

const infoCardsCarouselHero = {
  type: "hero" as const,
  variant: "gradient" as const,
  backgroundUrl: "/hero-banner.png",
  title: "Ministry of Trade and Industry",
  subtitle: "A leading global city of enterprise and talent",
  buttonLabel: "Main CTA",
  buttonUrl: "/",
}

const infoCardsCarouselCards = [
  {
    title:
      "Testing for a card with a long line length that spans across two lines or more",
    description:
      "Explore Duxton with us and leave with a full belly, tipsy mind, and a happy smile.",
    imageUrl: "https://placehold.co/200x300",
    imageAlt: "alt text",
    url: "/faq",
  },
  {
    title: "Card with short title",
    description:
      "Card description, 200 chars. In the kingdom of Veridonia, the government operates as a benevolent monarchy.",
    imageUrl: "https://placehold.co/800x400",
    imageAlt: "alt text",
  },
  {
    title: "Hover on me to see me change colors",
    description: "Card description.",
    imageUrl: "https://placehold.co/800x200",
    imageAlt: "alt text",
    url: "https://www.google.com",
  },
  {
    title: "A non-placeholder image version",
    description: "This is an image that is added using a URL.",
    imageUrl: "https://placehold.co/500x500",
    imageAlt: "alt text",
    url: "https://www.google.com",
  },
  {
    title: "A neighbourhood programme",
    description:
      "Join a guided walk and leave with a few places worth coming back to.",
    imageUrl: "https://placehold.co/500x500",
    imageAlt: "alt text",
  },
  {
    title: "One more card past the first page",
    description: "The last page should sit flush with a hint on the left.",
    imageUrl: "https://placehold.co/500x500",
    imageAlt: "alt text",
  },
]

const infoCardsCarouselSection = {
  type: "infocards" as const,
  display: INFOCARDS_DISPLAY.carousel,
  maxColumns: "3" as const,
  title: "Section title ministry highlights",
  subtitle:
    "Section subtitle, maximum 150 chars. These are some of the things we are working on.",
}

export const InfoCardsCarousel: Story = {
  name: "InfoCards carousel (with image)",
  parameters: { argos: argosWithoutMobileSmall },
  args: {
    ...generateArgs({
      heroProps: infoCardsCarouselHero,
    }),
    content: [
      infoCardsCarouselHero,
      {
        ...infoCardsCarouselSection,
        variant: "cardsWithImages",
        cards: infoCardsCarouselCards.slice(0, INFOCARDS_CAROUSEL_MAX_CARDS),
      },
    ],
  },
}

export const InfoCardsCarouselWithoutImages: Story = {
  name: "InfoCards carousel (without images)",
  parameters: { argos: argosWithoutMobileSmall },
  args: {
    ...generateArgs({
      heroProps: infoCardsCarouselHero,
    }),
    content: [
      infoCardsCarouselHero,
      {
        ...infoCardsCarouselSection,
        variant: "cardsWithoutImages",
        cards: infoCardsCarouselCards.slice(0, INFOCARDS_CAROUSEL_MAX_CARDS),
      },
    ],
  },
}

export const InfoCardsCarouselFullImages: Story = {
  name: "InfoCards carousel (full images)",
  parameters: { argos: argosWithoutMobileSmall },
  args: {
    ...generateArgs({
      heroProps: infoCardsCarouselHero,
    }),
    content: [
      infoCardsCarouselHero,
      {
        ...infoCardsCarouselSection,
        variant: "cardsWithFullImages",
        cards: infoCardsCarouselCards.slice(0, INFOCARDS_CAROUSEL_MAX_CARDS),
      },
    ],
  },
}

const heroCarouselHomepageProps = {
  type: "hero" as const,
  variant: "carousel" as const,
  slides: [
    {
      backgroundUrl:
        "https://images.unsplash.com/photo-1725652264563-9f8eea4e2995?q=80&w=1887&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      title: "Set up good government websites, fast",
      subtitle:
        "Isomer is a website builder made for government teams. Pick a template, add your content, and publish.",
      buttonLabel: "Get started",
      buttonUrl: "/",
      secondaryButtonLabel: "Learn more",
      secondaryButtonUrl: "/",
    },
    {
      backgroundUrl:
        "https://images.unsplash.com/photo-1560114928-40f1f1eb26a0?q=80&w=3870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      title: "Built for the public sector",
      subtitle:
        "Meet accessibility, security, and branding requirements out of the box.",
    },
    {
      backgroundUrl:
        "https://images.unsplash.com/photo-1594318142972-1e2ea7487a3e?ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&q=80&w=1740",
      title: "Templates that already meet the bar",
      subtitle:
        "Start from a layout that handles accessibility, security, and branding.",
      buttonLabel: "Browse all website templates",
      buttonUrl: "/",
      secondaryButtonLabel: "Contact the Isomer team",
      secondaryButtonUrl: "/",
    },
    {
      backgroundUrl:
        "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      title: "Publish with confidence",
      subtitle:
        "Preview changes, collaborate with your team, and ship updates when you are ready.",
      buttonLabel: "See how publishing works",
      buttonUrl: "/",
    },
  ],
}

export const HeroCarouselBlockImageRight: Story = {
  // The full page exceeds Argos's capture pixel limit at 320px wide.
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroCarouselHomepageProps,
      carousel: {
        layout: HERO_CAROUSEL_LAYOUT.block,
        imagePosition: HERO_BLOCK_IMAGE_POSITION.right,
      },
    },
  }),
}

export const HeroCarouselBlockImageLeft: Story = {
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroCarouselHomepageProps,
      carousel: {
        layout: HERO_CAROUSEL_LAYOUT.block,
        imagePosition: HERO_BLOCK_IMAGE_POSITION.left,
      },
    },
  }),
}

export const HeroCarouselGradient: Story = {
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroCarouselHomepageProps,
      carousel: {
        layout: HERO_CAROUSEL_LAYOUT.gradient,
        contentAlignment: HERO_CAROUSEL_CONTENT_ALIGNMENT.left,
      },
    },
  }),
}

// Every slide is short so the content width comes from the layout, not the copy.
// The text must line up with the left edge of the blocks below.
export const HeroCarouselGradientShortText: Story = {
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroCarouselHomepageProps,
      slides: heroCarouselHomepageProps.slides.map(({ backgroundUrl }) => ({
        backgroundUrl,
        title: "Short",
        subtitle: "Is still full width",
      })),
      carousel: {
        layout: HERO_CAROUSEL_LAYOUT.gradient,
        contentAlignment: HERO_CAROUSEL_CONTENT_ALIGNMENT.left,
      },
    },
  }),
}

export const HeroCarouselGradientCenter: Story = {
  parameters: { argos: argosWithoutMobileSmall },
  args: generateArgs({
    heroProps: {
      ...heroCarouselHomepageProps,
      carousel: {
        layout: HERO_CAROUSEL_LAYOUT.gradient,
        contentAlignment: HERO_CAROUSEL_CONTENT_ALIGNMENT.center,
      },
    },
  }),
}
