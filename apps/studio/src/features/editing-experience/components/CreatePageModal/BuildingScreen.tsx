import type { KeyboardEvent } from "react"
import type { ParsedDocument } from "~/features/document-import/types"
import {
  Box,
  Flex,
  ModalBody,
  ModalHeader,
  Progress,
  Text,
  usePrefersReducedMotion,
} from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { useEffect, useRef, useState } from "react"

import type { PageBuild } from "./useDocumentPage"
import { AssemblingPreview } from "./AssemblingPreview"
import { useCreatePageWizard } from "./CreatePageWizardContext"
import { DocumentPaper } from "./DocumentPaper"

const LONG_WAIT_MS = 60_000

const KEYFRAMES = {
  "@keyframes buildScan": { from: { top: "-20%" }, to: { top: "100%" } },
  "@keyframes buildScrollPaper": {
    "0%, 8%": { transform: "translateY(0)" },
    "100%": { transform: "translateY(min(0px, calc(-100% + 60vh)))" },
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
  if (stage === "ready") return "Ta-da! Your page is ready"
  if (stage === "saving") return "Saving your page"
  if (stage === "assembling") {
    return images.size > 0
      ? "Uploading your images"
      : "Putting everything in place"
  }
  if (isLongWait) {
    return "Still going. Long documents take a little longer"
  }
  return `Choosing a layout for your ${wordCount.toLocaleString("en-SG")} words`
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
  const isLongWait = useIsLongWait()
  const headingRef = useRef<HTMLParagraphElement>(null)
  const { stage } = build
  const message = getMessage(stage, isLongWait, document)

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
          <Progress
            aria-hidden
            isIndeterminate={stage !== "ready"}
            value={100}
            size="sm"
            w="100%"
            maxW="28rem"
            borderRadius="full"
          />
        </Flex>

        <Box flex={1} minH={0} px="3rem" pt="2rem">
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
                    : `buildScrollPaper ${20 + document.units.length}s linear infinite alternate`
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
            <AssemblingPreview preview={build.preview} />
          )}
        </Box>

        {stage === "ready" && !isStill && <Confetti />}
      </ModalBody>
    </Flex>
  )
}
