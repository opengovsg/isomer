import type { ComponentPropsWithoutRef, MouseEvent } from "react"
import { forwardRef } from "react"

// Stands in for the site's links inside Studio's previews. Links never leave
// the page, so a click cannot take the user out of Studio. Links to a section
// of the same page scroll there. The scroll is done in JS because the preview
// iframe has no address of its own: following a "#" link would load Studio
// inside the preview.
export const PreviewLink = forwardRef<
  HTMLAnchorElement,
  ComponentPropsWithoutRef<"a">
>(({ href, children, ...rest }, ref) => {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    if (!href?.startsWith("#")) return

    // The link's own document is the preview's, not Studio's.
    event.currentTarget.ownerDocument
      .getElementById(href.slice(1))
      ?.scrollIntoView({ block: "start" })
  }

  return (
    <a {...rest} href={href} ref={ref} onClick={handleClick}>
      {children}
    </a>
  )
})
