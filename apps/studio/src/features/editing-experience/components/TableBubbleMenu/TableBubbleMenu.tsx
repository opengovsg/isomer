import type { Editor } from "@tiptap/react"
import type { RefObject } from "react"
import { Flex, Icon, Portal, VStack } from "@chakra-ui/react"
import { memo, useCallback, useLayoutEffect, useRef, useState } from "react"
import { BiPencil } from "react-icons/bi"

import { TableBubbleMenuActions } from "./TableBubbleMenuActions"
import { useTableBubbleMenu } from "./useTableBubbleMenu"
import { TABLE_BUBBLE_MENU_ACTIONS_MIN_WIDTH_PX } from "./useTableBubbleMenuPosition"

export interface TableBubbleMenuProps {
  editor: Editor
  isDragReordering?: boolean
  /** Keeps the portaled pencil inside the expanded-table dialog so it stays clickable. */
  portalContainerRef?: RefObject<HTMLElement | null>
}

export const TableBubbleMenu = memo(function TableBubbleMenu({
  editor,
  isDragReordering = false,
  portalContainerRef,
}: TableBubbleMenuProps) {
  const {
    show,
    kind,
    isActivated,
    menuRef,
    actionsRef,
    triggerRef,
    triggerPosition,
    actionsPosition,
    onMenuFocus,
    onMenuBlur,
    toggleMenu,
    deactivateMenu,
  } = useTableBubbleMenu(editor, isDragReordering)
  const actionsMaxWidth = actionsPosition?.maxWidth ?? null
  const [actionsReadyToShow, setActionsReadyToShow] = useState(false)
  const actionsNodeRef = useRef<HTMLDivElement | null>(null)
  const actionsShown = Boolean(actionsPosition && actionsReadyToShow)
  const setActionsNode = useCallback(
    (node: HTMLDivElement | null) => {
      actionsNodeRef.current = node
      actionsRef(node)
    },
    [actionsRef],
  )

  // max-content is measured while hidden at left 0. A later placement can
  // flip the list once that height is known. Hide on every new position so
  // the previous box is not painted, then show the placed box. Opacity hides
  // the list without dropping focus from the action the author is using.
  useLayoutEffect(() => {
    if (!isActivated || !actionsPosition) {
      setActionsReadyToShow(false)
      return
    }
    setActionsReadyToShow(false)
    const frame = window.requestAnimationFrame(() => {
      setActionsReadyToShow(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [isActivated, actionsPosition])

  // Opacity keeps the focused action focused, but those buttons stay in the
  // tab order. While the list is invisible, take every other action out of
  // that order so Tab cannot land on a control the author cannot see.
  useLayoutEffect(() => {
    const root = actionsNodeRef.current
    if (!root || !isActivated) return

    const active = document.activeElement
    for (const button of root.querySelectorAll("button")) {
      if (actionsShown) {
        const previous = button.dataset.placementTabIndex
        if (previous === undefined) continue
        if (previous === "") button.removeAttribute("tabindex")
        else button.setAttribute("tabindex", previous)
        delete button.dataset.placementTabIndex
        continue
      }
      if (button === active) continue
      if (button.dataset.placementTabIndex === undefined) {
        button.dataset.placementTabIndex = button.getAttribute("tabindex") ?? ""
      }
      button.tabIndex = -1
    }
  }, [actionsShown, isActivated, actionsPosition])

  if (!show) {
    return null
  }

  return (
    <Portal containerRef={portalContainerRef}>
      <div
        ref={menuRef}
        // Lets focus move between this portaled menu and Chakra modals (e.g. Table Settings).
        data-no-focus-lock
        onFocus={onMenuFocus}
        onBlur={onMenuBlur}
      >
        {isActivated && (
          <VStack
            ref={setActionsNode}
            align="stretch"
            textAlign="left"
            position="fixed"
            left={actionsPosition ? `${actionsPosition.x}px` : 0}
            top={actionsPosition ? `${actionsPosition.y}px` : 0}
            // No coordinates yet: stay unfocusable. A new coordinate keeps
            // focus, but stays invisible until that placement has been committed.
            visibility={actionsPosition ? "visible" : "hidden"}
            opacity={actionsPosition && actionsReadyToShow ? 1 : 0}
            pointerEvents={
              actionsPosition && actionsReadyToShow ? "auto" : "none"
            }
            zIndex="dropdown"
            data-table-bubble-menu-actions
            bg="base.canvas.default"
            boxShadow="sm"
            borderRadius="0.25rem"
            border="1px solid"
            borderColor="base.divider.medium"
            py="0.5rem"
            gap="0"
            minW={
              actionsMaxWidth === null
                ? "10rem"
                : `${Math.min(TABLE_BUBBLE_MENU_ACTIONS_MIN_WIDTH_PX, actionsMaxWidth)}px`
            }
            // Measured hidden at left 0. max-content (as Floating UI recommends) stops the
            // list re-wrapping at its real x, which would move a list placed above the pencil.
            w="max-content"
            maxW={actionsMaxWidth === null ? undefined : `${actionsMaxWidth}px`}
          >
            <TableBubbleMenuActions
              editor={editor}
              kind={kind}
              onColorSet={deactivateMenu}
            />
          </VStack>
        )}
        <Flex
          ref={triggerRef}
          as="button"
          type="button"
          aria-label="Table actions"
          aria-pressed={isActivated}
          data-table-bubble-menu
          data-table-bubble-menu-trigger
          position="fixed"
          left={triggerPosition ? `${triggerPosition.x}px` : 0}
          top={triggerPosition ? `${triggerPosition.y}px` : 0}
          visibility={triggerPosition ? "visible" : "hidden"}
          zIndex="dropdown"
          p="0.5rem"
          borderRadius="full"
          cursor="pointer"
          bg={isActivated ? "interaction.main.default" : "base.canvas.default"}
          boxShadow="0 0 10px 0 rgba(191, 191, 191, 0.50)"
          transition="background-color 0.15s, box-shadow 0.15s, filter 0.15s"
          sx={{
            _hover: {
              boxShadow: "0 0 12px 0 rgba(191, 191, 191, 0.65)",
              ...(isActivated
                ? { filter: "brightness(0.92)" }
                : { bg: "interaction.main-subtle.default" }),
            },
          }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={toggleMenu}
        >
          <Icon
            as={BiPencil}
            fontSize="0.75rem"
            color={isActivated ? "white" : "interaction.main.default"}
          />
        </Flex>
      </div>
    </Portal>
  )
})
