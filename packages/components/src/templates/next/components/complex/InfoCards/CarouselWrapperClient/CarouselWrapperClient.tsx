"use client"

import type { ComponentProps, CSSProperties, ReactNode } from "react"
import type { IconType } from "react-icons"
import type { VariantProps } from "tailwind-variants"
import { Children, forwardRef, useRef } from "react"
import { flushSync } from "react-dom"
import { BiChevronLeft, BiChevronRight } from "react-icons/bi"
import { INFOCARD_VARIANT } from "~/interfaces/complex/InfoCards/constants"
import { tv } from "~/lib/tv"

import { CARDS_PER_PAGE_CSS_VAR, SLIDE_DATA_ATTRIBUTE } from "./constants"
import { useNavigation } from "./useNavigation"

// Written in full so Tailwind extracts every utility. The custom property name
// has to match what `useNavigation` reads back.
const viewportClass =
  "relative overflow-hidden [--card-width:calc((100cqi-var(--sliver)-(var(--cards-per-page)-1)*var(--gap))/var(--cards-per-page))] [--cards-per-page:1] [--has-next:min(1,max(0,var(--card-count)-var(--cards-per-page)))] [--sliver:calc((var(--gap)+5rem)*var(--has-next))] [container-type:inline-size] md:[--cards-per-page:2] lg:[--cards-per-page:3] lg:[--sliver:calc(8.75rem*var(--has-next))]"

if (!viewportClass.includes(CARDS_PER_PAGE_CSS_VAR)) {
  throw new Error(
    `Carousel viewport classes must set ${CARDS_PER_PAGE_CSS_VAR}`,
  )
}

const carouselStyles = tv({
  slots: {
    // The next card starts after the gap, so the sliver is that gap plus the
    // visible slice. Below lg the slice is 5rem, wider than the fade, or the
    // gradient covers the card. From lg the sliver is the 8.75rem (140px) edge
    // fade. The fade itself is only the outer edge: 24px, 40px from md, 140px
    // from lg. `--has-next` is 0 when every card already fits, so that sliver
    // is not reserved.
    viewport: viewportClass,
    track:
      "ease flex gap-[var(--gap)] transition-transform duration-300 motion-reduce:transition-none",
    slide: "flex w-[var(--card-width)] shrink-0 flex-col",
    fade: "pointer-events-none absolute inset-y-0 z-10 w-6 md:w-10 lg:w-[8.75rem]",
  },
  variants: {
    variant: {
      [INFOCARD_VARIANT.default]: {
        viewport: "[--gap:2rem]",
      },
      [INFOCARD_VARIANT.bold]: {
        viewport: "[--gap:0.25rem]",
      },
      [INFOCARD_VARIANT.block]: {
        viewport: "[--gap:1.75rem]",
      },
    },
    fadeSide: {
      right: {
        fade: "right-0 bg-gradient-to-l from-base-canvas to-transparent",
      },
      left: {
        fade: "left-0 bg-gradient-to-r from-base-canvas to-transparent",
      },
    },
  },
  defaultVariants: {
    variant: INFOCARD_VARIANT.default,
  },
})

const carousel = carouselStyles()

const dotStyles = tv({
  base: "block h-2.5 w-2.5 rounded-full bg-base-content-light transition-[width,background-color] duration-300 ease-out motion-reduce:transition-none",
  variants: {
    isActive: {
      true: "w-7 bg-brand-canvas-inverse",
    },
  },
})

type NavigationButtonProps = Pick<
  ComponentProps<"button">,
  "disabled" | "onClick"
> & {
  "aria-label": string
  Icon: IconType
}

const NavigationButton = forwardRef<HTMLButtonElement, NavigationButtonProps>(
  function NavigationButton({ Icon, ...rest }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        className="flex size-12 items-center justify-center rounded-full border-[1.5px] border-brand-interaction bg-base-canvas text-brand-interaction enabled:hover:bg-brand-canvas focus-visible:bg-utility-highlight focus-visible:text-base-content-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content-strong disabled:cursor-not-allowed disabled:border-base-divider-medium disabled:text-base-content-subtle"
        {...rest}
      >
        <Icon aria-hidden className="size-6" />
      </button>
    )
  },
)

interface NavigationDotsProps {
  pages: number
  pageIndex: number
  goToPage: (index: number) => void
}

const NavigationDots = ({
  pages,
  pageIndex,
  goToPage,
}: NavigationDotsProps) => {
  return (
    <div className="flex items-center">
      {Array.from({ length: pages }, (_, index) => {
        const isActive = index === pageIndex
        return (
          <button
            key={index}
            type="button"
            aria-label={`Go to page ${index + 1} of ${pages}`}
            aria-current={isActive ? "true" : undefined}
            className="flex h-6 shrink-0 items-center px-2 focus-visible:bg-utility-highlight focus-visible:shadow-focus-visible focus-visible:outline-0"
            onClick={() => goToPage(index)}
          >
            <span className={dotStyles({ isActive })} />
          </button>
        )
      })}
    </div>
  )
}

interface CarouselWrapperClientProps {
  cardCount: number
  variant: NonNullable<VariantProps<typeof carouselStyles>["variant"]>
  children: ReactNode
}

export const CarouselWrapperClient = ({
  cardCount,
  variant,
  children,
}: CarouselWrapperClientProps) => {
  const rootRef = useRef<HTMLDivElement>(null)
  const previousButtonRef = useRef<HTMLButtonElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)

  const rescueFocus = () => {
    const root = rootRef.current
    if (!root) return
    const active = document.activeElement
    if (!(active instanceof HTMLElement) || !root.contains(active)) return
    if (!active.closest("[inert]") && !active.matches(":disabled")) return
    ;(root.querySelector<HTMLElement>("button:not([disabled])") ?? root).focus()
  }

  const {
    viewportRef,
    pageIndex,
    pages,
    cardsPerPage,
    showControls,
    isLastPage,
    pageStart,
    announcement,
    goToPage,
  } = useNavigation({ cardCount, onBreakpointChange: rescueFocus })

  const fadeSide = isLastPage ? "left" : "right"

  return (
    <div ref={rootRef} tabIndex={-1}>
      <div
        ref={viewportRef}
        className={carousel.viewport({ variant })}
        style={{ "--card-count": cardCount } as CSSProperties}
      >
        <div
          className={carousel.track()}
          style={
            {
              "--page-start": pageStart,
              "--is-last-page": showControls && isLastPage ? 1 : 0,
              transform:
                "translateX(calc(-1 * max(0px, var(--page-start) * (var(--card-width) + var(--gap)) - var(--is-last-page) * var(--sliver))))",
            } as CSSProperties
          }
        >
          {Children.toArray(children).map((slide, index) => {
            const interactive =
              !showControls ||
              (index >= pageStart && index < pageStart + cardsPerPage)
            return (
              <div
                key={index}
                {...{ [SLIDE_DATA_ATTRIBUTE]: true }}
                data-slide-index={index}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${cardCount}`}
                aria-hidden={interactive ? undefined : true}
                className={carousel.slide()}
                {...(interactive ? {} : { inert: "" })}
              >
                {slide}
              </div>
            )
          })}
        </div>
        {showControls && (
          <div
            aria-hidden
            data-fade-side={fadeSide}
            className={carousel.fade({ fadeSide })}
          />
        )}
      </div>

      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>

      {showControls && (
        <div className="mt-8 flex items-center justify-between gap-4">
          <NavigationDots
            pages={pages}
            pageIndex={pageIndex}
            goToPage={goToPage}
          />
          <div className="flex items-center gap-2">
            <NavigationButton
              ref={previousButtonRef}
              aria-label="Previous page"
              disabled={pageIndex === 0}
              onClick={() => {
                const next = pageIndex - 1
                flushSync(() => goToPage(next))
                if (next <= 0) nextButtonRef.current?.focus()
              }}
              Icon={BiChevronLeft}
            />
            <NavigationButton
              ref={nextButtonRef}
              aria-label="Next page"
              disabled={isLastPage}
              onClick={() => {
                const next = pageIndex + 1
                flushSync(() => goToPage(next))
                if (next >= pages - 1) previousButtonRef.current?.focus()
              }}
              Icon={BiChevronRight}
            />
          </div>
        </div>
      )}
    </div>
  )
}
