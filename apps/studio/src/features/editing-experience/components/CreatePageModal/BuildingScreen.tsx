import type { KeyboardEvent } from "react"
import type { ParsedDocument } from "~/features/document-import/types"
import {
  Box,
  Flex,
  ModalBody,
  ModalHeader,
  Progress,
  Stack,
  Text,
  usePrefersReducedMotion,
} from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { useEffect, useRef, useState } from "react"
import { AppGrid } from "~/templates/AppGrid"

import type { PageBuild } from "./useDocumentPage"
import { AssemblingPreview } from "./AssemblingPreview"
import { useCreatePageWizard } from "./CreatePageWizardContext"
import { DocumentPaper, MAX_UNITS_SHOWN } from "./DocumentPaper"

const LONG_WAIT_MS = 60_000
const SCROLL_DELAY_MS = 2_000
const MIN_SCROLL_MS = 5_000
const SCROLL_MS_PER_UNIT = 350

const KEYFRAMES = {
  "@keyframes buildScan": { from: { top: "-20%" }, to: { top: "100%" } },
  "@keyframes buildScrollPaper": {
    from: { transform: "translateY(0)" },
    to: { transform: "translateY(min(0px, calc(-100% + 60vh)))" },
  },
  "@keyframes buildConfetti": {
    from: { transform: "translate(0, 0) rotate(0)", opacity: 1 },
    to: {
      transform: "translate(var(--x), var(--y)) rotate(var(--r))",
      opacity: 0,
    },
  },
  "@keyframes buildFadeUp": {
    from: { opacity: 0, transform: "translateY(0.5rem)" },
    to: { opacity: 1, transform: "none" },
  },
}

const useIsLongWait = () => {
  const [isLongWait, setIsLongWait] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsLongWait(true), LONG_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  return isLongWait
}

const getMessage = (
  stage: PageBuild["stage"],
  isLongWait: boolean,
  { wordCount, images }: ParsedDocument,
) => {
  if (stage === "ready") return "Ta-da!"
  if (stage === "assembling" && images.size > 0) return "Uploading your images"
  if (stage !== "planning") return "Putting everything in place"
  if (isLongWait) {
    return "Still going. Long documents take a little longer"
  }
  return `Finding the best way to present your ${wordCount.toLocaleString("en-SG")} words`
}

const CONFETTI_COUNT = 80
const CONFETTI_COLOURS = [
  "interaction.main.default",
  "interaction.main-subtle.active",
  "green.300",
  "yellow.100",
  "red.200",
]

const Confetti = () => (
  <Box
    aria-hidden
    position="absolute"
    top="45%"
    left="62%"
    pointerEvents="none"
    zIndex={3}
  >
    {Array.from({ length: CONFETTI_COUNT }, (_, index) => {
      const angle = (index / CONFETTI_COUNT) * 2 * Math.PI
      const distance = 9 + ((index * 7) % 22)
      return (
        <Box
          key={index}
          position="absolute"
          w="0.5rem"
          h={index % 3 === 0 ? "0.5rem" : "0.875rem"}
          borderRadius={index % 3 === 0 ? "full" : "2px"}
          bg={CONFETTI_COLOURS[index % CONFETTI_COLOURS.length]}
          style={
            {
              "--x": `${Math.cos(angle) * distance * 1.4}rem`,
              "--y": `${Math.sin(angle) * distance + 6}rem`,
              "--r": `${(index % 7) * 140}deg`,
            } as React.CSSProperties
          }
          animation="buildConfetti 1700ms cubic-bezier(0.1, 0.7, 0.3, 1) forwards"
        />
      )
    })}
  </Box>
)

interface BuildingScreenProps {
  build: PageBuild
}

export const BuildingScreen = ({ build }: BuildingScreenProps) => {
  const { upload, cancelBuild, onClose, isOpeningEditor, handleOpenEditor } =
    useCreatePageWizard()
  if (upload.status !== "ready") return null
  const mayPageExist = build.stage === "saving" || build.stage === "ready"
  return (
    <Building
      build={build}
      document={upload.document}
      onCancel={mayPageExist ? undefined : cancelBuild}
      onClose={onClose}
      onOpenEditor={(pageId) => void handleOpenEditor(pageId)}
      isOpeningEditor={isOpeningEditor}
    />
  )
}

interface BuildingProps {
  build: PageBuild
  document: ParsedDocument
  onCancel?: () => void
  onClose: () => void
  onOpenEditor: (pageId: string) => void
  isOpeningEditor: boolean
}

const Building = ({
  build,
  document,
  onCancel,
  onClose,
  onOpenEditor,
  isOpeningEditor,
}: BuildingProps) => {
  const isStill = usePrefersReducedMotion()
  const isLongWait = useIsLongWait()
  const headingRef = useRef<HTMLParagraphElement>(null)
  const { stage } = build
  const message = getMessage(stage, isLongWait, document)
  const scrollMs =
    MIN_SCROLL_MS +
    Math.min(document.units.length, MAX_UNITS_SHOWN) * SCROLL_MS_PER_UNIT

  useEffect(function replaceFocusLostWithSubmitButton() {
    headingRef.current?.focus()
  }, [])

  const cancelInsteadOfClosingModal = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || stage === "ready") return
    event.stopPropagation()
    onCancel?.()
  }

  return (
    <Flex
      direction="column"
      h="100%"
      minH={0}
      sx={KEYFRAMES}
      onKeyDown={cancelInsteadOfClosingModal}
    >
      <ModalHeader
        color="base.content.strong"
        borderBottom="1px solid"
        borderColor="base.divider.medium"
        py="0.75rem"
      >
        <Flex align="center" justify="space-between" minH="2.75rem">
          <Text ref={headingRef} tabIndex={-1} _focus={{ outline: "none" }}>
            {stage === "ready" ? "Your page is ready" : "Building your page"}
          </Text>
          {onCancel && (
            <Button variant="clear" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {stage === "ready" && (
            <Button
              variant="clear"
              onClick={onClose}
              isDisabled={isOpeningEditor}
            >
              Close
            </Button>
          )}
        </Flex>
      </ModalHeader>
      <ModalBody position="relative" p={0} overflow="hidden" bg="white">
        <AppGrid
          height="100%"
          px={0}
          templateRows={{ base: "auto minmax(0, 1fr)", md: "minmax(0, 1fr)" }}
        >
          <Stack
            gridColumn={{ base: "1 / -1", md: "1 / 5" }}
            gap="1.5rem"
            px={{ base: "1.5rem", md: "3rem" }}
            py="2rem"
          >
            <Box role="status">
              <Text
                key={message}
                textStyle="h4"
                color="base.content.strong"
                animation={isStill ? undefined : "buildFadeUp 500ms ease-out"}
              >
                {message}
              </Text>
            </Box>
            <Progress
              aria-hidden
              isIndeterminate={stage !== "ready"}
              value={100}
              size="sm"
              borderRadius="full"
            />
            <Text textStyle="body-2">
              {stage === "ready"
                ? "Scroll through the preview, then edit the page when you're ready to make changes."
                : "You can edit everything once your page is ready."}
            </Text>
            {build.stage === "ready" && (
              <Button
                autoFocus
                alignSelf="flex-start"
                onClick={() => onOpenEditor(build.pageId)}
                isLoading={isOpeningEditor}
              >
                Edit page
              </Button>
            )}
          </Stack>
          <Box
            gridColumn={{ base: "1 / -1", md: "5 / 13" }}
            minH={0}
            overflow="hidden"
            px={{ base: "1.5rem", md: "2.5rem" }}
            pt="2rem"
            bg="base.canvas.alt"
          >
            {build.stage === "planning" ? (
              <Box
                aria-hidden
                position="relative"
                h="100%"
                maxW="44rem"
                mx="auto"
                overflow="hidden"
                borderTopRadius="0.5rem"
                shadow="lg"
                bg="white"
              >
                <Box
                  animation={
                    isStill
                      ? undefined
                      : `buildScrollPaper ${scrollMs}ms linear ${SCROLL_DELAY_MS}ms infinite alternate`
                  }
                >
                  <DocumentPaper document={document} />
                </Box>
                {!isStill && (
                  <Box
                    position="absolute"
                    left={0}
                    right={0}
                    h="20%"
                    bgGradient="linear(to-b, transparent, rgba(33, 100, 218, 0.18))"
                    borderBottom="2px solid"
                    borderColor="interaction.main.default"
                    boxShadow="0 4px 20px rgba(33, 100, 218, 0.45)"
                    animation="buildScan 3.2s ease-in-out infinite"
                  />
                )}
              </Box>
            ) : (
              <AssemblingPreview
                preview={build.preview}
                isReady={stage === "ready"}
              />
            )}
          </Box>
        </AppGrid>

        {stage === "ready" && !isStill && <Confetti />}
      </ModalBody>
    </Flex>
  )
}
