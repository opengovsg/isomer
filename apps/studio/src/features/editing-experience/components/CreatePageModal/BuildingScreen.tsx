import type { KeyboardEvent } from "react"
import type {
  ParsedDocument,
  ProseNode,
} from "~/features/document-import/types"
import {
  Box,
  Flex,
  ModalBody,
  ModalHeader,
  Text,
  usePrefersReducedMotion,
} from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { useEffect, useRef, useState } from "react"
import { getText } from "~/features/document-import/types"

import type { PageBuild } from "./useDocumentPage"
import { AssemblingPreview } from "./AssemblingPreview"
import { useCreatePageWizard } from "./CreatePageWizardContext"
import { DocumentPaper } from "./DocumentPaper"
import { getSimulatedProgress } from "./simulatedProgress"
import { WireframePreview } from "./WireframePreview"

const MESSAGE_MS = 5_000
const LONG_WAIT_MS = 60_000
const PIECE_MS = 1_500

const KEYFRAMES = {
  "@keyframes buildScan": { from: { top: "-20%" }, to: { top: "100%" } },
  "@keyframes buildScrollPaper": {
    "0%, 8%": { transform: "translateY(0)" },
    "100%": { transform: "translateY(min(0px, calc(-100% + 60vh)))" },
  },
  "@keyframes buildFly": {
    "0%": {
      left: "22%",
      top: "var(--from)",
      opacity: 0,
      transform: "scale(0.7) rotate(-3deg)",
    },
    "18%": { opacity: 1, transform: "scale(1.05) rotate(-2deg)" },
    "50%": {
      top: "calc(var(--from) - 9%)",
      transform: "scale(1) rotate(2deg)",
    },
    "85%": { opacity: 1 },
    "100%": { left: "58%", top: "55%", opacity: 0, transform: "scale(0.8)" },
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

const useElapsed = (intervalMs: number) => {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const start = performance.now()
    const timer = setInterval(
      () => setElapsed(performance.now() - start),
      intervalMs,
    )
    return () => clearInterval(timer)
  }, [intervalMs])
  return elapsed
}

const getMessage = (
  stage: PageBuild["stage"],
  elapsed: number,
  { wordCount, images }: ParsedDocument,
) => {
  if (stage === "ready") return "Ta-da! Your page is ready"
  if (stage === "saving") return "Giving it one last look"
  if (stage === "assembling") {
    return images.size > 0
      ? "Putting the pictures back"
      : "Putting everything in place"
  }
  if (elapsed > LONG_WAIT_MS) {
    return "Still going. Long documents take a little longer"
  }
  const messages = [
    "Reading every word (yes, even the footnotes)",
    `That's ${wordCount.toLocaleString("en-SG")} words. Someone's been busy`,
    "Finding the right blocks",
    "Working out what goes where",
    "Keeping your words exactly as you wrote them",
    "Straightening the margins",
  ]
  return messages[Math.floor(elapsed / MESSAGE_MS) % messages.length]
}

const GAP_CLOSED_PER_TICK = 0.05

const ProgressBar = ({ stage }: { stage: PageBuild["stage"] }) => {
  const elapsed = useElapsed(150)
  const highest = useRef(0)
  const target =
    stage === "planning"
      ? getSimulatedProgress(elapsed)
      : stage === "ready"
        ? 100
        : highest.current + (98 - highest.current) * GAP_CLOSED_PER_TICK
  highest.current = Math.max(highest.current, target)

  return (
    <Box
      aria-hidden
      h="0.5rem"
      w="100%"
      maxW="28rem"
      borderRadius="full"
      bg="interaction.main-subtle.default"
      overflow="hidden"
    >
      <Box
        h="100%"
        borderRadius="full"
        bgGradient="linear(to-r, interaction.main.default, interaction.main-subtle.active)"
        transition="width 300ms ease-out"
        style={{ width: `${highest.current}%` }}
      />
    </Box>
  )
}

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
    {Array.from({ length: 60 }, (_, index) => {
      const angle = (index / 60) * 2 * Math.PI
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

export interface DocumentPiece {
  kind: "heading" | "paragraph" | "list" | "table" | "image"
  text: string
}

const PIECE_KINDS: Record<string, DocumentPiece["kind"]> = {
  heading: "heading",
  table: "table",
  unorderedList: "list",
  orderedList: "list",
}

const toPieces = ({ units }: ParsedDocument): DocumentPiece[] =>
  units.map((unit) => {
    if (unit.type === "image") return { kind: "image", text: "Picture" }
    const node = unit.node as ProseNode
    return {
      kind: PIECE_KINDS[node.type] ?? "paragraph",
      text: node.type === "table" ? "Table" : getText(node).trim(),
    }
  })

interface BuildingScreenProps {
  build: PageBuild
}

export const BuildingScreen = ({ build }: BuildingScreenProps) => {
  const { upload, cancelBuild } = useCreatePageWizard()
  if (upload.status !== "ready") return null
  const mayPageExist = build.stage === "saving" || build.stage === "ready"
  return (
    <Building
      build={build}
      document={upload.document}
      onCancel={mayPageExist ? undefined : cancelBuild}
    />
  )
}

interface BuildingProps {
  build: PageBuild
  document: ParsedDocument
  onCancel?: () => void
}

const Building = ({ build, document, onCancel }: BuildingProps) => {
  const isStill = usePrefersReducedMotion()
  const elapsed = useElapsed(PIECE_MS)
  const headingRef = useRef<HTMLParagraphElement>(null)
  const [pieces] = useState(() => toPieces(document))
  const { stage } = build
  const isPlanning = stage === "planning"
  const pieceCount = Math.floor(elapsed / PIECE_MS)
  const piece = pieces[pieceCount % pieces.length]
  const message = getMessage(stage, elapsed, document)

  useEffect(function replaceFocusLostWithSubmitButton() {
    headingRef.current?.focus()
  }, [])

  const cancelInsteadOfClosingModal = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return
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
            Building your page
          </Text>
          {onCancel && (
            <Button variant="clear" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </Flex>
      </ModalHeader>
      <ModalBody
        position="relative"
        display="flex"
        flexDir="column"
        p={0}
        overflow="hidden"
        bgGradient="linear(to-br, interaction.main-subtle.default, white 45%, green.100)"
      >
        <Flex direction="column" align="center" gap="1rem" pt="2rem" px="2rem">
          <Text
            key={message}
            as="p"
            aria-hidden
            textStyle="h4"
            textAlign="center"
            color="base.content.strong"
            animation={isStill ? undefined : "buildFadeUp 500ms ease-out"}
          >
            {message}
          </Text>
          <Box
            role="status"
            position="absolute"
            w="1px"
            h="1px"
            overflow="hidden"
          >
            {message}
          </Box>
          <ProgressBar stage={stage} />
        </Flex>

        <Flex flex={1} minH={0} gap="3rem" px="3rem" pt="2rem">
          <Box
            aria-hidden
            display={{ base: "none", lg: "block" }}
            position="relative"
            alignSelf="flex-start"
            h="100%"
            overflow="hidden"
            borderTopRadius="0.5rem"
            shadow="lg"
            bg="white"
            transition={
              isStill ? undefined : "all 900ms cubic-bezier(0.6, 0, 0.2, 1)"
            }
            w={isPlanning ? "36%" : "0%"}
            opacity={isPlanning ? 1 : 0}
            mr={isPlanning ? 0 : "-3rem"}
          >
            <Box
              minW="24rem"
              animation={
                isStill
                  ? undefined
                  : `buildScrollPaper ${20 + pieces.length}s linear infinite alternate`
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

          <Box flex={1} minW={0} h="100%">
            {build.stage === "planning" ? (
              <WireframePreview pieces={pieces} count={pieceCount} />
            ) : (
              <AssemblingPreview preview={build.preview} />
            )}
          </Box>
        </Flex>

        {isPlanning && !isStill && pieceCount > 0 && piece && (
          <Text
            key={pieceCount}
            aria-hidden
            display={{ base: "none", lg: "block" }}
            position="absolute"
            zIndex={2}
            maxW="16rem"
            px="0.875rem"
            py="0.5rem"
            borderRadius="0.5rem"
            bg="white"
            border="1px solid"
            borderColor="interaction.main-subtle.active"
            boxShadow="0 10px 30px rgba(33, 100, 218, 0.25)"
            textStyle={piece.kind === "heading" ? "subhead-1" : "caption-2"}
            color="base.content.strong"
            noOfLines={2}
            pointerEvents="none"
            style={
              {
                "--from": `${32 + ((pieceCount * 17) % 40)}%`,
              } as React.CSSProperties
            }
            animation={`buildFly ${PIECE_MS - 100}ms cubic-bezier(0.45, 0, 0.3, 1) both`}
          >
            {piece.text}
          </Text>
        )}
        {stage === "ready" && !isStill && <Confetti />}
      </ModalBody>
    </Flex>
  )
}
