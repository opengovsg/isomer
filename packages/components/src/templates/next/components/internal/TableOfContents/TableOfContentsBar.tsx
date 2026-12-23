"use client"

import type { KeyboardEvent, MouseEvent } from "react"
import type { TableOfContentsProps } from "~/interfaces"
import type { HeadingLink } from "~/interfaces/internal/TableOfContents"
import { useCallback, useEffect, useId, useRef, useState } from "react"
import { BiChevronDown } from "react-icons/bi"
import { tv } from "~/lib/tv"
import { focusVisibleHighlight } from "~/utils/tailwind"

// Under Tailwind's `sm` breakpoint the bar is always the menu.
const SMALL_SCREEN_QUERY = "(max-width: 639px)"
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"
// Space kept between the bottom of the bar and a heading scrolled into view.
const SCROLL_GAP_PX = 16
// How far the page may scroll before an open menu closes.
const CLOSE_ON_SCROLL_PX = 8

const barStyles = tv({
  slots: {
    // The sticky wrapper anchors the open menu, which spans its full width.
    wrapper:
      "sticky top-0 z-30 border-b border-base-divider-medium bg-base-canvas print:hidden [&_a]:[scroll-margin-top:calc(-1*var(--toc-bar-scroll-padding,0px))] [&_summary]:[scroll-margin-top:calc(-1*var(--toc-bar-scroll-padding,0px))]",
    container: "mx-auto max-w-screen-xl px-6 md:px-10",
    // Label copied from the Siderail section label.
    label:
      "prose-label-sm-medium shrink-0 whitespace-nowrap text-base-content-light",
    row: "flex items-stretch gap-6",
    rowList: "flex gap-6",
    // The toggle copies the Navbar's dropdown item so it reads as something
    // that opens: strong text with the chevron right beside it. No hover
    // line; the chevron and pointer say it opens. The whole bar is the click
    // target.
    menuSummary:
      "mx-auto flex min-h-12 max-w-screen-xl cursor-pointer select-none list-none items-stretch px-6 md:px-10 [&::-webkit-details-marker]:hidden",
    menuLine: "flex min-w-0 items-center gap-3",
    menuToggle: "flex min-w-0 items-center gap-0.5 py-3",
    // One line, cut with "…": a second line ran past the bar's fixed height
    // and into its divider. The open menu shows the full heading.
    menuToggleText:
      "prose-label-md-medium min-w-0 truncate text-base-content-strong",
    // Chevron copied from the Navbar item: BiChevronDown, rotates when open.
    chevron:
      "shrink-0 text-base text-base-content-strong transition-transform duration-300 ease-in-out motion-reduce:transition-none",
    // As in the design, the open menu is the bar itself grown taller: full
    // width, the same background, the toggle where it was, and the list below
    // a divider that spans the content width, closed off by the bar's own
    // bottom divider. It overlays the page (positioned against the sticky
    // wrapper) so the bar keeps its height (min-h-12 on the nav) and the page
    // does not move.
    // Always out of flow, open or closed. The browser opens <details> a frame
    // before React restyles it, so a menu that only floated once open pushed
    // the page down for that frame and scroll anchoring "kept the place" by
    // jumping a section.
    menu: "absolute inset-x-0 top-0",
    // The links fade in on open. The animation keys off the <details>'s own
    // open attribute (set by the browser on click, before React re-renders),
    // so it starts again on every open; Chrome keeps closed details content
    // laid out, so an always-on animation would only play once. Reuses the
    // preset's opacity-only keyframe at a quicker 150ms; closing stays
    // instant.
    menuPanel:
      "mx-auto max-w-screen-xl px-6 md:px-10 motion-safe:[[open]>&]:animate-[slideUpFadeIn_150ms_ease-out]",
    // Link text lines up with the toggle; equal space above the first and
    // below the last link.
    menuList:
      "-mx-3 grid max-h-[60vh] grid-cols-1 overflow-y-auto overscroll-contain py-3 md:grid-cols-2 lg:grid-cols-3",
    skipLink:
      "prose-label-md-medium sr-only self-center bg-utility-highlight px-2 py-1 text-base-content-strong shadow-focus-visible focus:not-sr-only focus:outline-0",
  },
  variants: {
    isOpen: {
      true: {
        menu: "border-b border-base-divider-medium bg-base-canvas",
        chevron: "-rotate-180",
      },
    },
  },
})

// Link type copied from the Navbar item (14px medium, content-strong). The
// current section copies the Navbar's open state: brand line and brand text.
// Hover shows the same brand line with the text left dark, so the current
// section (brand text) still stands out. The line sits on the bar's divider
// (-mb-px over the wrapper's border).
const rowLinkStyles = tv({
  extend: focusVisibleHighlight,
  base: "prose-label-md-medium -mb-px flex items-center whitespace-nowrap border-b-2 border-transparent pb-3 pt-3.5 text-base-content-strong [@media(hover:hover)]:hover:border-brand-interaction",
  variants: {
    isCurrent: {
      true: "border-brand-interaction text-brand-interaction",
    },
  },
})

// Menu hover is the site's thin text-link underline (Breadcrumb, Footer): the
// text's own colour, 4px below. Only the current section uses the brand colour
// and the thicker line.
const menuLinkStyles = tv({
  extend: focusVisibleHighlight,
  base: "prose-label-md-medium flex min-h-11 items-center px-3 py-2.5 !leading-normal text-base-content-strong underline-offset-4 [@media(hover:hover)]:hover:underline",
  variants: {
    isCurrent: {
      true: "font-semibold text-brand-interaction underline decoration-2 underline-offset-[3px]",
    },
  },
})

const {
  wrapper,
  container,
  label,
  row,
  rowList,
  menu,
  menuPanel,
  menuSummary,
  menuLine,
  menuToggle,
  menuToggleText,
  chevron,
  menuList,
  skipLink,
} = barStyles()

const getTargetId = (anchorLink: string) => {
  const hash = anchorLink.startsWith("#") ? anchorLink.slice(1) : anchorLink
  try {
    return decodeURIComponent(hash)
  } catch {
    return hash
  }
}

// The document and window the bar is shown in. Studio renders its previews into
// an iframe from the parent page, so the global `document` and `window` there
// are Studio's own, not the previewed page's.
const getPage = (element: Element) => {
  const doc = element.ownerDocument
  return { doc, win: doc.defaultView ?? window }
}

export const TableOfContentsBar = ({ items }: TableOfContentsProps) => {
  const skipTargetId = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const summaryRef = useRef<HTMLElement>(null)

  // The page arrives as the menu. Once the browser can measure the real
  // text, the bar becomes a row only if every link fits on one line. It
  // checks again on resize and zoom, so long headings, translations and
  // larger text never get cut off.
  const [isRow, setIsRow] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(-1)

  // Row or menu
  useEffect(() => {
    const containerEl = containerRef.current
    const measureEl = measureRef.current
    if (!containerEl || !measureEl) return

    const { win } = getPage(containerEl)
    const smallScreen = win.matchMedia(SMALL_SCREEN_QUERY)
    const check = () => {
      const styles = win.getComputedStyle(containerEl)
      const available =
        containerEl.clientWidth -
        parseFloat(styles.paddingLeft) -
        parseFloat(styles.paddingRight)
      const needed = measureEl.scrollWidth
      setIsRow(!smallScreen.matches && needed <= available)
    }

    check()
    const observer = new ResizeObserver(check)
    observer.observe(containerEl)
    observer.observe(measureEl)
    smallScreen.addEventListener("change", check)
    return () => {
      observer.disconnect()
      smallScreen.removeEventListener("change", check)
    }
  }, [items])

  // Headings scroll to just below the bar, wherever the jump comes from
  // (this bar, a link elsewhere, or the browser's find).
  useEffect(() => {
    const wrapperEl = wrapperRef.current
    if (!wrapperEl) return

    const root = getPage(wrapperEl).doc.documentElement
    const previous = root.style.scrollPaddingTop
    const update = () => {
      const padding = `${wrapperEl.offsetHeight + SCROLL_GAP_PX}px`
      root.style.scrollPaddingTop = padding
      // The bar's own links and toggle sit inside that padding, so focusing
      // one (a click or Tab) made the browser scroll the page to "reveal" it.
      // A matching negative scroll margin on them cancels it.
      wrapperEl.style.setProperty("--toc-bar-scroll-padding", padding)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(wrapperEl)
    return () => {
      observer.disconnect()
      root.style.scrollPaddingTop = previous
    }
  }, [])

  // Current section: the last heading that has scrolled up to the bar.
  // Updated quietly, with no live announcement.
  useEffect(() => {
    const wrapperEl = wrapperRef.current
    if (!wrapperEl) return

    const { doc, win } = getPage(wrapperEl)
    let frame = 0
    const update = () => {
      frame = 0
      const offset = wrapperEl.offsetHeight + SCROLL_GAP_PX + 1
      let next = -1
      items.forEach(({ anchorLink }, index) => {
        const heading = doc.getElementById(getTargetId(anchorLink))
        if (heading && heading.getBoundingClientRect().top <= offset) {
          next = index
        }
      })
      setCurrentIndex(next)
    }
    const onScroll = () => {
      if (!frame) frame = win.requestAnimationFrame(update)
    }

    update()
    win.addEventListener("scroll", onScroll, { passive: true })
    win.addEventListener("resize", onScroll)
    return () => {
      win.removeEventListener("scroll", onScroll)
      win.removeEventListener("resize", onScroll)
      if (frame) win.cancelAnimationFrame(frame)
    }
  }, [items])

  // Close the open menu when the page scrolls, so it never covers what the
  // reader scrolls to. A few pixels of slack ignore accidental nudges;
  // scrolling inside the menu itself does not scroll the page.
  useEffect(() => {
    const wrapperEl = wrapperRef.current
    if (!isOpen || !wrapperEl) return

    const { doc, win } = getPage(wrapperEl)
    const startY = win.scrollY
    const onScroll = () => {
      if (Math.abs(win.scrollY - startY) <= CLOSE_ON_SCROLL_PX) return
      setIsOpen(false)
      // Keep keyboard users in place instead of dropping focus to the page.
      if (wrapperEl.contains(doc.activeElement)) {
        summaryRef.current?.focus({ preventScroll: true })
      }
    }

    win.addEventListener("scroll", onScroll, { passive: true })
    return () => win.removeEventListener("scroll", onScroll)
  }, [isOpen])

  // Scroll in JS rather than following the "#" link: inside Studio's preview
  // iframe a hash link resolves against Studio itself (see BackToTopLink).
  // Focus moves to the heading so keyboard and screen reader users continue
  // from the section they picked.
  const goToSection = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, { anchorLink }: HeadingLink) => {
      const { doc, win } = getPage(event.currentTarget)
      const heading = doc.getElementById(getTargetId(anchorLink))
      if (!heading) return

      event.preventDefault()
      setIsOpen(false)
      if (!heading.hasAttribute("tabindex")) {
        heading.setAttribute("tabindex", "-1")
      }
      heading.scrollIntoView({
        behavior: win.matchMedia(REDUCED_MOTION_QUERY).matches
          ? "auto"
          : "smooth",
        block: "start",
      })
      heading.focus({ preventScroll: true })
      try {
        win.history.replaceState(null, "", anchorLink)
      } catch {
        // Some embedded previews do not allow changing the URL.
      }
    },
    [],
  )

  const skipSectionLinks = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    getPage(event.currentTarget).doc.getElementById(skipTargetId)?.focus()
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDetailsElement>) => {
    if (event.key === "Escape" && isOpen) {
      event.preventDefault()
      setIsOpen(false)
      summaryRef.current?.focus()
    }
  }

  const current = currentIndex >= 0 ? items[currentIndex] : undefined

  return (
    <div ref={wrapperRef} className={wrapper()}>
      <div ref={containerRef} className={container()}>
        {/* Hidden copy of the row, used only to measure whether it fits.
            The zero-size clipping box stops it widening the page. */}
        <div
          aria-hidden
          className="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 overflow-hidden"
        >
          <div ref={measureRef} className="flex w-max gap-6">
            <span className={label()}>On this page</span>
            {items.map(({ anchorLink, content }) => (
              <span
                key={anchorLink}
                className="prose-label-md-medium whitespace-nowrap"
              >
                {content}
              </span>
            ))}
          </div>
        </div>

        <nav
          aria-label="On this page"
          className={isRow ? `${row()} min-h-12` : "min-h-12"}
        >
          <a
            href={`#${skipTargetId}`}
            className={skipLink()}
            onClick={skipSectionLinks}
          >
            Skip section links
          </a>

          {isRow ? (
            <>
              <span aria-hidden className={`${label()} self-center`}>
                On this page
              </span>
              <ul className={rowList()}>
                {items.map((item, index) => (
                  <li key={item.anchorLink} className="flex">
                    <a
                      href={item.anchorLink}
                      aria-current={
                        index === currentIndex ? "location" : undefined
                      }
                      className={rowLinkStyles({
                        isCurrent: index === currentIndex,
                      })}
                      onClick={(event) => goToSection(event, item)}
                    >
                      {item.content}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <details
              className={menu({ isOpen })}
              open={isOpen}
              onToggle={(event) => setIsOpen(event.currentTarget.open)}
              onKeyDown={onMenuKeyDown}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setIsOpen(false)
                }
              }}
            >
              <summary
                ref={summaryRef}
                className={`${menuSummary({ isOpen })} ${focusVisibleHighlight()}`}
              >
                <span className={menuLine({ isOpen })}>
                  {current ? (
                    <>
                      <span className={label()}>On this page</span>
                      <span className={menuToggle()}>
                        <span className={menuToggleText()}>
                          <span className="sr-only">, current section: </span>
                          {current.content}
                        </span>
                        <BiChevronDown
                          aria-hidden
                          className={chevron({ isOpen })}
                        />
                      </span>
                    </>
                  ) : (
                    // Before the first section there is no current section to
                    // name, so the toggle itself reads "On this page".
                    <span className={menuToggle()}>
                      <span className={menuToggleText()}>On this page</span>
                      <BiChevronDown
                        aria-hidden
                        className={chevron({ isOpen })}
                      />
                    </span>
                  )}
                </span>
              </summary>
              <div className={menuPanel()}>
                <div className="border-t border-base-divider-medium">
                  <ul className={menuList({ isOpen })}>
                    {items.map((item, index) => (
                      <li key={item.anchorLink}>
                        <a
                          href={item.anchorLink}
                          aria-current={
                            index === currentIndex ? "location" : undefined
                          }
                          className={menuLinkStyles({
                            isCurrent: index === currentIndex,
                          })}
                          onClick={(event) => goToSection(event, item)}
                        >
                          {/* Up to 3 lines, cut with "…". Real headings fit;
                              only a paragraph used as a heading is cut. */}
                          <span className="line-clamp-3">{item.content}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </details>
          )}
        </nav>
        <span id={skipTargetId} tabIndex={-1} />
      </div>
    </div>
  )
}
