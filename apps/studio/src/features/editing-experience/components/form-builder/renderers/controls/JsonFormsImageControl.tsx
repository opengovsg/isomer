import type { ControlProps, JsonSchema, RankedTester } from "@jsonforms/core"
import type { ImageAdjustment } from "@opengovsg/isomer-components"
import {
  Box,
  FormControl,
  RadioGroup,
  Text,
  useDisclosure,
} from "@chakra-ui/react"
import { and, isStringControl, rankWith, schemaMatches } from "@jsonforms/core"
import { useJsonForms, withJsonFormsControlProps } from "@jsonforms/react"
import {
  FormErrorMessage,
  FormLabel,
  Infobox,
  Link,
  Radio,
  useToast,
} from "@opengovsg/design-system-react"
import {
  IMAGE_ACCEPTED_MIME_TYPE_MAPPING,
  IMAGE_FIT,
} from "@opengovsg/isomer-components"
import { get } from "lodash-es"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import { AttachmentData } from "~/components/AttachmentData"
import { FileAttachment } from "~/components/PageEditor/FileAttachment"
import { JSON_FORMS_RANKING } from "~/constants/formBuilder"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useOptionalEditorDrawerContext } from "~/contexts/useOptionalEditorDrawerContext"
import { fetchImageBlob } from "~/features/editing-experience/components/ImageAdjustmentModal/useSaveImageAdjustment"
import { pageOrLinkSchema } from "~/features/editing-experience/schema"
import { useAiAltTextGenerationEnabled } from "~/hooks/useAiAltTextGenerationEnabled"
import { useQueryParse } from "~/hooks/useQueryParse"
import { useUploadLinkTarget } from "~/hooks/useUploadLinkTarget"
import { MAX_IMG_FILE_SIZE_BYTES } from "~/lib/fileUpload"
import {
  canBakeImage,
  isAnimatedImageBlob,
  mimeFromKeyExtension,
} from "~/lib/imageBake"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { generateAssetUrl } from "~/utils/generateAssetUrl"
import { trpc } from "~/utils/trpc"

import { useAdjustmentConfigForField } from "../../hooks/useAdjustmentConfigForField"
import { useAssetUpload } from "../../hooks/useAssetUpload"
import { isManagedSiteAsset } from "./isManagedSiteAsset"
import { getCustomErrorMessage } from "./utils"

// Covers the WebP VP8X flags and a PNG's acTL chunk, which sits before IDAT.
const ANIMATION_SNIFF_BYTES = 64 * 1024

// Every FormBuilder page loads this control. Lazy-load the modal to keep its
// canvas bake, crop and preview code out of that shared bundle.
const ImageAdjustmentModal = dynamic(() =>
  import("~/features/editing-experience/components/ImageAdjustmentModal").then(
    (mod) => mod.ImageAdjustmentModal,
  ),
)

const SURROUNDING_TEXT_FIELD_DENYLIST = new Set(["src", "alt", "type"])

// This control is bound to a component's `src`. JSON Forms paths are
// dot-separated ("content.2.src"). `alt` is the sibling field on that same
// object ("content.2.alt").
const getImageFieldPaths = (
  srcPath: string,
): { parentPath: string; altPath: string | undefined } => {
  const segments = srcPath.split(".")
  const fieldName = segments.at(-1)
  const parentSegments = segments.slice(0, -1)
  const parentPath = parentSegments.join(".")

  if (fieldName !== "src") {
    return { parentPath, altPath: undefined }
  }

  return { parentPath, altPath: [...parentSegments, "alt"].join(".") }
}

export const jsonFormsImageControlTester: RankedTester = rankWith(
  JSON_FORMS_RANKING.ImageControl,
  and(
    isStringControl,
    schemaMatches((schema) => schema.format === "image"),
  ),
)
interface JsonFormsImageControlProps extends ControlProps {
  data: string
  schema: JsonSchema & {
    maxSizeInBytes?: number
    allowedMimeTypeMappings?: Record<string, string>
  }
}
function JsonFormsImageControl({
  label,
  handleChange,
  path,
  required,
  errors,
  description,
  data,
  schema,
}: JsonFormsImageControlProps) {
  const { siteId, pageId, linkId } = useQueryParse(pageOrLinkSchema)
  const resourceId = (pageId ?? linkId) ? String(pageId ?? linkId) : undefined
  const isAiAltTextGenerationEnabled = useAiAltTextGenerationEnabled()
  const ctx = useJsonForms()
  // FileAttachment calls setHref from the upload closure, which never sees a
  // later setState. A ref is updated before that callback runs.
  const uploadedMimeTypeRef = useRef<string | undefined>(undefined)

  const { parentPath, altPath } = getImageFieldPaths(path)
  const parentData = get(ctx.core?.data, parentPath) as
    | Record<string, unknown>
    | undefined

  const { mutate: generateAltText } = trpc.ai.generateAltText.useMutation({
    onSuccess: ({ altText }) => {
      if (!altText || !altPath) return
      // The generation call takes a few seconds — don't clobber alt text the
      // editor already typed in while it was in flight.
      const currentAlt = get(ctx.core?.data, altPath) as string | undefined
      if (currentAlt) return
      handleChange(altPath, altText)
    },
  })
  const {
    isOpen: isAdjustmentModalOpen,
    onOpen: onAdjustmentModalOpen,
    onClose: onAdjustmentModalClose,
  } = useDisclosure()
  // Undefined in the link editor, which has no EditorDrawerProvider.
  // AdjustmentPreview then falls back to "content".
  const pageLayout = useOptionalEditorDrawerContext()?.previewPageState.layout
  // External URLs and the placeholder have no bake key, so Save would fail.
  const isManagedAsset = isManagedSiteAsset(data, siteId)
  // "Replace image" clicks the file input of the hidden FileAttachment below.
  const replaceUploadRef = useRef<HTMLDivElement>(null)
  // The bake-presign mutation requires a resourceId; without a page/link in
  // the URL there's nothing to pass (the save call would send an empty
  // string and fail server-side), so hide Adjust rather than let an editor
  // open the modal, make changes, and hit a save error.
  const hasResourceContext = resourceId !== undefined
  const uploadTarget = useUploadLinkTarget()

  const {
    block,
    fieldHost,
    fieldHostIndex,
    fieldName,
    siblingPath,
    currentAdjustment,
    config,
  } = useAdjustmentConfigForField(path)

  const componentType = config?.componentType

  // Editors can upload AVIF and TIFF, but canvas can't re-encode them.
  const isBakeableFormat =
    !!data && canBakeImage(mimeFromKeyExtension(data) ?? "")

  // The animation check below narrows this further once it settles.
  const canAdjustBase =
    isManagedAsset && hasResourceContext && !!config && isBakeableFormat

  const showUnsupportedFormatCallout =
    isManagedAsset && !!config && !isBakeableFormat

  // Keep the uploaded File so the editor can bake from local bytes while the
  // malware scan still blocks the uploaded original. onUploadedFile gets the
  // File and setHref gets its key, so pendingFileRef carries one to the other.
  const pendingFileRef = useRef<File | null>(null)
  const uploadedOriginalRef = useRef<{ key: string; file: File } | null>(null)

  // Mirrors resolveOriginalKey. Inlined to keep imageBake out of this bundle.
  const editingOriginalKey =
    currentAdjustment?.originalKey || data?.replace(/^\//, "")
  // Check the ref first. On an empty field both keys are undefined, so a bare
  // `?.key === editingOriginalKey` matches and dereferences null.
  const uploadedOriginal = uploadedOriginalRef.current
  const originalFile =
    uploadedOriginal && uploadedOriginal.key === editingOriginalKey
      ? uploadedOriginal.file
      : undefined

  // Baking flattens animated WebP and APNG to one frame, so save rejects them.
  // Detect them here instead. Fails open, the save-time guard is the backstop.
  // Only WebP and PNG can animate, so other formats skip the fetch.
  const assetMime = data ? mimeFromKeyExtension(data) : undefined
  const couldBeAnimated =
    assetMime === "image/webp" || assetMime === "image/png"
  const [isAnimatedAsset, setIsAnimatedAsset] = useState(false)
  // Auto-open waits on this so it never opens an animated upload.
  const [animationResolved, setAnimationResolved] = useState(false)
  useEffect(() => {
    if (!canAdjustBase || !editingOriginalKey || !couldBeAnimated) {
      setIsAnimatedAsset(false)
      setAnimationResolved(true)
      return
    }
    let cancelled = false
    setAnimationResolved(false)
    const blobPromise = originalFile
      ? Promise.resolve(originalFile)
      : // Animation markers sit in the header. Fetch a prefix, or the full
        // file if the server refuses the ranged request.
        fetchImageBlob(
          `/${editingOriginalKey}`,
          undefined,
          ANIMATION_SNIFF_BYTES,
        ).catch(() => fetchImageBlob(`/${editingOriginalKey}`))
    blobPromise
      .then(isAnimatedImageBlob)
      .then((animated) => {
        if (!cancelled) {
          setIsAnimatedAsset(animated)
          setAnimationResolved(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAnimatedAsset(false)
          setAnimationResolved(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [canAdjustBase, editingOriginalKey, originalFile, couldBeAnimated])

  const canAdjust = canAdjustBase && !isAnimatedAsset

  const showAnimatedFormatCallout = canAdjustBase && isAnimatedAsset

  // Auto-open the editor after a fresh upload only. Page loads and history
  // restores never set this ref.
  const justUploadedRef = useRef(false)
  useEffect(() => {
    if (!justUploadedRef.current) return
    if (!animationResolved) return
    justUploadedRef.current = false
    if (canAdjust) {
      captureSiteEvent("image_adjustment_modal_opened", siteId, {
        resource_id: resourceId,
        component_type: componentType,
        source: "post_upload",
      })
      onAdjustmentModalOpen()
    } else if (componentType) {
      captureSiteEvent("image_adjustment_unavailable", siteId, {
        resource_id: resourceId,
        component_type: componentType,
        reason: showAnimatedFormatCallout
          ? "animated"
          : showUnsupportedFormatCallout
            ? "unsupported_format"
            : "other",
        // The extension lookup only knows bakeable formats.
        file_type: uploadedOriginalRef.current?.file.type || assetMime,
      })
    }
  }, [
    animationResolved,
    canAdjust,
    onAdjustmentModalOpen,
    siteId,
    resourceId,
    componentType,
    showAnimatedFormatCallout,
    showUnsupportedFormatCallout,
    assetMime,
  ])

  // InfoCards' cards and the collection thumbnail own a sibling `imageFit`
  // field. The modal's fit control writes back to it.
  const hasImageFitField = config?.ownsImageFitField ?? false
  const initialImageFit = hasImageFitField
    ? fieldHost?.imageFit === "contain"
      ? "contain"
      : "cover"
    : undefined

  const imageFitPath = [path.split(".").slice(0, -1).join("."), "imageFit"]
    .filter(Boolean)
    .join(".")

  // Shared by the empty-field uploader and the hidden "Replace image" one.
  const { handleAssetUpload, isLoading } = useAssetUpload({})
  const toast = useToast()
  const uploadFileAttachmentProps = {
    maxSizeInBytes: schema.maxSizeInBytes ?? MAX_IMG_FILE_SIZE_BYTES,
    acceptedFileTypes:
      schema.allowedMimeTypeMappings ?? IMAGE_ACCEPTED_MIME_TYPE_MAPPING,
    siteId,
    onUploadedFile: (file: File) => {
      pendingFileRef.current = file
      uploadedMimeTypeRef.current = file.type
    },
    onUploadSuccess: () => {
      captureSiteEvent("image_upload_completed", siteId, {
        resource_id: resourceId,
        component_type: componentType,
        file_type: pendingFileRef.current?.type,
      })
    },
    setHref: (src?: string) => {
      if (!src) {
        handleChange(path, undefined)
        return
      }
      // Take the File now. A later upload may overwrite the ref mid-wait.
      const file = pendingFileRef.current
      pendingFileRef.current = null
      // Save the path only once the CDN serves it, so the preview can load it.
      void handleAssetUpload(src)
        .then(() => {
          handleChange(path, src)
          // The old crop, focal point and originalKey don't fit a new asset.
          if (currentAdjustment) handleChange(siblingPath, undefined)
          justUploadedRef.current = true
          // Stops auto-open acting on the previous asset's animation result.
          setAnimationResolved(false)
          if (file) {
            uploadedOriginalRef.current = {
              key: src.replace(/^\//, ""),
              file,
            }
          }
          const uploadedMimeType = uploadedMimeTypeRef.current
          if (!isAiAltTextGenerationEnabled || !pageId || !altPath) {
            return
          }
          if (!uploadedMimeType) {
            return
          }

          const surroundingText = parentData
            ? Object.entries(parentData)
                .filter(
                  ([key, value]) =>
                    !SURROUNDING_TEXT_FIELD_DENYLIST.has(key) &&
                    typeof value === "string" &&
                    value.trim().length > 0,
                )
                .map(([, value]) => value as string)
                .join(" ")
            : undefined

          generateAltText({
            siteId,
            pageId,
            src,
            mimeType: uploadedMimeType,
            componentType:
              typeof parentData?.type === "string"
                ? parentData.type
                : (schema.title ?? "image"),
            surroundingText: surroundingText || undefined,
          })
        })
        .catch(() => {
          toast({
            title: "Failed to upload file",
            description: "Please try again.",
            status: "error",
            ...BRIEF_TOAST_SETTINGS,
          })
        })
    },
    isLoading,
  }

  const handleAdjustmentSave = ({
    src,
    imageAdjustment,
    imageFit,
  }: {
    src: string
    imageAdjustment: ImageAdjustment | undefined
    imageFit?: "cover" | "contain"
  }) => {
    handleChange(path, src)
    handleChange(siblingPath, imageAdjustment)
    if (imageFit !== undefined) {
      handleChange(imageFitPath, imageFit)
    }
  }

  return (
    <Box as={FormControl} isRequired={required} isInvalid={!!errors}>
      <FormLabel description={description}>{label}</FormLabel>
      {config?.preUploadCopy && (
        <Infobox
          variant="info"
          size="sm"
          mb="0.75rem"
          border="1px solid"
          borderColor="utility.feedback.info"
          borderRadius="0.25rem"
        >
          <Text textStyle="body-2">
            {config.preUploadCopy}{" "}
            {config.preUploadLinks && (
              <>
                Read the{" "}
                <Link href={config.preUploadLinks.guideUrl} isExternal>
                  {config.preUploadLinks.guideLabel} guide
                </Link>{" "}
                to plan your image.
              </>
            )}
          </Text>
        </Infobox>
      )}
      {/* While a replacement waits for the CDN, show the uploader's skeleton. */}
      {data && !isLoading ? (
        <Box>
          <AttachmentData
            data={data.split("/").pop() ?? "Unknown"}
            // Not ?original, which 403s until the malware scan tags the object.
            imageSrc={generateAssetUrl(data)}
            onEdit={
              canAdjust
                ? () => {
                    captureSiteEvent("image_adjustment_modal_opened", siteId, {
                      resource_id: resourceId,
                      component_type: componentType,
                      source: "manual_edit",
                    })
                    onAdjustmentModalOpen()
                  }
                : uploadTarget
                  ? // Not adjustable, so open the hidden uploader below.
                    () =>
                      replaceUploadRef.current
                        ?.querySelector<HTMLInputElement>('input[type="file"]')
                        ?.click()
                  : undefined
            }
            editLabel={canAdjust ? undefined : "Replace image"}
            onClick={() => {
              // Clear the sibling adjustment too — otherwise a stale
              // imageAdjustment (with an originalKey pointing at the removed
              // image) survives and gets misapplied to whatever is uploaded
              // next at this field.
              handleChange(path, undefined)
              if (currentAdjustment) handleChange(siblingPath, undefined)
              uploadedOriginalRef.current = null
            }}
          />
          {canAdjust && (
            <ImageAdjustmentModal
              key={data}
              isOpen={isAdjustmentModalOpen}
              onClose={onAdjustmentModalClose}
              config={config}
              src={data}
              value={currentAdjustment}
              block={block}
              imageFieldName={fieldName}
              fieldHost={fieldHost}
              fieldHostIndex={fieldHostIndex}
              originalFile={originalFile}
              pageLayout={pageLayout}
              siteId={siteId}
              resourceId={resourceId}
              initialImageFit={initialImageFit}
              onSave={handleAdjustmentSave}
            />
          )}
          {showAnimatedFormatCallout && (
            <Infobox variant="warning" size="sm" mt="0.75rem">
              <Text textStyle="body-2">
                Animated images can't be adjusted. Editing would flatten it to a
                single frame.
              </Text>
            </Infobox>
          )}
          {showUnsupportedFormatCallout && (
            <Infobox variant="warning" size="sm" mt="0.75rem">
              <Text textStyle="body-2">
                Only JPG, PNG and WebP can be edited
              </Text>
            </Infobox>
          )}
          {/* The modal owns the fit toggle. Offer it inline when the modal
              can't open. */}
          {hasImageFitField && !canAdjust && (
            <FormControl mt="1rem">
              <FormLabel description='Select "Resize image to fit" only if the image has a white background.'>
                Image display
              </FormLabel>
              <RadioGroup
                aria-label="Image display"
                value={initialImageFit}
                onChange={(value) => handleChange(imageFitPath, value)}
              >
                <Radio my="1px" value={IMAGE_FIT.Cover} allowDeselect={false}>
                  Default (recommended)
                </Radio>
                <Radio my="1px" value={IMAGE_FIT.Content} allowDeselect={false}>
                  Resize image to fit
                </Radio>
              </RadioGroup>
            </FormControl>
          )}
          {!canAdjust && uploadTarget && (
            // Hidden. "Replace image" above clicks its file input.
            <Box display="none">
              <FileAttachment
                ref={replaceUploadRef}
                {...uploadFileAttachmentProps}
                target={uploadTarget}
              />
            </Box>
          )}
        </Box>
      ) : (
        uploadTarget && (
          <Box>
            <FileAttachment
              {...uploadFileAttachmentProps}
              target={uploadTarget}
            />
          </Box>
        )
      )}
      {!!errors && (
        <FormErrorMessage>
          {label} {getCustomErrorMessage(errors)}
        </FormErrorMessage>
      )}
    </Box>
  )
}

export default withJsonFormsControlProps(JsonFormsImageControl)
