import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { page } from "vitest/browser"
import { INFOCARDS_CAROUSEL_MAX_CARDS, INFOCARDS_DISPLAY } from "~/interfaces"
import { generateSiteConfig } from "~/stories/helpers"

import { SLIDE_DATA_ATTRIBUTE } from "./CarouselWrapperClient"
import { InfoCards } from "./InfoCards"

const cards = Array.from(
  { length: INFOCARDS_CAROUSEL_MAX_CARDS },
  (_, index) => ({
    title: `Card ${index + 1}`,
    description: "A short description.",
  }),
)

const renderCarousel = () => {
  const view = render(
    <div style={{ width: 1280 }}>
      <InfoCards
        type="infocards"
        site={generateSiteConfig()}
        layout="homepage"
        maxColumns="3"
        display={INFOCARDS_DISPLAY.carousel}
        variant="cardsWithoutImages"
        title="Section title"
        headingLevel={2}
        cards={cards}
      />
    </div>,
  )

  return view
}

const pageToEnd = (next: HTMLElement) => {
  for (let step = 0; step < 30 && !next.hasAttribute("disabled"); step++) {
    act(() => {
      next.focus()
      next.click()
    })
  }
}

const querySlides = (container: HTMLElement) => [
  ...container.querySelectorAll(`[${SLIDE_DATA_ATTRIBUTE}]`),
]

beforeEach(async () => {
  await page.viewport(1280, 800)
})

describe("InfoCards carousel paging", () => {
  it("disables Next and hides earlier slides on the last page", async () => {
    // Arrange
    const { container } = renderCarousel()
    const next = await screen.findByRole("button", { name: "Next page" })

    // Act
    pageToEnd(next)

    // Assert
    const slides = querySlides(container)
    const firstInteractive = slides.findIndex(
      (slide) => !slide.hasAttribute("inert"),
    )
    expect(next.hasAttribute("disabled")).toBe(true)
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Previous page" }),
    )
    expect(container.querySelector("[data-fade-side='left']")).toBeTruthy()
    expect(firstInteractive).toBeGreaterThan(0)
    expect(
      slides
        .slice(firstInteractive)
        .every((slide) => !slide.hasAttribute("inert")),
    ).toBe(true)
    expect(slides.some((slide) => slide.hasAttribute("inert"))).toBe(true)
    expect(screen.getByRole("status").textContent).toMatch(/^Page (\d+) of \1$/)

    const track = slides[0]?.parentElement
    const viewport = track?.parentElement
    expect(track).toBeTruthy()
    expect(viewport).toBeTruthy()
    await expect
      .poll(() => slides[0]!.getBoundingClientRect().left)
      .toBeLessThan(viewport!.getBoundingClientRect().left)
    const lastVisible = slides
      .filter((slide) => !slide.hasAttribute("inert"))
      .at(-1)
    expect(lastVisible).toBeTruthy()
    await expect
      .poll(() =>
        Math.abs(
          lastVisible!.getBoundingClientRect().right -
            viewport!.getBoundingClientRect().right,
        ),
      )
      .toBeLessThanOrEqual(2)
  })

  it("returns to the first page from a page dot", async () => {
    // Arrange
    const { container } = renderCarousel()
    pageToEnd(await screen.findByRole("button", { name: "Next page" }))

    // Act
    act(() => {
      screen.getByRole("button", { name: /^Go to page 1 of / }).click()
    })

    // Assert
    expect(
      screen
        .getByRole("button", { name: "Previous page" })
        .hasAttribute("disabled"),
    ).toBe(true)
    expect(screen.getByRole("status").textContent).toMatch(/^Page 1 of /)
    expect(container.querySelector("[data-fade-side='right']")).toBeTruthy()
  })

  it("shows cards 3, 4, and 5 on the last page of five", async () => {
    // Arrange
    await page.viewport(1280, 800)
    const fiveCards = Array.from({ length: 5 }, (_, index) => ({
      title: `Card ${index + 1}`,
      description: "A short description.",
    }))
    const { container } = render(
      <div style={{ width: 1280 }}>
        <InfoCards
          type="infocards"
          site={generateSiteConfig()}
          layout="homepage"
          maxColumns="3"
          display={INFOCARDS_DISPLAY.carousel}
          variant="cardsWithoutImages"
          title="Section title"
          headingLevel={2}
          cards={fiveCards}
        />
      </div>,
    )
    const next = await screen.findByRole("button", { name: "Next page" })

    // Act
    act(() => {
      next.click()
    })

    // Assert
    const slides = querySlides(container)
    expect(
      slides.flatMap((slide, index) =>
        slide.hasAttribute("inert") ? [] : [index],
      ),
    ).toEqual([2, 3, 4])
  })

  it("recomputes pages and rescues focus when resizing across breakpoints", async () => {
    // Arrange
    const linkedCards = cards.map((card, index) => ({
      ...card,
      url: `https://example.com/${index + 1}`,
    }))
    const { container } = render(
      <InfoCards
        type="infocards"
        site={generateSiteConfig()}
        layout="homepage"
        maxColumns="3"
        display={INFOCARDS_DISPLAY.carousel}
        variant="cardsWithoutImages"
        title="Section title"
        headingLevel={2}
        cards={linkedCards}
      />,
    )
    const slides = querySlides(container)
    const thirdCardLink = slides[2]?.querySelector<HTMLElement>("a")
    expect(thirdCardLink).toBeTruthy()
    thirdCardLink!.focus()
    expect(document.activeElement).toBe(thirdCardLink)

    // Act
    await page.viewport(768, 800)

    // Assert
    await expect
      .poll(() => screen.queryByRole("button", { name: "Go to page 3 of 3" }))
      .toBeTruthy()
    expect(slides[2]!.hasAttribute("inert")).toBe(true)
    expect(document.activeElement).not.toBe(thirdCardLink)
    expect(container.contains(document.activeElement)).toBe(true)
  })

  it("moves focus to the current dot and updates status when a focused dot unmounts on resize", async () => {
    // Arrange
    await page.viewport(375, 800)
    render(
      <InfoCards
        type="infocards"
        site={generateSiteConfig()}
        layout="homepage"
        maxColumns="3"
        display={INFOCARDS_DISPLAY.carousel}
        variant="cardsWithoutImages"
        title="Section title"
        headingLevel={2}
        cards={cards}
      />,
    )
    const sixthDot = await screen.findByRole("button", {
      name: "Go to page 6 of 6",
    })
    act(() => {
      sixthDot.focus()
      sixthDot.click()
    })
    expect(document.activeElement).toBe(sixthDot)
    expect(screen.getByRole("status").textContent).toBe("Page 6 of 6")

    // Act
    await page.viewport(1280, 800)

    // Assert
    await expect
      .poll(() => screen.queryByRole("button", { name: "Go to page 2 of 2" }))
      .toBeTruthy()
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Go to page 2 of 2" }),
    )
    expect(screen.getByRole("status").textContent).toBe("Page 2 of 2")
  })

  it("falls back to carousel root and clears status when controls unmount on resize", async () => {
    // Arrange
    await page.viewport(768, 800)
    const { container } = render(
      <InfoCards
        type="infocards"
        site={generateSiteConfig()}
        layout="homepage"
        maxColumns="3"
        display={INFOCARDS_DISPLAY.carousel}
        variant="cardsWithoutImages"
        title="Section title"
        headingLevel={2}
        cards={cards.slice(0, 3)}
      />,
    )
    const secondDot = await screen.findByRole("button", {
      name: "Go to page 2 of 2",
    })
    act(() => {
      secondDot.focus()
      secondDot.click()
    })
    expect(document.activeElement).toBe(secondDot)
    expect(screen.getByRole("status").textContent).toBe("Page 2 of 2")

    // Act
    await page.viewport(1280, 800)

    // Assert
    await expect
      .poll(() => screen.queryByRole("button", { name: "Next page" }))
      .toBeNull()
    expect(container.contains(document.activeElement)).toBe(true)
    expect(screen.getByRole("status").textContent).toBe("")
  })

  it("swipes between pages on mobile without wrapping or following the card link", async () => {
    // Arrange
    await page.viewport(375, 800)
    const { container } = render(
      <InfoCards
        type="infocards"
        site={generateSiteConfig()}
        layout="homepage"
        maxColumns="3"
        display={INFOCARDS_DISPLAY.carousel}
        variant="cardsWithoutImages"
        title="Section title"
        headingLevel={2}
        cards={cards.map((card) => ({ ...card, url: "https://example.com" }))}
      />,
    )
    await screen.findByRole("button", { name: "Next page" })
    const slide = querySlides(container)[0]!
    const viewport = slide.parentElement!.parentElement!
    const link = slide.querySelector("a")!
    const onClick = vi.fn((event: Event) => event.preventDefault())
    link.addEventListener("click", onClick)
    const swipe = (target: Element, from: number, to: number) => {
      const touch = { pointerId: 1, pointerType: "touch", clientY: 100 }
      fireEvent.pointerDown(target, { ...touch, clientX: from })
      fireEvent.pointerUp(target, { ...touch, clientX: to })
    }
    const status = () => screen.getByRole("status").textContent

    // Act + Assert
    expect(getComputedStyle(viewport).touchAction).toBe("pan-y pinch-zoom")

    link.focus()
    swipe(link, 200, 100)
    fireEvent.click(link)
    expect(status()).toBe("Page 2 of 6")
    expect(onClick).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Go to page 2 of 6" }),
    )

    swipe(viewport, 100, 200)
    expect(status()).toBe("Page 1 of 6")

    swipe(viewport, 100, 200)
    expect(status()).toBe("Page 1 of 6")

    for (let i = 0; i < 6; i++) swipe(viewport, 200, 100)
    expect(status()).toBe("Page 6 of 6")
  })

  const renderLinkedCarousel = async () => {
    const { container } = render(
      <InfoCards
        type="infocards"
        site={generateSiteConfig()}
        layout="homepage"
        maxColumns="3"
        display={INFOCARDS_DISPLAY.carousel}
        variant="cardsWithoutImages"
        title="Section title"
        headingLevel={2}
        cards={cards.map((card) => ({ ...card, url: "https://example.com" }))}
      />,
    )
    await screen.findByRole("button", { name: "Next page" })
    return querySlides(container).map((slide) => slide.querySelector("a")!)
  }

  const swipeLeft = (target: Element) => {
    const touch = { pointerId: 1, pointerType: "touch", clientY: 100 }
    fireEvent.pointerDown(target, { ...touch, clientX: 200 })
    fireEvent.pointerUp(target, { ...touch, clientX: 100 })
  }

  it("does not scroll the page when a swipe moves focus to the dots", async () => {
    // Arrange
    await page.viewport(375, 200)
    const [firstLink] = await renderLinkedCarousel()
    firstLink!.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    const dot = screen.getByRole("button", { name: "Go to page 2 of 6" })
    expect(dot.getBoundingClientRect().top).toBeGreaterThan(window.innerHeight)

    // Act
    swipeLeft(firstLink!)

    // Assert
    expect(document.activeElement).toBe(dot)
    expect(window.scrollY).toBe(0)
  })

  it("follows a card link activated by keyboard after a swipe that sent no click", async () => {
    // Arrange
    await page.viewport(375, 800)
    const [firstLink, secondLink] = await renderLinkedCarousel()
    const onClick = vi.fn((event: Event) => event.preventDefault())
    secondLink!.addEventListener("click", onClick)
    swipeLeft(firstLink!)
    await new Promise((resolve) => setTimeout(resolve, 600))

    // Act
    // Pressing Enter on a link sends a click with no pointerdown before it.
    fireEvent.click(secondLink!)

    // Assert
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("does not change page on a mouse drag", async () => {
    // Arrange
    const { container } = renderCarousel()
    const previous = await screen.findByRole("button", {
      name: "Previous page",
    })
    const slide = querySlides(container)[0]!
    const mouse = { pointerId: 1, pointerType: "mouse", clientY: 100 }

    // Act
    fireEvent.pointerDown(slide, { ...mouse, clientX: 200 })
    fireEvent.pointerUp(slide, { ...mouse, clientX: 100 })

    // Assert
    expect(previous.hasAttribute("disabled")).toBe(true)
    expect(slide.hasAttribute("inert")).toBe(false)
  })
})
