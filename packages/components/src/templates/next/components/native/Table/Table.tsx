import type { TableProps } from "~/interfaces"
import { useId } from "react"
import { getTableCellBackgroundColorCss } from "~/constants/tableCellBackgroundColor"
import { tv } from "~/lib/tv"

import { BaseParagraph } from "../../internal/BaseParagraph"
import { Divider } from "../Divider"
import { OrderedList } from "../OrderedList"
import { Paragraph } from "../Paragraph"
import { UnorderedList } from "../UnorderedList"
import { resolveTableLayout } from "./resolveTableLayout"
import {
  normalizeColspan,
  normalizeRowspan,
  rowCells,
} from "./tableLayoutLimits"

const tableStyles = tv({
  base: "w-full border-collapse border-spacing-0 border border-base-divider-medium",
  variants: {
    isFixedLayout: {
      true: "table-fixed",
    },
    authorWidth: {
      true: "w-auto",
    },
  },
})

// sr-only goes on the text: an sr-only <caption> still takes 1px in Chrome,
// which splits the table's collapsed top border into two lines.
const captionStyles = tv({
  slots: {
    base: "",
    text: "prose-label-md-regular text-base-content-subtle [&:not(:last-child)]:mb-0",
  },
  variants: {
    isVisible: {
      true: { base: "sticky left-0 w-[100cqw] pb-4 text-left" },
      false: { text: "sr-only" },
    },
  },
})

const tableCellStyles = tv({
  base: "max-w-40 break-words border border-base-divider-medium px-4 py-3 align-top [&_li]:mb-4 [&_li]:mt-0 [&_li]:pl-1 [&_ol]:mt-0 [&_ol]:ps-5 [&_ul]:mt-0 [&_ul]:ps-5",
  variants: {
    isHeader: {
      true: "bg-base-canvas-backdrop [&_ol]:prose-label-md-bold [&_p]:prose-label-md-bold [&_ul]:prose-label-md-bold",
      false: "bg-base-canvas-alt [&_ol]:prose-body-sm [&_p]:prose-body-sm",
    },
    authorWidth: {
      true: "max-w-none",
    },
  },
})

export const Table = ({
  attrs: { caption, showCaption = true, columnWidths },
  content,
  site,
}: TableProps) => {
  const captionId = useId()
  const layout = resolveTableLayout(content, columnWidths)
  const authorWidth = layout.kind === "author"
  const captionClasses = captionStyles({ isVisible: showCaption })

  return (
    <div className="[&:not(:first-child)]:mt-7">
      <div
        className="overflow-x-auto [container-type:inline-size]"
        role="region"
        aria-labelledby={captionId}
        tabIndex={0}
      >
        <table
          className={tableStyles({
            isFixedLayout: layout.kind !== "auto",
            authorWidth,
          })}
          style={
            layout.kind === "author" ? { width: layout.tableWidth } : undefined
          }
        >
          <caption id={captionId} className={captionClasses.base()}>
            <BaseParagraph
              content={caption}
              className={captionClasses.text()}
            />
          </caption>
          {layout.kind !== "auto" && (
            <colgroup>
              {layout.columnWidths.map((width, index) => (
                <col key={index} style={{ width }} />
              ))}
            </colgroup>
          )}
          <tbody>
            {content.map((row, index) => (
              <tr key={index} className="text-left">
                {rowCells(row).map((cell, cellIndex) => {
                  const isHeader = cell.type === "tableHeader"
                  const CellTag = isHeader ? "th" : "td"
                  const backgroundColor = getTableCellBackgroundColorCss(
                    cell.attrs?.backgroundColor,
                  )

                  return (
                    <CellTag
                      key={cellIndex}
                      colSpan={normalizeColspan(cell.attrs?.colspan)}
                      rowSpan={normalizeRowspan(cell.attrs?.rowspan)}
                      className={tableCellStyles({ isHeader, authorWidth })}
                      style={backgroundColor ? { backgroundColor } : undefined}
                    >
                      {cell.content.map((cellContent, index) => {
                        switch (cellContent.type) {
                          case "divider":
                            return <Divider key={index} {...cellContent} />
                          case "orderedList":
                            return (
                              <OrderedList
                                key={index}
                                {...cellContent}
                                site={site}
                              />
                            )
                          case "paragraph":
                            return (
                              <Paragraph
                                key={index}
                                {...cellContent}
                                site={site}
                              />
                            )
                          case "unorderedList":
                            return (
                              <UnorderedList
                                key={index}
                                {...cellContent}
                                site={site}
                              />
                            )
                          default:
                            const _: never = cellContent
                            return <></>
                        }
                      })}
                    </CellTag>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
