import type { ReactNode } from "react"
import type { AttrsDirProps, HardBreakProps } from "~/interfaces"
import type { Marks, TextProps } from "~/interfaces/native/Text"
import type { IsomerSitemap } from "~/types"
import DOMPurify from "isomorphic-dompurify"
import { cloneElement, isValidElement } from "react"
import { twMerge } from "~/lib/twMerge"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"
import { isExternalUrl } from "~/utils/isExternalUrl"

import { Link } from "../Link"
import { BASE_PARAGRAPH_CLASS_NAME } from "./paragraphClassName"

const MARK_TAG = {
  bold: "b",
  code: "code",
  italic: "i",
  strike: "s",
  subscript: "sub",
  superscript: "sup",
  underline: "u",
} as const

type LinkMark = Extract<Marks, { type: "link" }>

interface RichTextParagraphProps {
  content?: (HardBreakProps | TextProps)[]
  siteMapArray: IsomerSitemap[]
  assetsBaseUrl: string | undefined
  shouldStripContentHtmlTags?: boolean
  className?: string
  attrs?: { dir?: AttrsDirProps }
}

const stripContentHtmlTags = (input: string): string => {
  if (!input.includes("<") && !input.includes("&")) {
    return input
  }

  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [],
    RETURN_DOM_FRAGMENT: true,
  }).textContent
}

const isSameLinkMark = (a: LinkMark, b: LinkMark | undefined): boolean => {
  if (!b) {
    return false
  }

  return a.attrs.href === b.attrs.href && a.attrs.target === b.attrs.target
}

const getLinkMark = (marks: Marks[] | undefined): LinkMark | undefined =>
  marks?.find((mark): mark is LinkMark => mark.type === "link")

const withShortKeys = (nodes: ReactNode[]): ReactNode => {
  if (nodes.length === 0) {
    return undefined
  }

  if (nodes.length === 1) {
    return nodes[0]
  }

  let key = 0
  return nodes.map((node) =>
    isValidElement(node) && node.key == null
      ? cloneElement(node, { key: key++ })
      : node,
  )
}

const applyNonLinkMarks = (
  text: string,
  marks: Marks[] | undefined,
): ReactNode => {
  if (!marks) {
    return text
  }

  let node: ReactNode = text
  const nonLinkMarks = marks.filter((mark) => mark.type !== "link")

  for (let i = nonLinkMarks.length - 1; i >= 0; i--) {
    const mark = nonLinkMarks[i]
    if (!mark) {
      continue
    }
    const Tag = MARK_TAG[mark.type]
    node = <Tag>{node}</Tag>
  }

  return node
}

const renderContent = ({
  content,
  siteMapArray,
  assetsBaseUrl,
  shouldStripContentHtmlTags,
}: Pick<
  RichTextParagraphProps,
  "content" | "siteMapArray" | "assetsBaseUrl" | "shouldStripContentHtmlTags"
>): ReactNode => {
  if (!content || content.length === 0) {
    return <br />
  }

  const children: ReactNode[] = []
  let index = 0

  while (index < content.length) {
    const node = content[index]
    if (!node) {
      break
    }

    if (node.type === "hardBreak") {
      children.push(<br />)
      index += 1
      continue
    }

    const text = shouldStripContentHtmlTags
      ? stripContentHtmlTags(node.text)
      : node.text
    const linkMark = getLinkMark(node.marks)

    if (!linkMark) {
      children.push(applyNonLinkMarks(text, node.marks))
      index += 1
      continue
    }

    const linkChildren: ReactNode[] = [applyNonLinkMarks(text, node.marks)]
    index += 1

    while (index < content.length) {
      const next = content[index]
      if (!next || next.type === "hardBreak") {
        break
      }

      const nextLink = getLinkMark(next.marks)
      if (!isSameLinkMark(linkMark, nextLink)) {
        break
      }

      const nextText = shouldStripContentHtmlTags
        ? stripContentHtmlTags(next.text)
        : next.text
      linkChildren.push(applyNonLinkMarks(nextText, next.marks))
      index += 1
    }

    const href = getReferenceLinkHref(
      linkMark.attrs.href ?? "",
      siteMapArray,
      assetsBaseUrl,
    )
    const isExternalLink = !!href && isExternalUrl(href)

    children.push(
      <Link
        href={href}
        isExternal={isExternalLink}
        isWithFocusVisibleHighlight
        showExternalIcon={isExternalLink}
      >
        {withShortKeys(linkChildren)}
      </Link>,
    )
  }

  return withShortKeys(children) ?? <br />
}

export const RichTextParagraph = ({
  content,
  siteMapArray,
  assetsBaseUrl,
  shouldStripContentHtmlTags = false,
  className,
  attrs,
}: RichTextParagraphProps) => {
  const dir = attrs?.dir ?? undefined
  return (
    <p
      className={twMerge(BASE_PARAGRAPH_CLASS_NAME, className)}
      {...(dir ? { dir } : {})}
    >
      {renderContent({
        content,
        siteMapArray,
        assetsBaseUrl,
        shouldStripContentHtmlTags,
      })}
    </p>
  )
}
