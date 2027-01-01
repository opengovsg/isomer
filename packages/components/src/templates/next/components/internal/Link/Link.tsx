"use client"

import type { LinkProps } from "~/interfaces/internal/Link"
import { tv } from "~/lib/tv"
import { twMerge } from "~/lib/twMerge"
import { useLinkComponent } from "~/templates/next/context/LinkComponentContext"
import { focusVisibleHighlight } from "~/utils/tailwind"

const linkStyles = tv({
  base: "outline-0 outline-offset-2 outline-link",
})

const fvHighlightLinkStyles = tv({
  extend: focusVisibleHighlight,
  base: "outline-none outline-0",
})

export const Link = ({
  href,
  current,
  isDisabled,
  isExternal,
  isWithFocusVisibleHighlight,
  showExternalIcon,
  className,
  label,
  children,
  ...rest
}: LinkProps) => {
  const LinkComponent = useLinkComponent()
  const cssStyles = twMerge(
    isWithFocusVisibleHighlight ? fvHighlightLinkStyles() : linkStyles(),
    className,
  )
  const externalLinkProps = isExternal
    ? { target: "_blank", rel: "noopener nofollow" }
    : {}
  const ElementToRender = href ? (LinkComponent ?? "a") : "span"

  return (
    <ElementToRender
      {...externalLinkProps}
      {...rest}
      href={href}
      className={cssStyles}
      aria-label={
        label ? `${label}${isExternal ? " (opens in new tab)" : ""}` : undefined
      }
      aria-current={current}
      data-current={!!current || undefined}
      disabled={isDisabled}
    >
      {children}
      {/* SVG, not "↗": Windows falls back to Segoe UI Emoji and renders a blue emoji tile.
          The path is BiRightArrowAlt (to match the navbar's right arrow) pre-rotated
          -45° about the centre of its 24-unit box. The viewBox ends at 19.2 to keep
          the old glyph's spacing. Don't rotate or pull it in with CSS: a CSS
          transform or negative margin makes the icon poke past the end of its line
          and gives scrolling containers like the article column a scrollbar. */}
      {showExternalIcon && (
        <svg
          aria-hidden="true"
          viewBox="0 0 19.2 24"
          width="0.8em"
          height="1em"
          fill="currentColor"
          className="inline align-[-0.25em] text-[1.4em]"
        >
          <path d="M15.243 16.243h2V6.758H7.757v2h6.072L7.05 15.536l1.414 1.414 6.779-6.779z" />
        </svg>
      )}
      {isExternal && !label && (
        // select-none keeps the label out of copied text
        <span className="sr-only select-none"> (opens in new tab)</span>
      )}
    </ElementToRender>
  )
}
