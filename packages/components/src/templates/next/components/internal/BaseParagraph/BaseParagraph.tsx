import type { Node } from "interweave"
import type { BaseParagraphProps } from "~/interfaces"
import { ALLOWED_TAG_LIST, Interweave } from "interweave"
import { twMerge } from "~/lib/twMerge"
import { getSanitizedLinkHref } from "~/utils/getReferenceLinkHref"
import { isExternalUrl } from "~/utils/isExternalUrl"

import { Link } from "../Link"
import { BASE_PARAGRAPH_CLASS_NAME } from "./paragraphClassName"

// This will be tree-shaken out of client bundles
if (typeof window === "undefined") {
  // NOTE: We need this polyfill as interweave uses a DOM to perform the
  // conversion of HTML to React components
  void import("interweave-ssr").then(({ polyfill }) => {
    polyfill()
  })
}

// Explicitly excluding span tags as they can be abused to adjust the font size,
// colours and other styles of the text, which can cause accessibility issues
const ALLOWED_TAG_LIST_WITHOUT_SPAN = ALLOWED_TAG_LIST.filter(
  (tag) => tag !== "span",
)

export const BaseParagraph = ({
  content,
  allowedTags,
  className,
  attrs,
}: BaseParagraphProps) => {
  const classNames = twMerge(BASE_PARAGRAPH_CLASS_NAME, className)
  const dir = attrs?.dir || undefined
  const dirProps = dir ? { dir } : {}
  const isContentEmpty = content.trim() === ""

  if (isContentEmpty) {
    return (
      <p className={classNames} {...dirProps}>
        <br />
      </p>
    )
  }

  if (!content.includes("<") && !content.includes("&")) {
    return (
      <p className={classNames} {...dirProps}>
        {content}
      </p>
    )
  }

  const transform = (node: HTMLElement, children: Node[]): React.ReactNode => {
    if (node.tagName.toLocaleLowerCase() === "a") {
      const href = getSanitizedLinkHref(node.getAttribute("href") ?? undefined)
      const isExternalLink = !!href && isExternalUrl(href)

      return (
        <Link
          href={href}
          isExternal={isExternalLink}
          isWithFocusVisibleHighlight
          showExternalIcon={isExternalLink}
        >
          {children}
        </Link>
      )
    }
  }

  return (
    <Interweave
      allowList={allowedTags ?? ALLOWED_TAG_LIST_WITHOUT_SPAN}
      attributes={{
        ...(dir && { dir }),
      }}
      className={classNames}
      content={content}
      transform={transform}
      tagName="p"
    />
  )
}
