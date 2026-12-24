import type { ReactNode } from "react"
import type {
  ParsedDocument,
  ProseNode,
} from "~/features/document-import/types"
import { Box, chakra } from "@chakra-ui/react"
import { memo, useEffect, useState } from "react"

export const MAX_UNITS_SHOWN = 60
const MAX_TABLE_ROWS_SHOWN = 8

const TAGS = {
  unorderedList: "ul",
  orderedList: "ol",
  listItem: "li",
  tableRow: "tr",
  tableCell: "td",
  tableHeader: "th",
} as const

const renderNode = (node: ProseNode, key: number): ReactNode => {
  if (node.type === "text") {
    const isBold = node.marks?.some(({ type }) => type === "bold")
    return isBold ? <b key={key}>{node.text}</b> : node.text
  }
  const children = node.content?.map(renderNode)
  if (node.type === "heading") {
    const isMain = Number(node.attrs?.level) <= 2
    return (
      <chakra.p
        key={key}
        fontWeight={600}
        fontSize={isMain ? "1.25em" : "1.05em"}
        color="base.content.strong"
        mt="1em"
        mb="0.4em"
      >
        {children}
      </chakra.p>
    )
  }
  if (node.type === "table") {
    return (
      <chakra.table
        key={key}
        w="100%"
        my="0.8em"
        fontSize="0.85em"
        sx={{
          "& td, & th": {
            border: "1px solid",
            borderColor: "base.divider.strong",
            p: "0.4em",
            textAlign: "left",
            verticalAlign: "top",
          },
          "& p": { m: 0 },
        }}
      >
        <tbody>
          {node.content?.slice(0, MAX_TABLE_ROWS_SHOWN).map(renderNode)}
        </tbody>
      </chakra.table>
    )
  }
  const Tag = TAGS[node.type as keyof typeof TAGS]
  if (Tag === "td" || Tag === "th") {
    return (
      <Tag
        key={key}
        colSpan={Number(node.attrs?.colspan) || 1}
        rowSpan={Number(node.attrs?.rowspan) || 1}
      >
        {children}
      </Tag>
    )
  }
  return Tag ? <Tag key={key}>{children}</Tag> : <p key={key}>{children}</p>
}

const PaperImage = ({ file }: { file: File | undefined }) => {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  return src ? (
    <chakra.img src={src} alt="" maxW="70%" maxH="14em" my="0.8em" />
  ) : null
}

export const DocumentPaper = memo(
  ({ document }: { document: ParsedDocument }) => (
    <Box
      bg="white"
      px="3.5em"
      py="2.5em"
      fontSize={{ base: "0.625rem", xl: "0.75rem" }}
      lineHeight={1.5}
      color="base.content.default"
      sx={{
        "& p": { mb: "0.6em" },
        "& ul, & ol": { pl: "1.6em", mb: "0.6em" },
        "& li p": { mb: "0.2em" },
      }}
    >
      {document.units
        .slice(0, MAX_UNITS_SHOWN)
        .map((unit, index) =>
          unit.type === "image" ? (
            <PaperImage key={index} file={document.images.get(unit.imageId)} />
          ) : (
            renderNode(unit.node as ProseNode, index)
          ),
        )}
    </Box>
  ),
)
