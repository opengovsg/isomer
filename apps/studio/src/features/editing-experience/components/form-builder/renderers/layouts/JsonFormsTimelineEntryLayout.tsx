import type {
  ControlElement,
  LayoutProps,
  RankedTester,
  VerticalLayout,
} from "@jsonforms/core"
import type { TimelineEntryProps } from "@opengovsg/isomer-components"
import { Box } from "@chakra-ui/react"
import { composePaths, rankWith, update } from "@jsonforms/core"
import {
  JsonFormsDispatch,
  useJsonForms,
  withJsonFormsLayoutProps,
} from "@jsonforms/react"
import { TIMELINE_ENTRY_LAYOUT_FORMAT } from "@opengovsg/isomer-components"
import { useEffect, useMemo } from "react"
import { JSON_FORMS_RANKING } from "~/constants/formBuilder"

const IMAGE_ALT_SCOPE = "#/properties/imageAlt"
const IMAGE_CAPTION_SCOPE = "#/properties/imageCaption"

export const jsonFormsTimelineEntryLayoutTester: RankedTester = rankWith(
  JSON_FORMS_RANKING.TimelineEntryLayoutRenderer,
  (uischema, schema) =>
    uischema.type === "VerticalLayout" &&
    schema.format === TIMELINE_ENTRY_LAYOUT_FORMAT,
)

function JsonFormsTimelineEntryLayout({
  uischema,
  schema,
  path,
  data,
  enabled,
  renderers,
  cells,
}: LayoutProps) {
  const { dispatch } = useJsonForms()
  const { elements } = uischema as VerticalLayout
  const { imageSrc, imageAlt, imageCaption } = (data ??
    {}) as Partial<TimelineEntryProps>
  const hasImage = !!imageSrc
  const hasStaleAlt = !hasImage && !!imageAlt
  const hasStaleCaption = !hasImage && !!imageCaption

  // Alt text written for one image must not come back for the next one
  useEffect(() => {
    if (hasStaleAlt) {
      dispatch?.(update(composePaths(path, "imageAlt"), () => undefined))
    }
    if (hasStaleCaption) {
      dispatch?.(update(composePaths(path, "imageCaption"), () => undefined))
    }
  }, [hasStaleAlt, hasStaleCaption, path, dispatch])

  // The text control reads `required` from this list, not from if/then
  const entrySchema = useMemo(
    () =>
      hasImage
        ? { ...schema, required: [...(schema.required ?? []), "imageAlt"] }
        : schema,
    [schema, hasImage],
  )

  const visibleElements = elements.filter((element) => {
    const scope = (element as ControlElement).scope
    if (scope === IMAGE_ALT_SCOPE || scope === IMAGE_CAPTION_SCOPE) {
      return hasImage
    }
    return true
  })

  return (
    <Box w="100%" display="flex" flexDirection="column" gap="1.25rem" h="full">
      {visibleElements.map((element) => (
        <JsonFormsDispatch
          key={`${path}-${(element as ControlElement).scope}`}
          uischema={element}
          schema={entrySchema}
          path={path}
          enabled={enabled}
          renderers={renderers}
          cells={cells}
        />
      ))}
    </Box>
  )
}

export default withJsonFormsLayoutProps(JsonFormsTimelineEntryLayout)
