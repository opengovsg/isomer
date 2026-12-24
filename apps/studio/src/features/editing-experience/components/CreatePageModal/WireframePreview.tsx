import type { BoxProps } from "@chakra-ui/react"
import { Box, Flex, SimpleGrid, Stack, Text } from "@chakra-ui/react"
import { useAutoAnimate } from "@formkit/auto-animate/react"

import type { DocumentPiece } from "./BuildingScreen"
import { BrowserFrame } from "./BrowserFrame"
import { useCreatePageWizard } from "./CreatePageWizardContext"

const PIECES_SHOWN = 6

const Bar = (props: BoxProps) => (
  <Box h="0.5rem" borderRadius="full" bg="slate.100" {...props} />
)

const Tile = (props: BoxProps) => (
  <Box
    p="0.875rem"
    borderRadius="0.5rem"
    border="1px solid"
    borderColor="base.divider.medium"
    {...props}
  />
)

const WIREFRAMES: Record<DocumentPiece["kind"], JSX.Element> = {
  heading: <Bar h="0.875rem" w="45%" bg="slate.300" />,
  paragraph: (
    <Stack spacing="0.5rem">
      <Bar w="100%" />
      <Bar w="94%" />
      <Bar w="62%" />
    </Stack>
  ),
  list: (
    <SimpleGrid columns={3} spacing="0.75rem">
      {["interaction.main.default", "green.300", "yellow.200"].map((colour) => (
        <Tile key={colour}>
          <Box boxSize="1.25rem" mb="0.75rem" borderRadius="full" bg={colour} />
          <Bar w="80%" mb="0.5rem" />
          <Bar w="55%" />
        </Tile>
      ))}
    </SimpleGrid>
  ),
  table: (
    <Tile p={0} overflow="hidden">
      <Box h="1.5rem" bg="interaction.main-subtle.default" />
      {[1, 2, 3].map((row) => (
        <Flex
          key={row}
          gap="1rem"
          p="0.625rem"
          borderTop="1px solid"
          borderColor="base.divider.medium"
        >
          <Bar flex={1} />
          <Bar flex={2} />
          <Bar flex={1} />
        </Flex>
      ))}
    </Tile>
  ),
  image: (
    <Flex
      h="7rem"
      align="flex-end"
      justify="center"
      overflow="hidden"
      borderRadius="0.5rem"
      bg="interaction.main-subtle.default"
    >
      <Box
        boxSize="8rem"
        mb="-5rem"
        mr="-2rem"
        transform="rotate(45deg)"
        bg="interaction.main-subtle.hover"
      />
      <Box
        boxSize="6rem"
        mb="-4rem"
        transform="rotate(45deg)"
        bg="interaction.main-subtle.active"
      />
    </Flex>
  ),
}

interface WireframePreviewProps {
  pieces: DocumentPiece[]
  count: number
}

export const WireframePreview = ({ pieces, count }: WireframePreviewProps) => {
  const [listRef] = useAutoAnimate({ duration: 500 })
  const title = useCreatePageWizard().formMethods.getValues("title")
  const landed = Math.max(0, count - 1)
  const first = Math.max(0, landed - PIECES_SHOWN)

  return (
    <BrowserFrame>
      <Box px="2.5rem" py="1.75rem" bg="interaction.main-subtle.default">
        <Text textStyle="h5" color="base.content.strong" noOfLines={2}>
          {title}
        </Text>
        <Bar mt="0.75rem" w="55%" bg="interaction.main-subtle.hover" />
      </Box>
      <Stack ref={listRef} spacing="1.5rem" px="2.5rem" py="1.75rem">
        {Array.from({ length: landed - first }, (_, offset) => {
          const index = first + offset
          const kind = pieces[index % pieces.length]?.kind ?? "paragraph"
          return <Box key={index}>{WIREFRAMES[kind]}</Box>
        })}
      </Stack>
    </BrowserFrame>
  )
}
