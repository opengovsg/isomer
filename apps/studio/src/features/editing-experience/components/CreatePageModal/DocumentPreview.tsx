import type { ParsedDocument } from "~/features/document-import/types"
import { Box, Stack } from "@chakra-ui/react"

import { DocumentPaper } from "./DocumentPaper"

export const DocumentPreview = ({ document }: { document: ParsedDocument }) => (
  <Stack
    flex={1}
    display={{ base: "none", md: "flex" }}
    overflow="hidden"
    px="2.5rem"
    pt="2rem"
    bg="base.canvas.alt"
    spacing={0}
  >
    <Box
      as="section"
      aria-label="Your document"
      tabIndex={0}
      flex={1}
      minH={0}
      overflow="auto"
      borderTopRadius="8px"
      shadow="md"
      bg="base.canvas.backdrop"
    >
      <Box maxW="44rem" mx="auto" my="1.5rem" shadow="md">
        <DocumentPaper document={document} />
      </Box>
    </Box>
  </Stack>
)
