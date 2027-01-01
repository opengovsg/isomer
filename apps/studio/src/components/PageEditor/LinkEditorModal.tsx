import type { IconType } from "react-icons"
import type { LinkTypes } from "~/features/editing-experience/components/LinkEditor/constants"
import type { UploadLinkTarget } from "~/hooks/useUploadAssetMutation"
import {
  Box,
  FormControl,
  HStack,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spacer,
} from "@chakra-ui/react"
import {
  Button,
  FormErrorMessage,
  FormLabel,
  Input,
  ModalCloseButton,
} from "@opengovsg/design-system-react"
import { getResourceIdFromReferenceLink } from "@opengovsg/isomer-components"
import DOMPurify from "isomorphic-dompurify"
import { omit } from "lodash-es"
import { useRouter } from "next/router"
import { useEffect } from "react"
import { z } from "zod"
import { LinkHrefEditor } from "~/features/editing-experience/components/LinkEditor"
import { LINK_TYPES } from "~/features/editing-experience/components/LinkEditor/constants"
import {
  LinkEditorContextProvider,
  useLinkEditor,
} from "~/features/editing-experience/components/LinkEditor/LinkEditorContext"
import { getLinkHrefType } from "~/features/editing-experience/components/LinkEditor/utils"
import {
  pageOrLinkSchema,
  siteSchema,
} from "~/features/editing-experience/schema"
import { useLinkEditorFileMetaSuffix } from "~/hooks/useLinkEditorFileMetaSuffix"
import { useQueryParse } from "~/hooks/useQueryParse"
import { useUploadLinkTarget } from "~/hooks/useUploadLinkTarget"
import {
  FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING,
  MAX_FILE_SIZE_BYTES,
} from "~/lib/fileUpload"
import { useZodForm } from "~/lib/form"
import { getReferenceLink } from "~/utils/link"

import { AttachmentData } from "../AttachmentData"
import { ResourceSelector } from "../ResourceSelector"
import { FileAttachment } from "./FileAttachment"
import { SaveLinkButton } from "./SaveLinkButton"

export const linkEditorSchema = z.object({
  linkText: z.string().min(1, "Link text cannot be empty."),
  linkHref: z
    .string()
    // Strips stray leading/trailing whitespace (e.g. from a paste) before
    // any other check runs -- LinkHrefEditor's `curHref.startsWith(...)`
    // display logic otherwise breaks on a leading space.
    .trim()
    .min(1, "Link destination cannot be empty.")
    // A cleared External/Email field still lands here as a bare scheme
    // ("https://"/"mailto:"), not "", so `.min(1)` alone won't catch it.
    .refine(
      (href) => !["https://", "mailto:"].includes(href),
      "Link destination cannot be empty.",
    )
    // Delegates scheme/attribute validation to DOMPurify rather than
    // hand-rolling our own allowlist/denylist -- see PR #3171 review.
    .refine(
      (href) => DOMPurify.isValidAttribute("a", "href", href),
      "Link destination is not allowed.",
    )
    // Page/File hrefs aren't real URLs ([resource:...], /uuid/path) -- only
    // External/Email are expected to be well-formed URLs. Catches
    // malformed-but-scheme-safe input (e.g. a stray space in the host)
    // that DOMPurify doesn't check, since it only validates scheme safety,
    // not URL structure.
    .refine((href) => {
      const type = getLinkHrefType(href)
      if (type !== LINK_TYPES.External && type !== LINK_TYPES.Email) {
        return true
      }

      if (!z.url().safeParse(href).success) {
        return false
      }

      // Chromium percent-encodes a space in the host ("foo%20bar") where
      // Node's URL parser rejects it, so check the parsed host ourselves
      return !new URL(href).hostname.includes("%")
    }, "Link destination is not a valid URL."),
})

interface PageLinkElementProps {
  value: string
  onChange: (value: string) => void
}

const PageLinkElement = ({ value, onChange }: PageLinkElementProps) => {
  const { siteId } = useQueryParse(siteSchema)
  return (
    <ResourceSelector
      interactionType="link"
      siteId={Number(siteId)}
      onChange={(resourceId) =>
        onChange(
          getReferenceLink({
            siteId: String(siteId),
            resourceId: resourceId ?? "",
          }),
        )
      }
      selectedResourceId={getResourceIdFromReferenceLink(value)}
      fileExplorerHeight={12}
    />
  )
}

type LinkEditorModalContentProps = Pick<
  LinkEditorModalProps,
  "linkText" | "linkHref" | "showLinkText" | "linkTypes" | "onSave" | "onRemove"
>

const LinkEditorModalContent = ({
  linkText,
  linkHref,
  showLinkText = true,
  onSave,
  onRemove,
  linkTypes,
}: LinkEditorModalContentProps) => {
  const { strippedLinkText, onUploadedFile, buildFinalLinkTextForSave } =
    useLinkEditorFileMetaSuffix({
      initialLinkText: linkText,
      initialLinkHref: linkHref,
      showLinkText,
    })

  const {
    handleSubmit,
    setValue,
    clearErrors,
    trigger,
    register,
    control,
    formState: { errors },
  } = useZodForm({
    mode: "onChange",
    schema: linkEditorSchema,
    defaultValues: {
      linkText: strippedLinkText,
      linkHref,
    },
    reValidateMode: "onChange",
  })

  // A stored link that fails validation would otherwise disable save silently
  useEffect(() => {
    if (linkHref) {
      void trigger("linkHref")
    }
  }, [linkHref, trigger])

  const isEditingLink = !!linkText && !!linkHref

  const { query } = useRouter()
  const parsedSite = pageOrLinkSchema.safeParse(query)
  const site = parsedSite.success ? parsedSite.data : null
  const uploadTarget = useUploadLinkTarget()
  const availableLinkTypes = getAvailableLinkTypes(linkTypes, {
    hasSite: !!site,
    canUpload: !!uploadTarget,
  })

  const onSubmit = handleSubmit(({ linkText, linkHref }) =>
    onSave(buildFinalLinkTextForSave(linkText, linkHref), linkHref),
  )

  return (
    <ModalContent>
      <form onSubmit={onSubmit}>
        <ModalHeader mr="3.5rem">
          {isEditingLink ? "Edit link" : "Add link"}
        </ModalHeader>
        <ModalCloseButton size="lg" />

        <ModalBody>
          {showLinkText && (
            <FormControl mb="1.5rem" isRequired isInvalid={!!errors.linkText}>
              <FormLabel
                id="linkText"
                description="A descriptive text. Avoid generic text like “Here”, “Click here”, or “Learn more”"
              >
                Link text
              </FormLabel>

              <Input
                type="text"
                placeholder="Browse grants"
                {...register("linkText")}
              />

              {errors.linkText?.message && (
                <FormErrorMessage>{errors.linkText.message}</FormErrorMessage>
              )}
            </FormControl>
          )}

          <Box>
            <LinkEditorContextProvider
              linkTypes={availableLinkTypes}
              linkHref={linkHref ?? ""}
              onChange={(href, { shouldValidate }) => {
                setValue("linkHref", href, {
                  shouldDirty: true,
                  shouldValidate,
                })
                if (!shouldValidate) {
                  clearErrors("linkHref")
                }
              }}
              error={errors.linkHref?.message}
            >
              <ModalLinkEditor
                site={site}
                uploadTarget={uploadTarget}
                onUploadedFile={onUploadedFile}
              />
            </LinkEditorContextProvider>
          </Box>
        </ModalBody>

        <ModalFooter>
          <HStack w="100%">
            {isEditingLink && onRemove && (
              <Button
                variant="outline"
                colorScheme="critical"
                onClick={onRemove}
              >
                Remove link
              </Button>
            )}
            <Spacer />
            <SaveLinkButton
              control={control}
              schema={linkEditorSchema}
              onClick={onSubmit}
              label={isEditingLink ? "Save link" : "Add link"}
            />
          </HStack>
        </ModalFooter>
      </form>
    </ModalContent>
  )
}

export interface LinkEditorModalProps {
  linkText?: string
  linkHref?: string
  showLinkText?: boolean
  onSave: (linkText: string, linkHref: string) => void
  onRemove?: () => void
  isOpen: boolean
  onClose: () => void
  linkTypes: Record<
    string,
    {
      icon: IconType
      label: Capitalize<LinkTypes>
    }
  >
}
// Pages outside a site (e.g. the central banner) cannot pick pages or files,
// and uploads need a page or site-wide section to link the file to
export const getAvailableLinkTypes = <T extends Record<string, unknown>>(
  linkTypes: T,
  { hasSite, canUpload }: { hasSite: boolean; canUpload: boolean },
) => {
  if (!hasSite) {
    return omit(linkTypes, [LINK_TYPES.Page, LINK_TYPES.File])
  }

  return canUpload ? linkTypes : omit(linkTypes, [LINK_TYPES.File])
}

export const LinkEditorModal = ({
  isOpen,
  onClose,
  linkText,
  showLinkText,
  linkHref,
  onSave,
  onRemove,
  linkTypes,
}: LinkEditorModalProps) => (
  <Modal isOpen={isOpen} onClose={onClose}>
    <ModalOverlay />

    {isOpen && (
      <LinkEditorModalContent
        linkTypes={linkTypes}
        linkText={linkText}
        showLinkText={showLinkText}
        linkHref={linkHref}
        onSave={(linkText, linkHref) => {
          onSave(linkText, linkHref)
          onClose()
        }}
        onRemove={
          onRemove &&
          (() => {
            onRemove()
            onClose()
          })
        }
      />
    )}
  </Modal>
)

const ModalLinkEditor = ({
  site,
  uploadTarget,
  onUploadedFile,
}: {
  site: z.infer<typeof pageOrLinkSchema> | null
  uploadTarget: UploadLinkTarget | undefined
  onUploadedFile?: (file: File) => void
}) => {
  const { error, curHref, setHref } = useLinkEditor()

  if (!site) {
    return (
      <LinkHrefEditor
        label="Link destination"
        description="When this is clicked, open:"
        isRequired
        isInvalid={!!error}
        pageLinkElement={null}
        fileLinkElement={null}
      />
    )
  }

  const { siteId } = site

  return (
    <LinkHrefEditor
      label="Link destination"
      description="When this is clicked, open:"
      isRequired
      isInvalid={!!error}
      pageLinkElement={<PageLinkElement value={curHref} onChange={setHref} />}
      fileLinkElement={
        getLinkHrefType(curHref) === LINK_TYPES.File ? (
          <AttachmentData data={curHref} onClick={() => setHref("")} />
        ) : (
          uploadTarget && (
            <FileAttachment
              maxSizeInBytes={MAX_FILE_SIZE_BYTES}
              acceptedFileTypes={FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING}
              siteId={Number(siteId)}
              target={uploadTarget}
              setHref={(href) => setHref(href ?? "")}
              onUploadedFile={onUploadedFile}
              enableUploadWarnings={true}
            />
          )
        )
      }
    />
  )
}
