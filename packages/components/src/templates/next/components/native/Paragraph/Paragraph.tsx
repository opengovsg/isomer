import type { ParagraphProps } from "~/interfaces"

import { RichTextParagraph } from "../../internal/BaseParagraph"

export const Paragraph = ({ attrs, content, site }: ParagraphProps) => {
  return (
    <RichTextParagraph
      content={content}
      siteMapArray={site.siteMapArray}
      assetsBaseUrl={site.assetsBaseUrl}
      className="prose-body-base text-base-content"
      attrs={attrs}
    />
  )
}
