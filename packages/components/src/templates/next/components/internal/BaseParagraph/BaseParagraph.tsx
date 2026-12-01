import type { Node } from "interweave"
import type { BaseParagraphProps } from "~/interfaces"
import { ALLOWED_TAG_LIST, Interweave } from "interweave"
import { twMerge } from "~/lib/twMerge"
import { getSanitizedLinkHref } from "~/utils/getReferenceLinkHref"
import { isExternalUrl } from "~/utils/isExternalUrl"

import {
  CONTENT_BLOCK_INDEX_ATTR,
  type ContentBlockIndexProps,
} from "../../../render/contentBlockIndex"
import { Link } from "../Link"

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
  contentBlockIndex,
}: BaseParagraphProps & ContentBlockIndexProps) => {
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

  const isContentEmpty = content.trim() === ""

  return (
    <Interweave
      allowList={allowedTags ?? ALLOWED_TAG_LIST_WITHOUT_SPAN}
      attributes={{
        ...(attrs?.dir && { dir: attrs.dir }),
        ...(contentBlockIndex !== undefined && {
          [CONTENT_BLOCK_INDEX_ATTR]: contentBlockIndex,
        }),
      }}
      className={twMerge(
        `[&:not(:first-child)]:mt-6 [&:not(:last-child)]:mb-6 [&_a]:text-link [&_a]:underline [&_a]:outline-none visited:[&_a]:text-link-visited hover:[&_a]:text-link-hover focus-visible:[&_a]:bg-utility-highlight focus-visible:[&_a]:text-base-content-strong focus-visible:[&_a]:decoration-transparent focus-visible:[&_a]:shadow-focus-visible focus-visible:[&_a]:transition-none`,
        className,
      )}
      content={isContentEmpty ? "<br />" : content}
      transform={transform}
      tagName="p"
    />
  )
}
