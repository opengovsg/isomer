import type { Editor } from "@tiptap/react"
import { chakra, Flex, Icon, Text, Tooltip } from "@chakra-ui/react"
import { IconButton, Switch } from "@opengovsg/design-system-react"
import { TextSelection } from "@tiptap/pm/state"
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { BiExpand, BiRevision, BiSolidErrorCircle } from "react-icons/bi"
import {
  getExpandedTablePos,
  setTableEditorExpanded,
  subscribeTableEditorExpanded,
} from "~/features/editing-experience/utils/expandTableEditor"

import {
  areTableCaptionErrorsRevealed,
  hasEmptyTableCaption,
  isFilledTable,
  subscribeTableCaptionErrors,
} from "./captionValidation"
import { isPlaceholderTableCaption } from "./utils"

export const TABLE_CAPTION_PLACEHOLDER =
  "Describe this table for screen readers"
export const TABLE_CAPTION_ERROR = "Add a caption, e.g. Fees for 2026 intake."

export interface TableCaptionProps {
  caption: string
  showCaption: boolean
  onCaptionChange: (caption: string) => void
  onShowCaptionChange: (showCaption: boolean) => void
  onResetColumnWidths?: () => void
  editor: Editor
  getPos: () => number | undefined
}

const tableAt = (editor: Editor, pos: number | undefined) => {
  if (typeof pos !== "number") return null
  const node = editor.state.doc.nodeAt(pos)
  return node?.type.name === "table" ? node : null
}

// A node selection of the table itself counts as inside.
const isSelectionInsideTable = (editor: Editor, pos: number | undefined) => {
  const table = tableAt(editor, pos)
  if (!table || typeof pos !== "number") return false
  const { from, to } = editor.state.selection
  const end = pos + table.nodeSize
  return (from > pos && to < end) || (from === pos && to === end)
}

/** Flags an empty caption once the selection leaves a filled table, or when the author clears it. */
const useCaptionErrorFlag = (
  editor: Editor,
  getPos: () => number | undefined,
) => {
  const [hasLeftEmpty, setHasLeftEmpty] = useState(false)

  useEffect(() => {
    let wasInside = isSelectionInsideTable(editor, getPos())
    const onSelectionUpdate = ({
      transaction,
    }: {
      transaction: { docChanged: boolean }
    }) => {
      const pos = getPos()
      const isInside = isSelectionInsideTable(editor, pos)
      const hasLeft = wasInside && !isInside && !transaction.docChanged
      wasInside = isInside
      if (!hasLeft) return
      const table = tableAt(editor, pos)
      if (table && isFilledTable(table) && hasEmptyTableCaption(table)) {
        setHasLeftEmpty(true)
      }
    }
    editor.on("selectionUpdate", onSelectionUpdate)
    return () => {
      editor.off("selectionUpdate", onSelectionUpdate)
    }
  }, [editor, getPos])

  return [hasLeftEmpty, setHasLeftEmpty] as const
}

export const TableCaption = ({
  caption,
  showCaption,
  onCaptionChange,
  onShowCaptionChange,
  onResetColumnWidths,
  editor,
  getPos,
}: TableCaptionProps) => {
  const switchId = useId()
  const errorId = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isEmpty = isPlaceholderTableCaption(caption)
  const value = isEmpty ? "" : caption

  const expanded = useSyncExternalStore(
    (listener) => subscribeTableEditorExpanded(editor, listener),
    () => getExpandedTablePos(editor) !== null,
    () => false,
  )
  const errorsRevealed = useSyncExternalStore(
    (listener) => subscribeTableCaptionErrors(editor, listener),
    () => areTableCaptionErrorsRevealed(editor),
    () => false,
  )
  const [isFlagged, setIsFlagged] = useCaptionErrorFlag(editor, getPos)
  const showError = isEmpty && (errorsRevealed || isFlagged)

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    // Uncontrolled so typing mid-text keeps the caret; sync outside changes like undo.
    if (textarea.value !== value) textarea.value = value
    textarea.style.height = "auto"
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [value])

  const moveIntoFirstCell = () => {
    const pos = getPos()
    if (typeof pos !== "number") return
    editor.commands.focus(
      TextSelection.near(editor.state.doc.resolve(pos + 1)).from,
    )
  }

  return (
    <Flex direction="column" gap="0.5rem" pb="0.75rem" w="100%">
      <Flex align="center" justify="space-between" gap="0.25rem" w="100%">
        {editor.isEditable ? (
          <chakra.textarea
            ref={textareaRef}
            flex="1"
            minW={0}
            rows={1}
            resize="none"
            overflow="hidden"
            bg="transparent"
            outline="none"
            cursor="pointer"
            _focus={{ cursor: "text" }}
            textStyle="body-2"
            color="base.content.default"
            _placeholder={{ color: "base.content.medium" }}
            aria-label="Table caption"
            aria-invalid={showError || undefined}
            aria-describedby={showError ? errorId : undefined}
            placeholder={TABLE_CAPTION_PLACEHOLDER}
            defaultValue={value}
            onChange={(event) => {
              const nextCaption = event.target.value.replace(/\s*\n\s*/g, " ")
              if (isPlaceholderTableCaption(nextCaption)) setIsFlagged(true)
              onCaptionChange(nextCaption)
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                return
              }
              event.preventDefault()
              moveIntoFirstCell()
            }}
          />
        ) : (
          <Text
            flex="1"
            minW={0}
            textStyle="body-2"
            color={isEmpty ? "base.content.medium" : "base.content.default"}
            whiteSpace="normal"
            wordBreak="break-word"
          >
            {value || TABLE_CAPTION_PLACEHOLDER}
          </Text>
        )}
        <Flex align="center" gap="0.5rem" flexShrink={0}>
          <Flex align="center" gap="0.5rem" px="0.5rem">
            <Text
              as="label"
              htmlFor={switchId}
              textStyle="body-2"
              color="base.content.default"
            >
              Show caption
            </Text>
            <Switch
              id={switchId}
              size="sm"
              isChecked={showCaption}
              isDisabled={!editor.isEditable}
              onChange={(event) => onShowCaptionChange(event.target.checked)}
            />
          </Flex>
          {onResetColumnWidths && (
            <Tooltip label="Reset column width" hasArrow>
              <IconButton
                aria-label="Reset column width"
                variant="clear"
                color="interaction.links.default"
                fontSize="1rem"
                icon={<BiRevision />}
                minW="unset"
                minH="unset"
                h="auto"
                p="0.5rem"
                onClick={onResetColumnWidths}
              />
            </Tooltip>
          )}
          {!expanded && (
            <Tooltip label="Expand table" hasArrow openDelay={500}>
              <IconButton
                variant="clear"
                size="xs"
                aria-label="Expand table"
                color="interaction.links.default"
                icon={
                  <Icon
                    as={BiExpand}
                    color="interaction.links.default"
                    boxSize="1rem"
                  />
                }
                flexShrink={0}
                onClick={() => {
                  const tablePos = getPos()
                  if (typeof tablePos !== "number") return
                  setTableEditorExpanded(editor, tablePos)
                }}
              />
            </Tooltip>
          )}
        </Flex>
      </Flex>
      {showError && (
        <Flex id={errorId} align="center" gap="0.5rem">
          <Icon
            as={BiSolidErrorCircle}
            boxSize="1rem"
            color="utility.feedback.critical"
          />
          <Text textStyle="body-2" color="utility.feedback.critical">
            {TABLE_CAPTION_ERROR}
          </Text>
        </Flex>
      )}
    </Flex>
  )
}
