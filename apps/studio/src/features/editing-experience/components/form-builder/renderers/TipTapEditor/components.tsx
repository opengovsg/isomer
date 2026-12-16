import type { BoxProps } from "@chakra-ui/react"
import type { EditorContentProps, Editor as TiptapEditor } from "@tiptap/react"
import type { PropsWithChildren, RefObject } from "react"
import type { EditorMenuBar } from "~/components/PageEditor/MenuBar/MenuBar"
import { Box, Flex, FocusLock, VStack } from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { EditorContent } from "@tiptap/react"
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { ExpandedTableMenuBar } from "~/components/PageEditor/MenuBar/ExpandedTableMenuBar"
import { TableBubbleMenu } from "~/features/editing-experience/components/TableBubbleMenu/TableBubbleMenu"
import { EDITOR_CONTENT_AREA_ATTR } from "~/features/editing-experience/components/TableBubbleMenu/useTableBubbleMenuPosition"
import { TableDragHandles } from "~/features/editing-experience/components/TableDragHandles"
import {
  EXPANDED_TABLE_ATTR,
  ISOLATE_EXPANDED_TABLE_ATTR,
  getExpandedTablePos,
  setTableEditorExpanded,
  subscribeTableEditorExpanded,
} from "~/features/editing-experience/utils/expandTableEditor"

/** Room left between the pinned toolbar and the caret. */
const CARET_GAP_BELOW_TOOLBAR = 18

/**
 * Toolbar included. Matches the old fixed height, so no nested editor is ever
 * shorter than it used to be.
 */
const NESTED_EDITOR_MIN_HEIGHT = "22.5rem"

const EditorContainer = ({
  children,
  isNested,
}: PropsWithChildren<{ isNested?: boolean }>) => {
  const containerProps: Partial<BoxProps> = useMemo(() => {
    if (isNested) {
      // Grows with its content: the drawer's form area scrolls instead, so a
      // long accordion is never read through a fixed 360px window (ISOM-2170).
      // Nothing here clips: toolbar dropdowns (lists, table size, overflow)
      // render inline and must be able to hang past a short empty editor, and
      // a scroll container would stop the toolbar from sticking. The toolbar
      // and content round their own corners instead.
      return {
        h: "auto",
        minH: NESTED_EDITOR_MIN_HEIGHT,
        display: "flex",
        flexDirection: "column",
        borderRadius: "4px",
        border: "1px solid",
        borderColor: "base.divider.strong",
        _groupFocusWithin: {
          borderColor: "utility.focus-default",
          boxShadow: `0 0 0 1px #1361F0`,
        },
      }
    }
    return {}
  }, [isNested])

  return (
    <Box
      wordBreak="break-word"
      h="100%"
      transitionProperty="common"
      transitionDuration="normal"
      {...containerProps}
    >
      <VStack
        h="100%"
        w="100%"
        gap="0"
        minH={0}
        flex={isNested ? "1" : undefined}
      >
        {children}
      </VStack>
    </Box>
  )
}

const EditorContentWrapper = ({
  editor,
  containerRef,
  showTableExtras,
  onDragStateChange,
  expandedTablePos,
  growsWithContent,
}: Pick<EditorContentProps, "editor"> & {
  containerRef: RefObject<HTMLDivElement>
  showTableExtras?: boolean
  onDragStateChange?: (isDragging: boolean) => void
  expandedTablePos: number | null
  growsWithContent?: boolean
}) => {
  return (
    <Box
      ref={containerRef}
      {...{ [EDITOR_CONTENT_AREA_ATTR]: "" }}
      position="relative"
      w="100%"
      flex="1 1 auto"
      minH={0}
      display="flex"
      flexDirection="column"
      // A nested editor grows instead of scrolling, so it must not read as a
      // scroll container: the table pencil finds its scroller by walking up to
      // the first overflow-y auto box, and that has to be the drawer. `clip`
      // (unlike `hidden`) leaves overflow-y at visible.
      overflowX={growsWithContent ? "clip" : "hidden"}
      overflowY={growsWithContent ? "visible" : "auto"}
      // Its own stacking layer, so table handles and buttons (z-index 2 to 4)
      // stay under the sticky toolbar instead of painting over it.
      zIndex={growsWithContent ? 0 : undefined}
      borderBottomRadius={growsWithContent ? "3px" : undefined}
      sx={{
        [`& .ProseMirror[${ISOLATE_EXPANDED_TABLE_ATTR}] > :not([${EXPANDED_TABLE_ATTR}])`]:
          {
            display: "none",
          },
      }}
    >
      <Box
        as={EditorContent}
        editor={editor}
        w="100%"
        flex="1 1 auto"
        minH="100%"
        display="flex"
        flexDirection="column"
        cursor="text"
        sx={{
          ".tiptap": {
            boxSizing: "border-box",
            flex: "1 1 auto",
            minHeight: "100%",
            padding: "1rem",
            backgroundColor: "white",
          },
        }}
      />
      {showTableExtras && (
        <TableDragHandles
          editor={editor}
          containerRef={containerRef}
          onDragStateChange={onDragStateChange}
          expandedTablePos={expandedTablePos}
        />
      )}
    </Box>
  )
}

interface EditorProps {
  menubar: EditorMenuBar
  editor: TiptapEditor
  isNested?: boolean
}

export const Editor = ({ editor, menubar, isNested }: EditorProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const [isDragReordering, setIsDragReordering] = useState(false)
  const expandedTablePos = useSyncExternalStore(
    (listener) => subscribeTableEditorExpanded(editor, listener),
    () => getExpandedTablePos(editor),
    () => null,
  )
  const editorInDialog = expandedTablePos !== null
  const isTableEditor = editor.extensionManager.extensions.some(
    (ext) => ext.name === "table",
  )

  useEffect(() => {
    return () => {
      setTableEditorExpanded(editor, null)
    }
  }, [editor])

  const hasStickyToolbar = !!isNested && !editorInDialog
  const stickyToolbarRef = useRef<HTMLDivElement>(null)
  // The toolbar wraps onto more rows in a narrow drawer, so measure it.
  const [stickyToolbarHeight, setStickyToolbarHeight] = useState(0)
  // Sticky offsets start inside the scroller's padding, which differs between
  // drawers (16px) and settings pages (24px), so cancel the real padding.
  // null: the form has no scroll area of its own. Pages that scroll the whole
  // window (the central banner) have a fixed header the toolbar would hide
  // under, so it does not pin there.
  const [stickyToolbarTop, setStickyToolbarTop] = useState<string | null>(null)
  // Expanding a table takes the editor out of the form, which shrinks it and
  // resets its scroll, so remember where the officer was and go back there.
  const formScrollTopRef = useRef<number | null>(null)
  useLayoutEffect(() => {
    const toolbar = stickyToolbarRef.current
    if (!hasStickyToolbar || !toolbar) return
    let scroller: HTMLElement | null = null
    for (let node = toolbar.parentElement; node; node = node.parentElement) {
      const { overflowY } = getComputedStyle(node)
      if (overflowY === "auto" || overflowY === "scroll") {
        scroller = node
        break
      }
    }
    setStickyToolbarTop(
      scroller ? `-${getComputedStyle(scroller).paddingTop}` : null,
    )
    if (!scroller) return
    const form = scroller
    if (formScrollTopRef.current !== null) {
      form.scrollTop = formScrollTopRef.current
    }
    const remember = () => {
      formScrollTopRef.current = form.scrollTop
    }
    // Layout-effect cleanup runs before the browser clamps the scroll, so the
    // reset to the top is never recorded.
    form.addEventListener("scroll", remember, { passive: true })
    return () => form.removeEventListener("scroll", remember)
  }, [hasStickyToolbar])
  useLayoutEffect(() => {
    const toolbar = stickyToolbarRef.current
    if (!hasStickyToolbar || !toolbar) return
    const measure = () => setStickyToolbarHeight(toolbar.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(toolbar)
    return () => observer.disconnect()
  }, [hasStickyToolbar])

  useEffect(() => {
    // Off in the expanded table: it has no pinned toolbar to clear.
    if (
      !hasStickyToolbar ||
      stickyToolbarTop === null ||
      stickyToolbarHeight === 0
    )
      return
    const previous = editor.options.editorProps
    const clearance = stickyToolbarHeight + CARET_GAP_BELOW_TOOLBAR
    // The pinned toolbar covers the top of the drawer, so keep the caret
    // clear of it when typing or arrowing up scrolls the drawer.
    editor.setOptions({
      editorProps: {
        ...previous,
        scrollThreshold: { top: clearance, right: 0, bottom: 0, left: 0 },
        scrollMargin: { top: clearance, right: 5, bottom: 5, left: 5 },
      },
    })
    return () => {
      if (editor.isDestroyed) return
      // ProseMirror merges props, so name these two to put them back.
      editor.setOptions({
        editorProps: {
          ...previous,
          scrollThreshold: previous.scrollThreshold,
          scrollMargin: previous.scrollMargin,
        },
      })
    }
  }, [editor, hasStickyToolbar, stickyToolbarTop, stickyToolbarHeight])

  useEffect(() => {
    if (!editorInDialog) return
    editor.commands.focus()
  }, [editor, editorInDialog])

  const closeExpandedTable = () => {
    setTableEditorExpanded(editor, null)
  }

  // Render as an element. Calling `menubar()` here would run its hooks inside
  // Editor, so swapping in the expanded toolbar would change Editor's hook count.
  const ActiveMenuBar = editorInDialog ? ExpandedTableMenuBar : menubar

  const editorFrame = (
    <Box
      flex={editorInDialog ? "1" : undefined}
      minH={editorInDialog ? 0 : undefined}
      h="100%"
      display="flex"
      flexDirection="column"
    >
      <EditorContainer isNested={isNested && !editorInDialog}>
        {hasStickyToolbar ? (
          // Sticks to the top of the scrolling form while any part of this
          // editor is on screen, so formatting stays in reach.
          <Box
            ref={stickyToolbarRef}
            position={stickyToolbarTop === null ? "relative" : "sticky"}
            top={stickyToolbarTop ?? undefined}
            zIndex={1}
            w="100%"
            flexShrink={0}
          >
            <ActiveMenuBar editor={editor} />
          </Box>
        ) : (
          <ActiveMenuBar editor={editor} />
        )}
        {isTableEditor && (
          <TableBubbleMenu
            editor={editor}
            isDragReordering={isDragReordering}
            portalContainerRef={editorInDialog ? dialogRef : undefined}
          />
        )}
        <EditorContentWrapper
          editor={editor}
          containerRef={containerRef}
          showTableExtras={isTableEditor}
          onDragStateChange={setIsDragReordering}
          expandedTablePos={expandedTablePos}
          growsWithContent={isNested && !editorInDialog}
        />
      </EditorContainer>
    </Box>
  )

  // FocusLock's wrapper must not become a layout box. The editor stays in this
  // one tree: moving it into a modal and back detaches ProseMirror before the
  // drag handles can measure, so the handles never return.
  useLayoutEffect(() => {
    const parent = dialogRef.current?.parentElement
    if (parent) parent.style.display = "contents"
  }, [editorInDialog])

  return (
    <>
      {editorInDialog && (
        <Box
          className="chakra-modal__overlay"
          position="fixed"
          inset={0}
          bg="blackAlpha.600"
          zIndex={30}
        />
      )}
      <FocusLock
        isDisabled={!editorInDialog}
        autoFocus={false}
        restoreFocus
        lockFocusAcrossFrames
      >
        <Box
          ref={dialogRef}
          role={editorInDialog ? "dialog" : undefined}
          aria-modal={editorInDialog || undefined}
          aria-label={editorInDialog ? "Expanded table" : undefined}
          data-expanded-table-editor={editorInDialog ? "" : undefined}
          position={editorInDialog ? "fixed" : undefined}
          inset={editorInDialog ? 0 : undefined}
          // Above the navbar (docked, 10) and the overlay, below the dropdown
          // layer, so the cell pencil paints on top of this dialog.
          zIndex={editorInDialog ? 31 : undefined}
          m={0}
          h={editorInDialog ? "100vh" : "100%"}
          maxH={editorInDialog ? "100vh" : undefined}
          w={editorInDialog ? "100vw" : undefined}
          maxW={editorInDialog ? "100vw" : undefined}
          bg={editorInDialog ? "white" : undefined}
          borderRadius={editorInDialog ? 0 : undefined}
          display="flex"
          flexDirection="column"
          overflow={editorInDialog ? "hidden" : undefined}
        >
          {editorInDialog && (
            <Flex justify="flex-end" flexShrink={0} px="1rem" py="0.75rem">
              <Button variant="solid" onClick={closeExpandedTable}>
                Back to editing
              </Button>
            </Flex>
          )}
          {editorFrame}
        </Box>
      </FocusLock>
    </>
  )
}
