import type { Meta, StoryObj } from "@storybook/react-vite"
import type { TimelineProps } from "~/interfaces"
import { generateSiteConfig } from "~/stories/helpers"

import { withArgosModes } from "@isomer/storybook-config"

import { Timeline } from "./Timeline"

const meta: Meta<TimelineProps> = {
  title: "Next/Components/Timeline",
  component: Timeline,
  argTypes: {},
  parameters: {
    themes: {
      themeOverride: "Isomer Next",
    },
    argos: {
      ...withArgosModes(["desktop", "mobile"]),
    },
  },
  args: {
    site: generateSiteConfig(),
    layout: "content",
    headingLevel: 2,
  },
}
export default meta
type Story = StoryObj<TimelineProps>

// Text only, one sentence per entry, no titles. Most agency history pages
// look like this.
export const TextOnly: Story = {
  args: {
    title: "2001 to 2010",
    entries: [
      {
        date: "2001",
        title: "First overseas office",
        description:
          "The agency opens its first overseas office to support companies expanding abroad.",
      },
      {
        date: "2004",
        title: "A second office and a first partnership",
        description:
          "A second office opens, and the first regional partnership agreement is signed.",
      },
      {
        date: "2007",
        title: "Grant scheme for small businesses",
        description:
          "The grant scheme for small businesses starts. More than 400 companies apply in the first year.",
      },
      {
        date: "2010",
        title: "A new headquarters",
        description: "The agency moves to its current headquarters.",
      },
    ],
  },
}

// The block title is optional. With no title there is no heading. Entry
// titles stay one level below where the block title would have been.
export const NoTitle: Story = {
  args: {
    entries: [
      {
        date: "1970",
        title: "The board is formed",
        description: "Twelve staff start work in a rented office.",
      },
      {
        date: "1984",
        title: "The board moves to its own building",
      },
      {
        date: "2001",
        title: "The first overseas office opens",
      },
    ],
  },
}

export const WithImages: Story = {
  args: {
    title: "1981 to 1990",
    subtitle: "The first decade, from a new terminal to a new statutory board.",
    entries: [
      {
        date: "1981",
        imageSrc: "https://placehold.co/900x600",
        imageAlt: "Passengers in the departure hall on opening day",
        imageCaption: "Image source: National Archives",
        title: "The first terminal opens",
        description:
          "Passengers use it from July, six years after construction began.",
      },
      {
        date: "1984",
        title: "The authority becomes a statutory board",
      },
      {
        date: "1986",
        imageSrc: "https://placehold.co/900x600",
        imageAlt: "Aerial view of the second runway under construction",
        title: "A second runway",
        description:
          "Work starts on a second runway to handle the growth in flights.",
      },
      {
        date: "1990",
        title: "The second terminal opens",
      },
    ],
  },
}

// A title on each entry, for key dates such as an application window.
export const WithTitles: Story = {
  args: {
    title: "Key dates",
    subtitle: "Submit your entry before the closing date.",
    entries: [
      {
        date: "1 January 2027",
        title: "Submissions open",
        description: "See the competition page for the rules.",
      },
      {
        date: "January to May 2027",
        title: "Competition period",
        description: "Sharing sessions are held in Terms 1 and 2.",
      },
      {
        date: "28 May 2027",
        title: "Submissions close",
        description: "All entries must reach the organisers by this date.",
      },
      {
        date: "End August 2027",
        title: "Results announced",
        description: "Winners are told by email.",
      },
    ],
  },
}

// Entries that repeat the date above show the date once, with a smaller
// marker.
export const RepeatedDates: Story = {
  args: {
    title: "2010 to 2012",
    entries: [
      {
        date: "27 September 2010",
        title: "Joint commission agreed",
        description: "The two countries agree to set up a joint commission.",
      },
      {
        date: "27 September 2010",
        title: "Agreement on avoiding double taxation signed",
      },
      {
        date: "27 September 2010",
        title: "Cultural exchange programme announced",
      },
      {
        date: "March 2012",
        title: "The commission holds its first meeting",
      },
    ],
  },
}

// "Resize image to fit" shows a tall image whole inside the 3:2 frame.
export const ImageResizedToFit: Story = {
  args: {
    title: "Our crest",
    entries: [
      {
        date: "1965",
        imageSrc: "https://placehold.co/400x600",
        imageAlt: "The first crest, a shield with a lion at its centre",
        imageFit: "contain",
        title: "The first crest",
        description: "The crest is adopted in the year of independence.",
      },
      {
        date: "1998",
        imageSrc: "https://placehold.co/400x600",
        imageAlt: "The same tall picture, cropped to fill the frame",
        title: "Cropped for comparison",
        description:
          "Without the option, a tall image is cropped to fill the frame.",
      },
    ],
  },
}

const imageAdjustment: NonNullable<
  TimelineProps["entries"][number]["imageSrcImageAdjustment"]
> = {
  crop: { x: 0, y: 0, width: 1, height: 1 },
  focal: { x: 1, y: 1 },
  originalKey: "original.png",
}

// The focal point set in Studio's image adjustment modal moves the image
// inside the frame. Here it is the bottom-right corner.
export const ImageWithFocalPoint: Story = {
  args: {
    title: "Focal point",
    entries: [
      {
        date: "2020",
        imageSrc: "https://placehold.co/600x1200",
        imageAlt: "A tall picture anchored to its bottom edge",
        imageSrcImageAdjustment: imageAdjustment,
        title: "Anchored to the bottom",
        description: "The frame shows the bottom of the picture.",
      },
    ],
  },
}

export const LongContent: Story = {
  args: {
    title:
      "A very long timeline title that runs over more than one line to check that it wraps",
    subtitle:
      "A long description under the title. It explains what the timeline covers and why it matters, and it also needs to wrap onto several lines on a phone.",
    entries: [
      {
        date: "Between the first quarter of 2026 and the last quarter of 2027",
        imageSrc: "https://placehold.co/900x600",
        imageAlt: "Placeholder picture",
        imageCaption:
          "A long caption with a credit line. Image source: a library with a very long name, used with permission from the collection's owner.",
        title:
          "An entry title that is much longer than usual and has to wrap as well",
        description:
          "Averyveryveryveryveryveryveryveryveryveryveryveryverylongwordwithnospaces. This description is longer than most. It keeps going so that we can see how a long paragraph sits next to the image on a wide screen and under it on a phone. It should stay readable and should not push the page sideways.",
      },
      {
        date: "2028",
        title: "Line breaks are kept",
        description: "First paragraph.\n\nSecond paragraph after a blank line.",
      },
    ],
  },
}

export const SingleEntry: Story = {
  args: {
    title: "Founded",
    entries: [{ date: "1 April 1970", title: "The board is formed" }],
  },
}
