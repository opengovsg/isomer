import type {
  ParsedDocument,
  ProseNode,
} from "~/features/document-import/types"
import {
  Box,
  Flex,
  FormControl,
  Icon,
  Spinner,
  Text,
  Wrap,
} from "@chakra-ui/react"
import {
  Attachment,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  Infobox,
} from "@opengovsg/design-system-react"
import { countBy } from "lodash-es"
import { BiSolidCheckCircle } from "react-icons/bi"
import { DocumentError } from "~/features/document-import/errors"
import { FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING } from "~/lib/fileUpload"
import { MAX_DOCUMENT_BYTES, MAX_DOCUMENT_PDF_PAGES } from "~/schemas/ai"

import { useCreatePageWizard } from "./CreatePageWizardContext"

const ACCEPTED_TYPES = [".docx", ".pdf"].flatMap((extension) => [
  extension,
  FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING[extension] ?? extension,
])

const KEYFRAMES = {
  "@keyframes documentFindingPop": {
    from: { opacity: 0, transform: "scale(0.6) translateY(0.5rem)" },
    to: { opacity: 1, transform: "none" },
  },
}

const plural = (count: number, noun: string) =>
  `${count.toLocaleString("en-SG")} ${noun}${count === 1 ? "" : "s"}`

const getFindings = ({ wordCount, units, images }: ParsedDocument) => {
  const counts = countBy(units, (unit) =>
    unit.type === "content" ? (unit.node as ProseNode).type : "image",
  )
  const lists = (counts.unorderedList ?? 0) + (counts.orderedList ?? 0)
  return [
    { count: wordCount, noun: "word" },
    { count: counts.heading ?? 0, noun: "heading" },
    { count: lists, noun: "list" },
    { count: counts.table ?? 0, noun: "table" },
    { count: images.size, noun: "image" },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, noun }) => plural(count, noun))
}

export const DocumentUploadField = () => {
  const { upload, selectFile, rejectFile } = useCreatePageWizard()
  const error = upload.status === "empty" ? upload.error : undefined

  return (
    <FormControl isRequired isInvalid={!!error}>
      <FormLabel color="base.content.strong">
        Your document
        <FormHelperText color="base.content.default">
          Upload a Word document (.docx) or PDF, up to {MAX_DOCUMENT_PDF_PAGES}{" "}
          pages. We can only read text you can select, so text inside images or
          scanned pages won't be included.
        </FormHelperText>
      </FormLabel>
      <Infobox variant="warning" size="sm" my="0.75rem">
        <Text textStyle="body-2">
          Your document will be processed by an external AI service. Only upload
          content that's meant to be published. Don't upload classified or
          sensitive information.
        </Text>
      </Infobox>
      <Attachment
        name="document"
        multiple={false}
        value={upload.status === "empty" ? undefined : upload.file}
        accept={ACCEPTED_TYPES}
        maxSize={MAX_DOCUMENT_BYTES}
        onChange={(file) => void selectFile(file)}
        // Runs before `onChange(undefined)`, so report the reason after it
        onRejection={([rejection]) => {
          if (!rejection) return
          const isTooLarge = rejection.errors.every(
            ({ code }) => code === "file-too-large",
          )
          queueMicrotask(() =>
            rejectFile(new DocumentError(isTooLarge ? "tooLong" : "wrongType")),
          )
        }}
      />
      {error && <FormErrorMessage>{error}</FormErrorMessage>}
      <Box aria-live="polite">
        {upload.status === "reading" && (
          <Flex align="center" gap="0.5rem" mt="0.75rem">
            <Spinner size="sm" color="interaction.main.default" />
            <Text textStyle="body-2">Reading your document…</Text>
          </Flex>
        )}
        {upload.status === "ready" && (
          <Box
            mt="0.75rem"
            p="1rem"
            borderRadius="0.5rem"
            bg="interaction.success-subtle.default"
          >
            <Flex align="center" gap="0.5rem" mb="0.75rem">
              <Icon
                as={BiSolidCheckCircle}
                color="interaction.success.default"
                fontSize="1.25rem"
              />
              <Text textStyle="subhead-2" color="base.content.strong">
                We can read this. Here's what we found:
              </Text>
            </Flex>
            <Wrap spacing="0.5rem" sx={KEYFRAMES}>
              {getFindings(upload.document).map((finding, index) => (
                <Text
                  key={finding}
                  textStyle="caption-1"
                  color="interaction.success.active"
                  bg="white"
                  px="0.625rem"
                  py="0.25rem"
                  borderRadius="full"
                  animation={`documentFindingPop 400ms cubic-bezier(0.34, 1.56, 0.64, 1) ${index * 90}ms backwards`}
                  sx={{
                    "@media (prefers-reduced-motion: reduce)": {
                      animation: "none",
                    },
                  }}
                >
                  {finding}
                </Text>
              ))}
            </Wrap>
          </Box>
        )}
      </Box>
    </FormControl>
  )
}
