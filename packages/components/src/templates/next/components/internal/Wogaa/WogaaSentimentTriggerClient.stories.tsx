import type { Meta, StoryObj } from "@storybook/react-vite"
import type { SentimentPromptState } from "~/utils/sentimentPromptState"
import { expect, waitFor, within } from "storybook/test"
import { getSingaporeDateYYYYMMDD } from "~/utils/getSingaporeDate"

import {
  WOGAA_SENTIMENT_STATE_STORAGE_KEY,
  WogaaSentimentTriggerClient,
} from "./WogaaSentimentTriggerClient"

const POPUP_SHOWN_TEXT = "Mock WOGAA Sentiments pop-up shown"

// Stand-in for wogaa.js: renders a marker instead of WOGAA's real pop-up
const mockWogaa = () => {
  window.wogaaCustom = {
    sentiments: {
      showRatingPopup: () => {
        const marker = document.createElement("p")
        marker.textContent = POPUP_SHOWN_TEXT
        marker.setAttribute("data-testid", "mock-wogaa-popup")
        document.body.appendChild(marker)
      },
    },
  }
}

const removeMockPopups = () => {
  document
    .querySelectorAll("[data-testid='mock-wogaa-popup']")
    .forEach((node) => node.remove())
}

const seedState = (state: Partial<SentimentPromptState>) => {
  localStorage.setItem(
    WOGAA_SENTIMENT_STATE_STORAGE_KEY,
    JSON.stringify({
      date: getSingaporeDateYYYYMMDD(),
      hasRated: false,
      askCount: 0,
      pagesSinceLastAsk: 0,
      ...state,
    }),
  )
}

const readState = () =>
  JSON.parse(
    localStorage.getItem(WOGAA_SENTIMENT_STATE_STORAGE_KEY) ?? "null",
  ) as SentimentPromptState | null

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const meta: Meta<typeof WogaaSentimentTriggerClient> = {
  title: "Next/Internal Components/WogaaSentimentTrigger",
  component: WogaaSentimentTriggerClient,
  beforeEach: () => {
    localStorage.removeItem(WOGAA_SENTIMENT_STATE_STORAGE_KEY)
    removeMockPopups()
    mockWogaa()

    return () => {
      delete window.wogaaCustom
      removeMockPopups()
      localStorage.removeItem(WOGAA_SENTIMENT_STATE_STORAGE_KEY)
    }
  },
  args: {
    permalink: "/news/story-page",
    isAutoTriggerPage: true,
    // Shortened from the real 60s so the story is quick to check
    delayMs: 1000,
    scrollDepthThreshold: 0.75,
    maxAsks: 2,
    pagesBetweenAsks: 3,
  },
  // Seeds the shared state during render rather than in `beforeEach`, as
  // Storybook's global mockdate decorator only fixes the date while rendering
  decorators: [
    (Story, { parameters }) => {
      const sentimentState = parameters.sentimentState as
        | Partial<SentimentPromptState>
        | undefined
      if (sentimentState) {
        seedState(sentimentState)
      }
      return <Story />
    },
  ],
  parameters: {
    themes: {
      themeOverride: "Isomer Next",
    },
  },
  render: (args) => (
    <>
      <WogaaSentimentTriggerClient {...args} />
      <p className="prose-body-base p-4">
        The mock pop-up appears after {args.delayMs / 1000}s, or once you scroll
        past {args.scrollDepthThreshold * 100}% of the page, whichever is first.
      </p>
      <div style={{ height: "300vh" }} />
    </>
  ),
}
export default meta
type Story = StoryObj<typeof meta>

export const TimerTrigger: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(
      () => expect(body.getByText(POPUP_SHOWN_TEXT)).toBeInTheDocument(),
      { timeout: 3000 },
    )
    await expect(readState()).toMatchObject({ askCount: 1 })
  },
}

export const ScrollTrigger: Story = {
  args: {
    // Long enough that only scrolling can trigger it within the test
    delayMs: 60_000,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const { documentElement } = canvasElement.ownerDocument
    documentElement.scrollTop = documentElement.scrollHeight
    canvasElement.ownerDocument.defaultView?.dispatchEvent(new Event("scroll"))

    await waitFor(
      () => expect(body.getByText(POPUP_SHOWN_TEXT)).toBeInTheDocument(),
      { timeout: 3000 },
    )
  },
}

// Asked once, then 4 more pages: this is the 4th, so 3 pages are in between
export const SecondAskAfterEnoughPages: Story = {
  parameters: { sentimentState: { askCount: 1, pagesSinceLastAsk: 3 } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(
      () => expect(body.getByText(POPUP_SHOWN_TEXT)).toBeInTheDocument(),
      { timeout: 3000 },
    )
    await expect(readState()).toMatchObject({
      askCount: 2,
      pagesSinceLastAsk: 0,
    })
  },
}

// Asked on this page, then the visitor reloads it: not counted as a new page
export const ReloadIsNotCounted: Story = {
  parameters: {
    sentimentState: {
      askCount: 1,
      pagesSinceLastAsk: 3,
      lastCountedPage: "/news/story-page",
    },
  },
  args: { delayMs: 200 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await wait(1000)
    await expect(body.queryByText(POPUP_SHOWN_TEXT)).not.toBeInTheDocument()
    await expect(readState()).toMatchObject({ pagesSinceLastAsk: 3 })
  },
}

// Asked once, then only 1 more page: too soon to ask again
export const TooSoonForSecondAsk: Story = {
  parameters: { sentimentState: { askCount: 1, pagesSinceLastAsk: 0 } },
  args: { delayMs: 200 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await wait(1000)
    await expect(body.queryByText(POPUP_SHOWN_TEXT)).not.toBeInTheDocument()
    await expect(readState()).toMatchObject({ pagesSinceLastAsk: 1 })
  },
}

export const AskedTwiceToday: Story = {
  parameters: { sentimentState: { askCount: 2, pagesSinceLastAsk: 10 } },
  args: { delayMs: 200 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await wait(1000)
    await expect(body.queryByText(POPUP_SHOWN_TEXT)).not.toBeInTheDocument()
    // The page was still counted, so the limit was checked rather than skipped
    await expect(readState()).toMatchObject({
      askCount: 2,
      pagesSinceLastAsk: 11,
      lastCountedPage: "/news/story-page",
    })
  },
}

export const AlreadyRated: Story = {
  parameters: { sentimentState: { hasRated: true } },
  args: { delayMs: 200 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await wait(1000)
    await expect(body.queryByText(POPUP_SHOWN_TEXT)).not.toBeInTheDocument()
    // The page was still counted, so the rating was checked rather than skipped
    await expect(readState()).toMatchObject({
      hasRated: true,
      askCount: 0,
      lastCountedPage: "/news/story-page",
    })
  },
}

// A page that never opens the pop-up itself, e.g. the homepage, still records
// ratings made via the WOGAA widget
export const RatingOnManualPageStopsAsking: Story = {
  args: { isAutoTriggerPage: false, delayMs: 200 },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    canvasElement.ownerDocument.dispatchEvent(
      new CustomEvent("ratingSubmit", { bubbles: true, composed: true }),
    )
    await wait(1000)
    await expect(body.queryByText(POPUP_SHOWN_TEXT)).not.toBeInTheDocument()
    await expect(readState()).toMatchObject({ hasRated: true })
  },
}
