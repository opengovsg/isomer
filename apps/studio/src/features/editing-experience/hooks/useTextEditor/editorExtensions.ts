import type { ComponentsWithProse } from "@opengovsg/isomer-components"
import type { Extensions } from "@tiptap/react"
import CharacterCount from "@tiptap/extension-character-count"
import { TableRow } from "@tiptap/extension-table-row"
import TextDirection from "tiptap-text-direction"

import { BANNER_MAX_CHARACTERS } from "../../components/constants"
import {
  BASE_EXTENSIONS,
  HEADING_TYPE,
  IsomerHeading,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  PARAGRAPH_TYPE,
  PROSE_EXTENSIONS,
} from "./constants"

export const PROSE_EDITOR_EXTENSIONS: Extensions = [
  ...PROSE_EXTENSIONS,
  IsomerHeading,
]

export const CALLOUT_EDITOR_EXTENSIONS: Extensions = PROSE_EXTENSIONS

export const ACCORDION_EDITOR_EXTENSIONS: Extensions = [
  ...PROSE_EXTENSIONS,
  TableRow,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
]

export const SIMPLE_PROSE_EDITOR_EXTENSIONS: Extensions = [
  CharacterCount.configure({ limit: BANNER_MAX_CHARACTERS }),
]

// The editor each prose field opens in (JsonFormsProseControl). The server
// checks agent content against the same extensions, since an editor resets
// content it cannot load.
export const EDITOR_EXTENSIONS_BY_FORMAT: Record<
  ComponentsWithProse,
  Extensions
> = {
  prose: PROSE_EDITOR_EXTENSIONS,
  contentpic: PROSE_EDITOR_EXTENSIONS,
  callout: CALLOUT_EDITOR_EXTENSIONS,
  accordion: ACCORDION_EDITOR_EXTENSIONS,
  "simple-prose": SIMPLE_PROSE_EDITOR_EXTENSIONS,
}

export const withBaseExtensions = (extensions: Extensions): Extensions => [
  ...BASE_EXTENSIONS,
  ...extensions,
  TextDirection.configure({
    types: [HEADING_TYPE, PARAGRAPH_TYPE],
  }),
]
