import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { DocumentPageLayout, ReviewItem } from "~/schemas/ai"
import { getComponentSchema, schema } from "@opengovsg/isomer-components"
import { format, isValid, parse } from "date-fns"
import { clamp, upperFirst } from "lodash-es"
import { IMAGE_PLACEHOLDER_PREFIX } from "~/schemas/ai"
import { ajv } from "~/utils/ajv"

import type { AllowedBlockType, Plan, PlanBlock } from "./plan"
import type {
  ImageUnit,
  ListItemNode,
  ListNode,
  ProseNode,
  SourceLink,
  SourceUnit,
  TextUnit,
} from "./units"
import { createDefaultPage } from "../../page/page.service"
import { cleanLine, toValidAltText } from "./cleanText"
import { ALLOWED_BLOCK_TYPES } from "./plan"
import { getMaxSummaryLength } from "./schemaLimits"
import { getLinks, getNodeText } from "./units"

const MAX_GENERATED_TITLE_LENGTH = 80
const PAGE_TITLE_LEVEL = 1
const MIN_HEADING_LEVEL = PAGE_TITLE_LEVEL + 1
const MAX_EDITOR_HEADING_LEVEL = 5

const validatePage = ajv.compile<IsomerSchema>(schema)

type ComponentOf<T extends AllowedBlockType> = Extract<
  IsomerComponent,
  { type: T }
>

type Leaf =
  | { id: string; unit: TextUnit; item?: ListItemNode }
  | { id: string; unit: ImageUnit; item?: undefined }
type TextLeaf = Extract<Leaf, { unit: TextUnit }>
type ImageLeaf = Extract<Leaf, { unit: ImageUnit }>

export interface NumberedLink extends SourceLink {
  id: string
  unitId: string
}

const isListNode = (node: ProseNode): node is ListNode =>
  node.type === "orderedList" || node.type === "unorderedList"

const isTextLeaf = (leaf: Leaf): leaf is TextLeaf => leaf.unit.type === "text"

const getLeaves = (units: SourceUnit[]): Leaf[] =>
  units.flatMap((unit): Leaf[] => {
    if (unit.type === "image") return [{ id: unit.id, unit }]
    if (!isListNode(unit.node)) return [{ id: unit.id, unit }]
    return unit.node.content.map((item, index) => ({
      id: getListItemId(unit.id, index),
      unit,
      item,
    }))
  })

export const getListItemId = (unitId: string, index: number) =>
  `${unitId}.${index + 1}`

export const getNumberedLinks = (units: SourceUnit[]): NumberedLink[] =>
  getLeaves(units)
    .filter(isTextLeaf)
    .flatMap((leaf) =>
      getLinks(leaf.item ?? leaf.unit.node).map((link) => ({
        ...link,
        unitId: leaf.id,
      })),
    )
    .map((link, index) => ({ ...link, id: `l${index + 1}` }))

const getLeafText = ({ unit, item }: TextLeaf) => getNodeText(item ?? unit.node)

type Piece =
  | { type: "prose"; leaves: TextLeaf[] }
  | { type: "component"; component: IsomerComponent; leaves: Leaf[] }

const toProseNodes = (
  leaves: TextLeaf[],
  headingOffset: number,
): ProseNode[] => {
  const nodes: ProseNode[] = []
  let openList: { unitId: string; nextId: string; node: ListNode } | undefined

  for (const { id, unit, item } of leaves) {
    const { node } = unit
    if (item && isListNode(node)) {
      const index = node.content.indexOf(item)
      const nextId = getListItemId(unit.id, index + 1)
      if (openList?.unitId === unit.id && openList.nextId === id) {
        openList.node.content.push(item)
        openList.nextId = nextId
        continue
      }
      const list: ListNode =
        node.type === "orderedList"
          ? {
              ...node,
              ...((index > 0 || node.attrs?.start !== undefined) && {
                attrs: { start: (node.attrs?.start ?? 1) + index },
              }),
              content: [item],
            }
          : { ...node, content: [item] }
      openList = { unitId: unit.id, nextId, node: list }
      nodes.push(list)
      continue
    }
    openList = undefined
    if (node.type === "heading") {
      const level = clamp(
        node.attrs.level - headingOffset,
        MIN_HEADING_LEVEL,
        MAX_EDITOR_HEADING_LEVEL,
      ) as typeof node.attrs.level
      nodes.push({ ...node, attrs: { level } })
    } else {
      nodes.push(node)
    }
  }
  return nodes
}

const headingToBold = (node: ProseNode): ProseNode =>
  node.type === "heading"
    ? {
        type: "paragraph",
        content: (node.content ?? []).map((text) => ({
          ...text,
          marks: [{ type: "bold" as const }],
        })),
      }
    : node

class BlockSource {
  readonly used = new Set<Leaf>()
  generatedTitle: string | undefined

  constructor(
    private readonly document: {
      leavesOf: (id: string | undefined) => Leaf[]
      linkOf: (id: string | undefined) => NumberedLink | undefined
      altOf: (leaf: ImageLeaf) => string | undefined
      headingOffset: number
    },
    private readonly isPlaced: (leaf: Leaf) => boolean,
  ) {}

  private take(leaf: Leaf): boolean {
    if (this.isPlaced(leaf) || this.used.has(leaf)) return false
    this.used.add(leaf)
    return true
  }

  plain(id: string | undefined, keptLink?: NumberedLink): string | undefined {
    const [leaf, ...others] = this.document.leavesOf(id)
    if (!leaf || others.length > 0 || !isTextLeaf(leaf)) return undefined
    const { node } = leaf.unit
    const isOneLine = leaf.item
      ? leaf.item.content.length === 1
      : node.type === "paragraph" || node.type === "heading"
    const losesLink = getLinks(leaf.item ?? node).some(
      ({ href }) => href !== keptLink?.href,
    )
    if (!isOneLine || losesLink || !this.take(leaf)) return undefined
    return getLeafText(leaf)
  }

  title(
    { titleId, generatedTitle }: PlanBlock,
    keptLink?: NumberedLink,
  ): string | undefined {
    if (titleId) return this.plain(titleId, keptLink)
    const title = cleanLine(generatedTitle ?? "")
    if (!title || title.length > MAX_GENERATED_TITLE_LENGTH) return undefined
    this.generatedTitle = title
    return title
  }

  titleAndDescription(
    id: string | undefined,
    keptLink?: NumberedLink,
  ): { title: string; description?: string } | undefined {
    const title = this.plain(id, keptLink)
    if (!title) return undefined
    const [leaf] = this.document.leavesOf(id)
    const lead = leaf && isTextLeaf(leaf) ? getLeadText(leaf) : undefined
    const description = lead && title.slice(lead.length).trim()
    const isOnlyPunctuation = !/[\p{L}\p{N}]/u.test(description ?? "")
    return lead && description && !isOnlyPunctuation
      ? {
          title: lead.replace(TRAILING_COLON, ""),
          description: toSentenceStart(description),
        }
      : { title }
  }

  prose(
    ids: (string | undefined)[],
    { hasHeadings, hasTables }: { hasHeadings: boolean; hasTables: boolean },
  ) {
    const leaves = ids.flatMap((id) => this.document.leavesOf(id))
    const textLeaves = leaves
      .filter(isTextLeaf)
      .filter((leaf) => this.take(leaf))
    const nodes = toProseNodes(textLeaves, this.document.headingOffset)
    if (nodes.length === 0) return undefined
    if (!hasTables && nodes.some(({ type }) => type === "table")) {
      return undefined
    }
    return {
      type: "prose" as const,
      content: hasHeadings ? nodes : nodes.map(headingToBold),
    }
  }

  image(id: string | undefined): { src: string; alt: string } | undefined {
    const [leaf] = this.document.leavesOf(id)
    if (!leaf || isTextLeaf(leaf)) return undefined
    const alt = this.document.altOf(leaf)
    if (!alt || !this.take(leaf)) return undefined
    return { src: `${IMAGE_PLACEHOLDER_PREFIX}${leaf.unit.imageId}`, alt }
  }

  link(id: string | undefined): NumberedLink | undefined {
    return this.document.linkOf(id)
  }

  standaloneLink(id: string | undefined): NumberedLink | undefined {
    const link = this.document.linkOf(id)
    const [leaf] = this.document.leavesOf(link?.unitId)
    if (!link || !leaf || !isTextLeaf(leaf)) return undefined
    if (getLeafText(leaf) !== link.text) return link
    return this.take(leaf) ? link : undefined
  }
}

// The colon in "Form a group:", which a title on its own line doesn't need
const TRAILING_COLON = /\s*:$/
// A first word in lower case only, so not "iPhone", "e.g." or a web address
const PLAIN_FIRST_WORD = /^\p{Ll}+(?=[\s,]|$)/u

const toSentenceStart = (text: string) =>
  text.replace(PLAIN_FIRST_WORD, upperFirst)

const getLeadText = ({ unit, item }: TextLeaf): string | undefined => {
  const paragraph = item ? item.content[0] : unit.node
  if (paragraph?.type !== "paragraph") return undefined
  const content = paragraph.content ?? []
  const isBold = (node: (typeof content)[number]) =>
    node.type === "text" &&
    (node.marks?.some(({ type }) => type === "bold") ?? false)
  const boldEnd = content.findIndex((node) => !isBold(node))
  const lineEnd = content.findIndex(({ type }) => type === "hardBreak")
  const end = boldEnd > 0 ? boldEnd : lineEnd
  if (end <= 0) return undefined
  return getNodeText({ type: "paragraph", content: content.slice(0, end) })
}

// "Step 1:", "Step 2 -" or "Step 3." at the start, when more text follows. The
// Steps block draws its own numbers.
const STEP_PREFIX = /^step\s+\d{1,2}\s*[:.\-–—]\s*(?=\S)/i

const toButton = (link: NumberedLink | undefined) =>
  link && { buttonLabel: link.text, buttonUrl: link.href }

// People link to the watch page or the short address, which can't be embedded
const YOUTUBE_LINK =
  // Captures the video ID from youtu.be/ID, youtube.com/watch?v=ID (with or
  // without www. or m.) and youtube.com/shorts/ID
  /^https?:\/\/(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/))([\w-]{11})(?![\w-])/
export const toVideoUrl = (href: string) => {
  const videoId = YOUTUBE_LINK.exec(href)?.[1]
  return videoId ? `https://www.youtube.com/embed/${videoId}` : href
}

const toEmbed = (
  link: NumberedLink | undefined,
  title: string | undefined,
  url = link?.href,
) => (link && url ? { url, title: title ?? link.text } : undefined)

type Builder<T extends AllowedBlockType> = (
  block: PlanBlock,
  source: BlockSource,
) => ComponentOf<T> | undefined

const isMissing = (id: string | undefined, text: string | undefined) =>
  id !== undefined && text === undefined

const buildTextItems = (block: PlanBlock, source: BlockSource) => {
  const items = (block.items ?? []).map(
    ({ titleId, descriptionId, linkId }) => {
      const link = source.link(linkId)
      const lead = descriptionId
        ? { title: source.plain(titleId, link) }
        : source.titleAndDescription(titleId, link)
      const title = lead?.title
      const description = descriptionId
        ? source.plain(descriptionId, link)
        : lead && "description" in lead
          ? lead.description
          : undefined
      if (!title || isMissing(descriptionId, description)) return undefined
      return {
        title,
        ...(description && { description }),
        link,
      }
    },
  )
  return items.every((item) => item !== undefined) ? items : undefined
}

const BUILDERS: {
  [T in AllowedBlockType]: Builder<T> | "placedAsProse"
} = {
  prose: "placedAsProse",
  image: ({ imageId, descriptionId }, source) => {
    const image = source.image(imageId)
    if (!image) return undefined
    const caption = source.plain(descriptionId)
    return {
      type: "image",
      ...image,
      size: "default",
      ...(caption && { caption }),
    }
  },
  accordion: ({ titleId, unitIds = [] }, source) => {
    const summary = source.plain(titleId)
    const details = source.prose(unitIds, {
      hasHeadings: false,
      hasTables: true,
    })
    return summary && details
      ? { type: "accordion", summary, details }
      : undefined
  },
  callout: ({ titleId, unitIds = [] }, source) => {
    const content = source.prose([titleId, ...unitIds], {
      hasHeadings: false,
      hasTables: false,
    })
    return content && { type: "callout", content }
  },
  blockquote: ({ titleId, descriptionId }, source) => {
    const quote = source.plain(descriptionId)
    const attribution = source.plain(titleId)
    return quote && attribution
      ? { type: "blockquote", quote, source: attribution }
      : undefined
  },
  contentpic: ({ imageId, titleId, unitIds = [] }, source) => {
    const image = source.image(imageId)
    const content = source.prose([titleId, ...unitIds], {
      hasHeadings: true,
      hasTables: false,
    })
    return image && content
      ? {
          type: "contentpic",
          imageSrc: image.src,
          imageAlt: image.alt,
          content,
        }
      : undefined
  },
  infobar: (block, source) => {
    const { descriptionId, linkId } = block
    const button = toButton(source.standaloneLink(linkId))
    const link = button && source.link(linkId)
    const title = source.title(block, link)
    const description = source.plain(descriptionId, link)
    return title && button && !isMissing(descriptionId, description)
      ? {
          type: "infobar",
          title,
          ...(description && { description }),
          ...button,
        }
      : undefined
  },
  imagegallery: ({ items = [] }, source) => {
    const images = items.flatMap(({ imageId, descriptionId }) => {
      const image = source.image(imageId)
      if (!image) return []
      const caption = source.plain(descriptionId)
      return [{ ...image, ...(caption && { caption }) }]
    })
    return { type: "imagegallery", images }
  },
  button: ({ linkId }, source) => {
    const button = toButton(source.standaloneLink(linkId))
    return button && { type: "button", alignment: "left", ...button }
  },
  infocards: (block, source) => {
    const { descriptionId, items = [] } = block
    const title = source.title(block)
    const subtitle = source.plain(descriptionId)
    const textItems = buildTextItems({ type: "infocards", items }, source)
    if (!title || !textItems || isMissing(descriptionId, subtitle)) {
      return undefined
    }
    const cards = textItems.map(({ link, ...text }) => ({
      ...text,
      ...(link && { url: link.href }),
    }))
    const base = {
      type: "infocards" as const,
      title,
      ...(subtitle && { subtitle }),
    }
    const images = items.map(({ imageId }) => source.image(imageId))
    if (images.length > 0 && images.every((image) => image !== undefined)) {
      return {
        ...base,
        variant: "cardsWithImages",
        cards: cards.map((card, index) => ({
          ...card,
          imageUrl: images[index]?.src ?? "",
          imageAlt: images[index]?.alt ?? "",
        })),
      }
    }
    for (const leaf of source.used) {
      if (!isTextLeaf(leaf)) source.used.delete(leaf)
    }
    return { ...base, variant: "cardsWithoutImages", cards }
  },
  infocols: (block, source) => {
    const { descriptionId, items } = block
    const title = source.title(block)
    const subtitle = source.plain(descriptionId)
    const textItems = buildTextItems({ type: "infocols", items }, source)
    if (!title || !textItems || isMissing(descriptionId, subtitle)) {
      return undefined
    }
    return {
      type: "infocols",
      title,
      ...(subtitle && { subtitle }),
      infoBoxes: textItems.map(({ link, ...text }) => ({
        ...text,
        ...(link && { buttonLabel: link.text, buttonUrl: link.href }),
      })),
    }
  },
  keystatistics: (block, source) => {
    const { items = [] } = block
    const title = source.title(block)
    const statistics = items.flatMap((item) => {
      const value = source.plain(item.titleId)
      const label = source.plain(item.descriptionId)
      return value && label ? [{ value, label }] : []
    })
    return title && statistics.length === items.length
      ? { type: "keystatistics", title, statistics }
      : undefined
  },
  steps: (block, source) => {
    const { descriptionId, items } = block
    const title = source.title(block)
    const subtitle = source.plain(descriptionId)
    const textItems = buildTextItems({ type: "steps", items }, source)
    if (!title || !textItems || isMissing(descriptionId, subtitle)) {
      return undefined
    }
    return {
      type: "steps",
      title,
      ...(subtitle && { subtitle }),
      numberStyle: "numeral",
      steps: textItems.map(({ link, title: stepTitle, ...text }) => ({
        title: stepTitle.replace(STEP_PREFIX, ""),
        ...text,
        ...(link && { buttonLabel: link.text, buttonUrl: link.href }),
      })),
    }
  },
  map: ({ linkId, titleId }, source) => {
    const embed = toEmbed(source.standaloneLink(linkId), source.plain(titleId))
    return embed && { type: "map", ...embed }
  },
  video: ({ linkId, titleId }, source) => {
    const link = source.standaloneLink(linkId)
    const embed = toEmbed(
      link,
      source.plain(titleId),
      link && toVideoUrl(link.href),
    )
    return embed && { type: "video", ...embed }
  },
  formsg: ({ linkId, titleId }, source) => {
    const embed = toEmbed(source.standaloneLink(linkId), source.plain(titleId))
    return embed && { type: "formsg", ...embed }
  },
}

const VALIDATORS = new Map(
  (Object.keys(BUILDERS) as AllowedBlockType[]).map((component) => [
    component,
    ajv.compile<IsomerComponent>(getComponentSchema({ component })),
  ]),
)

const getReferencedIds = (block: PlanBlock): string[] =>
  [
    block.titleId,
    block.descriptionId,
    block.imageId,
    ...(block.unitIds ?? []),
    ...(block.items ?? []).flatMap((item) => [
      item.titleId,
      item.descriptionId,
      item.imageId,
    ]),
    ...(block.rows ?? []).flat(),
  ].filter((id) => id !== undefined)

const buildTable = (
  rows: string[][],
  leavesOf: (id: string) => Leaf[],
  isPlaced: (leaf: Leaf) => boolean,
): { node: ProseNode; leaves: TextLeaf[] } | undefined => {
  const columnCount = rows[0]?.length ?? 0
  if (
    rows.length < 2 ||
    columnCount < 2 ||
    rows.some((row) => row.length !== columnCount)
  ) {
    return undefined
  }
  const leaves: TextLeaf[] = []
  const cells = rows.map((row) =>
    row.map((id) => {
      if (!id) return { type: "paragraph" as const }
      const [leaf, ...others] = leavesOf(id)
      if (!leaf || others.length > 0 || !isTextLeaf(leaf) || leaf.item) {
        return undefined
      }
      const node = headingToBold(leaf.unit.node)
      if (
        node.type !== "paragraph" ||
        isPlaced(leaf) ||
        leaves.includes(leaf)
      ) {
        return undefined
      }
      leaves.push(leaf)
      return node
    }),
  )
  if (leaves.length === 0 || cells.flat().some((cell) => !cell)) {
    return undefined
  }
  return {
    leaves,
    node: {
      type: "table",
      attrs: { caption: "" },
      content: cells.map((row, index) => ({
        type: "tableRow" as const,
        content: row.map((cell) => ({
          type: index === 0 ? ("tableHeader" as const) : ("tableCell" as const),
          content: [cell ?? { type: "paragraph" as const }],
        })),
      })),
    },
  }
}

const getStatedDate = (
  documentDate: Plan["documentDate"],
  leavesOf: (id: string | undefined) => Leaf[],
): Date | undefined => {
  if (!documentDate) return undefined
  const date = parse(documentDate.date, "yyyy-MM-dd", new Date())
  if (!isValid(date)) return undefined
  const text = leavesOf(documentDate.unitId)
    .filter(isTextLeaf)
    .map(getLeafText)
    .join(" ")
    .toLowerCase()
  const numbers = (text.match(/\d+/g) ?? []).map(Number)
  const isStated =
    numbers.includes(date.getDate()) &&
    (numbers.includes(date.getFullYear()) ||
      numbers.includes(date.getFullYear() % 100)) &&
    (text.includes(format(date, "MMM").toLowerCase()) ||
      numbers.includes(date.getMonth() + 1))
  return isStated ? date : undefined
}

const EMPTY_PLAN: Plan = {
  summary: {},
  blocks: [],
  altTexts: [],
  omitted: [],
}

export interface AssembledPage {
  page: ReturnType<typeof createDefaultPage>
  reviewItems: ReviewItem[]
  failedBlockTypes: string[]
  isPlainText: boolean
  isPlanRejected: boolean
}

interface AssemblePageProps {
  layout: DocumentPageLayout
  units: SourceUnit[]
  plan: Plan | null
}

export const assemblePage = (props: AssemblePageProps): AssembledPage => {
  if (props.plan) {
    const planned = tryAssemblePage(props)
    if (validatePage(planned.page)) return { ...planned, isPlanRejected: false }
  }
  const plainText = tryAssemblePage({ ...props, plan: null })
  if (!validatePage(plainText.page)) {
    throw new Error(
      "The document doesn't make a valid page, even as plain text",
    )
  }
  return { ...plainText, isPlanRejected: props.plan !== null }
}

const tryAssemblePage = ({
  layout,
  units,
  plan: maybePlan,
}: AssemblePageProps): Omit<AssembledPage, "isPlanRejected"> => {
  const plan = maybePlan ?? EMPTY_PLAN
  const leaves = getLeaves(units)
  const leavesById = new Map<string, Leaf[]>()
  for (const leaf of leaves) {
    leavesById.set(leaf.id, [leaf])
    if (leaf.id !== leaf.unit.id) {
      const list = leavesById.get(leaf.unit.id) ?? []
      leavesById.set(leaf.unit.id, [...list, leaf])
    }
  }
  const leavesOf = (id: string | undefined) =>
    leavesById.get(id?.trim() ?? "") ?? []

  const linksById = new Map(
    getNumberedLinks(units).map((link) => [link.id, link]),
  )
  const plannedAltTexts = new Map(
    plan.altTexts.map(({ imageId, alt }) => [
      imageId.trim(),
      toValidAltText(alt),
    ]),
  )
  const altOf = ({ unit }: ImageLeaf) =>
    unit.alt ?? plannedAltTexts.get(unit.id)

  const omittedIds = new Set(plan.omitted.map(({ unitId }) => unitId.trim()))
  const headingLevels = units.flatMap((unit) =>
    unit.type === "text" &&
    unit.node.type === "heading" &&
    !omittedIds.has(unit.id)
      ? [unit.node.attrs.level]
      : [],
  )
  const headingOffset =
    headingLevels.length > 0
      ? Math.min(...headingLevels) - MIN_HEADING_LEVEL
      : 0

  const placed = new Set<Leaf>()
  const isPlaced = (leaf: Leaf) => placed.has(leaf)
  const reviewItems: ReviewItem[] = []
  const failedBlockTypes: string[] = []

  const page = createDefaultPage({ layout })
  const maxSummaryLength = getMaxSummaryLength(layout)
  const summary = getSummary()
  if (page.layout === "article") {
    if (summary) page.page.articlePageHeader.summary = summary
    const date = getStatedDate(plan.documentDate, leavesOf)
    if (date) page.page.date = format(date, "dd/MM/yyyy")
  } else {
    if (summary) page.page.contentPageHeader.summary = summary
  }

  const pieces: Piece[] = plan.blocks.flatMap(buildBlock)

  let visualsNotAdded = 0
  for (const id of omittedIds) {
    for (const leaf of leavesOf(id)) {
      if (isPlaced(leaf)) continue
      placed.add(leaf)
      if (isTextLeaf(leaf)) {
        reviewItems.push({ type: "leftOut", text: getLeafText(leaf) })
      } else {
        visualsNotAdded += 1
      }
    }
  }

  let previous: Leaf | undefined
  const onPage = new Set(pieces.flatMap((piece) => piece.leaves))
  for (const leaf of leaves) {
    if (!isPlaced(leaf)) {
      placed.add(leaf)
      if (!isTextLeaf(leaf) && !altOf(leaf)) {
        visualsNotAdded += 1
        continue
      }
      insertAfter(previous, leaf)
      onPage.add(leaf)
      if (isTextLeaf(leaf) && maybePlan) {
        reviewItems.push({ type: "addedAsText", text: getLeafText(leaf) })
      }
    }
    if (onPage.has(leaf)) previous = leaf
  }

  for (const leaf of onPage) {
    const alt = !isTextLeaf(leaf) && !leaf.unit.alt && altOf(leaf)
    if (alt) reviewItems.push({ type: "aiAltText", alt })
  }
  if (visualsNotAdded > 0) {
    reviewItems.push({ type: "visualsNotAdded", count: visualsNotAdded })
  }
  if (!maybePlan) reviewItems.unshift({ type: "pageAsText" })

  page.content = toComponents(pieces) as typeof page.content
  return { page, reviewItems, failedBlockTypes, isPlainText: !maybePlan }

  function getSummary(): string | undefined {
    const [leaf, ...others] = leavesOf(plan.summary.sourceId)
    if (leaf && others.length === 0 && isTextLeaf(leaf)) {
      const text = getLeafText(leaf)
      const { type } = leaf.unit.node
      const isPassage = type === "paragraph" || type === "heading"
      if (isPassage && text && text.length <= maxSummaryLength) {
        const wouldLoseLinks = getLinks(leaf.unit.node).length > 0
        if (!wouldLoseLinks) placed.add(leaf)
        return text
      }
    }
    const generated = cleanLine(plan.summary.generated ?? "")
    if (generated && generated.length <= maxSummaryLength) {
      reviewItems.push({ type: "aiSummary" })
      return generated
    }
    reviewItems.push({ type: "missingSummary" })
    return undefined
  }

  function buildBlock(block: PlanBlock): Piece[] {
    const { type } = block

    if (type === "table") {
      const table = buildTable(block.rows ?? [], leavesOf, isPlaced)
      if (table) {
        const component = { type: "prose", content: [table.node] } as const
        if (VALIDATORS.get("prose")?.(component)) {
          table.leaves.forEach((leaf) => placed.add(leaf))
          return [{ type: "component", component, leaves: table.leaves }]
        }
      }
    } else {
      const builder = BUILDERS[type] as
        | Builder<AllowedBlockType>
        | "placedAsProse"
      if (
        builder !== "placedAsProse" &&
        ALLOWED_BLOCK_TYPES[layout].includes(type)
      ) {
        const source = new BlockSource(
          {
            leavesOf,
            linkOf: (id) => linksById.get(id?.trim() ?? ""),
            altOf,
            headingOffset,
          },
          isPlaced,
        )
        const component = builder(block, source)
        if (component && VALIDATORS.get(type)?.(component)) {
          source.used.forEach((leaf) => placed.add(leaf))
          if (source.generatedTitle) {
            reviewItems.push({ type: "aiTitle", title: source.generatedTitle })
          }
          return [{ type: "component", component, leaves: [...source.used] }]
        }
      }
    }

    if (type !== "prose") failedBlockTypes.push(type)
    const fallback = getReferencedIds(block)
      .flatMap(leavesOf)
      .filter((leaf) => {
        const canPlace =
          !isPlaced(leaf) && (isTextLeaf(leaf) || altOf(leaf) !== undefined)
        if (canPlace) placed.add(leaf)
        return canPlace
      })
    if (type !== "prose" && fallback.some(isTextLeaf)) {
      reviewItems.push({ type: "blockAsText", blockType: type })
    }
    return fallback.map(toPiece)
  }

  function toPiece(leaf: Leaf): Piece {
    if (isTextLeaf(leaf)) return { type: "prose", leaves: [leaf] }
    return {
      type: "component",
      component: {
        type: "image",
        src: `${IMAGE_PLACEHOLDER_PREFIX}${leaf.unit.imageId}`,
        alt: altOf(leaf) ?? "",
        size: "default",
      },
      leaves: [leaf],
    }
  }

  function insertAfter(target: Leaf | undefined, leaf: Leaf) {
    const index = target
      ? pieces.findIndex((piece) => (piece.leaves as Leaf[]).includes(target))
      : -1
    const piece = pieces[index]
    if (!target || piece?.type !== "prose") {
      pieces.splice(index + 1, 0, toPiece(leaf))
      return
    }
    const at = (piece.leaves as Leaf[]).indexOf(target) + 1
    const before: Piece = { type: "prose", leaves: piece.leaves.slice(0, at) }
    const after: Piece = { type: "prose", leaves: piece.leaves.slice(at) }
    pieces.splice(index, 1, before, toPiece(leaf), after)
  }

  function toComponents(source: Piece[]): IsomerComponent[] {
    const components: IsomerComponent[] = []
    let text: TextLeaf[] = []
    const flushText = () => {
      const content = toProseNodes(text, headingOffset)
      if (content.length > 0) components.push({ type: "prose", content })
      text = []
    }
    for (const piece of source) {
      if (piece.type === "prose") {
        text.push(...piece.leaves)
        continue
      }
      flushText()
      components.push(piece.component)
    }
    flushText()
    return components
  }
}
