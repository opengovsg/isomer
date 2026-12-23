"use client"

import type { ComponentProps, CSSProperties, ReactNode } from "react"
import type { IconType } from "react-icons"
import type { VariantProps } from "tailwind-variants"
import { Children, forwardRef, useRef } from "react"
import { flushSync } from "react-dom"
import { BiChevronLeft, BiChevronRight } from "react-icons/bi"
import { useSwipe } from "~/hooks/useSwipe"
import { INFOCARD_VARIANT } from "~/interfaces/complex/InfoCards/constants"
import { tv } from "~/lib/tv"

import { CARDS_PER_PAGE_CSS_VAR, SLIDE_DATA_ATTRIBUTE } from "./constants"
import { useNavigation } from "./useNavigation"

// Written in full so Tailwind extracts every utility.
// 100% is the track, set to the viewport width. cqi, container-type, flex gap,
// and min()/max() are outside the supported browser list (Safari 12, Chrome 64).
const viewportClass =
  "relative w-full min-w-0 overflow-hidden [touch-action:pan-y_pinch-zoom] [--card-width:calc((100%-var(--sliver)-(var(--cards-per-page)-1)*var(--gap))/var(--cards-per-page))] [--cards-per-page:1] [--sliver:calc((var(--gap)+5rem)*var(--has-next))] md:[--cards-per-page:2] lg:[--cards-per-page:3] lg:[--sliver:calc(8.75rem*var(--has-next))]"

if (!viewportClass.includes(CARDS_PER_PAGE_CSS_VAR)) {
  throw new Error(
    `Carousel viewport classes must set ${CARDS_PER_PAGE_CSS_VAR}`,
  )
}

const carouselStyles = tv({
  slots: {
    viewport: viewportClass,
    track:
      "ease flex w-full transition-transform duration-300 motion-reduce:transition-none",
    slide:
      "flex w-[var(--card-width)] shrink-0 flex-col [&:not(:last-child)]:mr-[var(--gap)]",
    fade: "pointer-events-none absolute inset-y-0 z-10 w-6 md:w-10 lg:w-[8.75rem]",
  },
  variants: {
    variant: {
      [INFOCARD_VARIANT.default]: {
        viewport: "[--gap:2rem]",
      },
      [INFOCARD_VARIANT.bold]: {
        viewport: "[--gap:0.25rem]",
        // Avoid flex-col min-height:auto overriding the tile's aspect-ratio on portrait images.
        slide: "block",
      },
      [INFOCARD_VARIANT.block]: {
        viewport: "[--gap:1.75rem]",
      },
    },
    // Matches the 1 / 2 / 3 --cards-per-page breakpoints in pure CSS so SSR
    // renders the sliver on first paint without min()/max().
    overflow: {
      none: { viewport: "[--has-next:0]" },
      mobileOnly: { viewport: "[--has-next:1] md:[--has-next:0]" },
      untilDesktop: { viewport: "[--has-next:1] lg:[--has-next:0]" },
      always: { viewport: "[--has-next:1]" },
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

  const prepareFocusRescue = () => {
    const root = rootRef.current
    const active = document.activeElement
    if (!root || !(active instanceof HTMLElement) || !root.contains(active)) {
      return
    }
    return (options?: FocusOptions) => {
      if (
        active.isConnected &&
        !active.closest("[inert]") &&
        !active.matches(":disabled")
      ) {
        return
      }
      ;(
        root.querySelector<HTMLElement>("button[aria-current='true']") ??
        root.querySelector<HTMLElement>("button:not([disabled])") ??
        root
      ).focus(options)
    }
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
  } = useNavigation({
    cardCount,
    onBeforeBreakpointChange: prepareFocusRescue,
  })

  const swipeTo = (page: number) => {
    const rescueFocus = prepareFocusRescue()
    flushSync(() => goToPage(page))
    rescueFocus?.({ preventScroll: true })
  }
  const swipeProps = useSwipe({
    onPrev: () => swipeTo(pageIndex - 1),
    onNext: () => swipeTo(pageIndex + 1),
  })

  const fadeSide = isLastPage ? "left" : "right"
  const overflow =
    cardCount <= 1
      ? "none"
      : cardCount === 2
        ? "mobileOnly"
        : cardCount === 3
          ? "untilDesktop"
          : "always"

  return (
    <div ref={rootRef} tabIndex={-1}>
      <div
        ref={viewportRef}
        {...(showControls ? swipeProps : {})}
        className={carousel.viewport({ variant, overflow })}
      >
        <div
          className={carousel.track()}
          style={
            {
              "--page-start": pageStart,
              "--is-last-page": showControls && isLastPage ? 1 : 0,
              transform:
                "translateX(calc(-1 * (var(--page-start) * (var(--card-width) + var(--gap)) - var(--is-last-page) * var(--sliver))))",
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
                className={carousel.slide({ variant })}
                // React 18 drops inert={true}. React 19 drops inert="".
                ref={(node) => {
                  if (!node) return
                  if (interactive) node.removeAttribute("inert")
                  else node.setAttribute("inert", "")
                }}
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
