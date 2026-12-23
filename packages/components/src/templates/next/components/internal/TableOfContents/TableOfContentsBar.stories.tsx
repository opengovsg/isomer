import type { Meta, StoryObj } from "@storybook/react-vite"
import type { TableOfContentsProps } from "~/interfaces"
import { expect, userEvent, waitFor } from "storybook/test"

import { withArgosModes } from "@isomer/storybook-config"

import { TableOfContentsBar } from "./TableOfContentsBar"

const toId = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")

const toItems = (headings: string[]): TableOfContentsProps["items"] =>
  headings.map((content) => ({ content, anchorLink: `#${toId(content)}` }))

// A plain page under the bar, so the sticky position, the current section and
// the jumps can be tried by scrolling. The page uses the Content layout's
// container and column (Content.tsx), so the bar lines up with the content
// as it does on a real page.
const PageWithSections = ({ items }: TableOfContentsProps) => (
  <div className="min-h-screen bg-base-canvas">
    <div className="mx-auto max-w-screen-xl px-6 py-10 md:px-10">
      <h1 className="prose-display-lg text-base-content-strong">Page title</h1>
    </div>
    <TableOfContentsBar items={items} />
    <div className="mx-auto grid max-w-screen-xl grid-cols-12 px-6 py-12 md:px-10 md:py-16 lg:gap-6 xl:gap-10">
      <div className="col-span-12 flex flex-col gap-16 break-words lg:col-span-9 lg:mr-24">
        {items.map(({ anchorLink, content }) => (
          <section key={anchorLink} className="flex flex-col gap-4">
            <h2
              id={anchorLink.slice(1)}
              className="prose-display-md text-base-content-strong"
            >
              {content}
            </h2>
            <p className="prose-body-base text-base-content">
              This section holds the content for the heading above. It is long
              enough to scroll, so the bar can show which section you are in.
            </p>
            <div className="h-80 rounded bg-base-canvas-alt" />
          </section>
        ))}
      </div>
    </div>
  </div>
)

const meta: Meta<typeof TableOfContentsBar> = {
  title: "Next/Internal Components/TableOfContentsBar",
  component: TableOfContentsBar,
  render: (args) => <PageWithSections {...args} />,
  parameters: {
    layout: "fullscreen",
    argos: withArgosModes(["mobile", "tablet", "desktop"]),
    themes: {
      themeOverride: "Isomer Next",
    },
  },
}
export default meta
type Story = StoryObj<typeof TableOfContentsBar>

// Short headings of a few words: a row from tablet width up, the menu on phones.
export const ShortHeadings: Story = {
  args: {
    items: toItems([
      "Who can apply",
      "What you get",
      "How to apply",
      "After you apply",
      "Contact us",
    ]),
  },
}

// Long headings do not fit on one line, so the bar is the "On this page" menu
// at every width. Menu items wrap and are never cut off.
export const LongHeadings: Story = {
  args: {
    items: toItems([
      "Who can apply for the grant",
      "What the grant covers and what it does not",
      "How much funding you can receive",
      "Documents to prepare before you apply",
      "How to submit your application",
      "What happens after you apply",
      "Appeals and requests for review",
      "Contact us about your application",
    ]),
  },
}

// FAQ pages where every question is a section heading.
export const Questions: Story = {
  args: {
    items: toItems([
      "Do I need to register before I start practising, or can I register after my first project?",
      "My company is already licensed. Can the licence be extended to cover another discipline if we hire engineers in that field?",
      "How long does it take to process an application, and what happens if I do not hear back within 6 weeks?",
      "Who do I contact if my question is not answered here?",
    ]),
  },
  // A long current section is cut to one line, so the closed menu stays
  // inside the bar instead of running into its divider. Checked with a long
  // question as the current section.
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    doc.querySelectorAll("h2")[1]?.scrollIntoView()

    await waitFor(async () => {
      const summary = doc.querySelector("summary")
      const bar = summary?.closest<HTMLElement>(".sticky")
      await expect(summary?.textContent).toContain(
        "My company is already licensed",
      )
      await expect(summary?.offsetHeight).toBeLessThanOrEqual(
        bar?.offsetHeight ?? 0,
      )
    })
  },
}

// A paragraph used as a heading: the open menu cuts it at 3 lines with "…",
// so one link cannot fill the menu. Shorter headings stay whole.
export const VeryLongHeading: Story = {
  args: {
    items: toItems([
      "Eligibility",
      "Under the scheme, a company that is already licensed may apply to extend its licence to cover another engineering discipline, provided that it has hired at least one registered professional engineer in that discipline, that the engineer is employed full time, and that the company has no outstanding penalties under the Act at the time of application",
      "How to apply",
      "Contact us",
    ]),
  },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const summary = doc.querySelector("summary")
    if (!summary) throw new Error("Expected the bar to show as a menu")
    await userEvent.click(summary)

    await waitFor(async () => {
      const links = [...doc.querySelectorAll<HTMLElement>("details li a span")]
      await expect(links).toHaveLength(4)
      const [short, long] = links
      if (!short || !long) throw new Error("Expected the menu's links")
      const lineHeight = parseFloat(
        doc.defaultView?.getComputedStyle(long).lineHeight ?? "0",
      )
      // The long link is cut to 3 lines; a short one keeps its single line.
      await expect(long.offsetHeight).toBeLessThanOrEqual(
        Math.ceil(lineHeight * 3),
      )
      await expect(short.offsetHeight).toBeLessThanOrEqual(
        Math.ceil(lineHeight),
      )
    })
  },
}

// Many links: the open menu has a maximum height and scrolls inside.
export const ManyLinks: Story = {
  args: {
    items: toItems([
      "Anaesthesiology",
      "Cardiology",
      "Cardiothoracic surgery",
      "Dermatology",
      "Diagnostic radiology",
      "Emergency medicine",
      "Endocrinology",
      "Gastroenterology",
      "General surgery",
      "Geriatric medicine",
      "Haematology",
      "Infectious diseases",
      "Internal medicine",
      "Medical oncology",
      "Neurology",
      "Neurosurgery",
      "Nuclear medicine",
      "Obstetrics and gynaecology",
      "Ophthalmology",
      "Orthopaedic surgery",
      "Paediatric medicine",
      "Psychiatry",
      "Rehabilitation medicine",
      "Urology",
    ]),
  },
}
