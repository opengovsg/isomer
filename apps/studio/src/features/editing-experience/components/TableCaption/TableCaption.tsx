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
  subscribeTableCaptionErrors,
} from "./captionValidation"
import {
  isEmptyTableCaption,
  isPlaceholderTableCaption,
  normalizeTableCaption,
} from "./utils"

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

const syncTextareaSize = (
  textarea: HTMLTextAreaElement,
  value: string,
): void => {
  if (textarea.value !== value) textarea.value = value
  // Hidden expanded-table siblings have width 0; measuring then collapses
  // the field and it stays collapsed after the table is shown again.
  if (textarea.clientWidth === 0) return
  textarea.style.height = "auto"
  textarea.style.height = `${textarea.scrollHeight}px`
}

const useUncontrolledAutosizeTextarea = (value: string) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    syncTextareaSize(textarea, value)
    let lastWidth = textarea.clientWidth
    const observer = new ResizeObserver(() => {
      if (textarea.clientWidth === 0 || textarea.clientWidth === lastWidth) {
        return
      }
      lastWidth = textarea.clientWidth
      syncTextareaSize(textarea, value)
    })
    observer.observe(textarea)
    if (textarea.parentElement) observer.observe(textarea.parentElement)
    return () => observer.disconnect()
  }, [value])
  return textareaRef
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
  const normalizedCaption = normalizeTableCaption(caption)
  // Legacy defaults look empty until the author types. After that, keep the
  // typed text even when it equals a legacy default such as "Table caption".
  const [hasEditedCaption, setHasEditedCaption] = useState(false)
  const captionFromFieldRef = useRef<string | null>(null)
  useEffect(() => {
    if (
      captionFromFieldRef.current !== null &&
      normalizeTableCaption(caption) !==
        normalizeTableCaption(captionFromFieldRef.current)
    ) {
      setHasEditedCaption(false)
    }
    captionFromFieldRef.current = caption
  }, [caption])
  const value =
    !hasEditedCaption && isPlaceholderTableCaption(normalizedCaption)
      ? ""
      : normalizedCaption
  const textareaRef = useUncontrolledAutosizeTextarea(value)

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
  const [isFlagged, setIsFlagged] = useState(false)
  const showError =
    isEmptyTableCaption(caption) && (errorsRevealed || isFlagged)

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
          // Save focuses this field with element.focus(), which may not match
          // :focus-visible, so the ring is tied to :focus.
          _focus={{
            cursor: "text",
            boxShadow: "focus",
          }}
          textStyle="body-2"
          color="base.content.default"
          _placeholder={{ color: "base.content.medium" }}
          aria-label="Table caption"
          // Legacy defaults can still be saved, so they are not announced as required.
          aria-required={
            isEmptyTableCaption(caption) ||
            hasEditedCaption ||
            !isPlaceholderTableCaption(normalizedCaption)
          }
          aria-invalid={showError || undefined}
          aria-describedby={showError ? errorId : undefined}
          placeholder={TABLE_CAPTION_PLACEHOLDER}
          defaultValue={value}
          onBlur={() => {
            if (isEmptyTableCaption(caption)) setIsFlagged(true)
          }}
          onChange={(event) => {
            const nextCaption = normalizeTableCaption(event.target.value)
            if (event.target.value !== nextCaption) {
              event.target.value = nextCaption
            }
            captionFromFieldRef.current = nextCaption
            setHasEditedCaption(true)
            if (isEmptyTableCaption(nextCaption)) setIsFlagged(true)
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
