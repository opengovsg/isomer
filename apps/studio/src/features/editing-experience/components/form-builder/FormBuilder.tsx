import type {
  JsonFormsRendererRegistryEntry,
  Middleware,
} from "@jsonforms/core"
import type { ValidateFunction } from "ajv"
import type { MutableRefObject } from "react"
import { rankWith } from "@jsonforms/core"
import { JsonForms } from "@jsonforms/react"
import { type TSchema } from "@sinclair/typebox"
import { groupBy } from "lodash-es"
import { useCallback } from "react"
import { JSON_FORMS_RANKING } from "~/constants/formBuilder"
import { ajv } from "~/utils/ajv"

import { useBuilderErrors } from "./ErrorProvider"
import {
  JsonFormsAllOfControl,
  jsonFormsAllOfControlTester,
  JsonFormsAnyOfControl,
  jsonFormsAnyOfControlTester,
  JsonFormsArrayControl,
  jsonFormsArrayControlTester,
  JsonFormsBooleanControl,
  jsonFormsBooleanControlTester,
  JsonFormsChildrenPagesLayoutControl,
  jsonFormsChildrenPagesLayoutControlTester,
  JsonFormsHeroCarouselLayoutControl,
  jsonFormsHeroCarouselLayoutControlTester,
  JsonFormsHeroCarouselSlidesControl,
  jsonFormsHeroCarouselSlidesControlTester,
  JsonFormsHeroActionLayoutControl,
  jsonFormsHeroActionLayoutControlTester,
  JsonFormsHeroQuickLinksControl,
  jsonFormsHeroQuickLinksControlTester,
  JsonFormsChildrenPagesOrderingControl,
  jsonFormsChildrenPagesOrderingControlTester,
  JsonFormsCollectionDropdownControl,
  jsonFormsCollectionDropdownControlTester,
  JsonFormsCollectionVariantControl,
  jsonFormsCollectionVariantControlTester,
  JsonFormsCollectionSortOrderControl,
  jsonFormsCollectionSortOrderControlTester,
  JsonFormsColourPickerControl,
  jsonFormsColourPickerControlTester,
  JsonFormsConstControl,
  jsonFormsConstControlTester,
  JsonFormsDateControl,
  jsonFormsDateControlTester,
  JsonFormsDateFilterStatusLabelsControl,
  jsonFormsDateFilterStatusLabelsControlTester,
  JsonFormsDateFilterValuesControl,
  jsonFormsDateFilterValuesControlTester,
  JsonFormsDgsDatasetIdControl,
  jsonFormsDgsDatasetIdControlTester,
  JsonFormsEmbedControl,
  jsonFormsEmbedControlTester,
  JsonFormsEnumControl,
  jsonFormsEnumControlTester,
  jsonFormsGroupLayoutRenderer,
  jsonFormsGroupLayoutTester,
  JsonFormsHeroBlockImageControl,
  jsonFormsHeroBlockImageControlTester,
  JsonFormsHiddenControl,
  jsonFormsHiddenControlTester,
  JsonFormsIconPickerControl,
  jsonFormsIconPickerControlTester,
  JsonFormsImageControl,
  jsonFormsImageControlTester,
  JsonFormsImageRadioControl,
  jsonFormsImageRadioControlTester,
  JsonFormsIntegerControl,
  jsonFormsIntegerControlTester,
  JsonFormsLinkArrayControl,
  jsonFormsLinkArrayControlTester,
  JsonFormsLinkControl,
  jsonFormsLinkControlTester,
  JsonFormsMaxColumnsControl,
  jsonFormsMaxColumnsControlTester,
  JsonFormsMetaImageControl,
  jsonFormsMetaImageControlTester,
  JsonFormsNavbarControl,
  jsonFormsNavbarControlTester,
  JsonFormsObjectControl,
  jsonFormsObjectControlTester,
  JsonFormsOneOfControl,
  jsonFormsOneOfControlTester,
  JsonFormsBoxedGroupControl,
  jsonFormsBoxedGroupControlTester,
  JsonFormsPrefillLinkControl,
  jsonFormsPrefillLinkControlTester,
  JsonFormsProseControl,
  jsonFormsProseControlTester,
  JsonFormsRefControl,
  jsonFormsRefControlTester,
  JsonFormsSearchSGControl,
  jsonFormsSearchSGControlTester,
  JsonFormsSocialMediaControl,
  jsonFormsSocialMediaControlTester,
  JsonFormsTagCategoriesControl,
  jsonFormsTagCategoriesControlTester,
  JsonFormsTagCategoryOptionsControl,
  jsonFormsTagCategoryOptionsControlTester,
  JsonFormsTaggedControl,
  jsonFormsTaggedControlTester,
  JsonFormsTextAreaControl,
  jsonFormsTextAreaControlTester,
  JsonFormsTextControl,
  jsonFormsTextControlTester,
  JsonFormsUnionRootControl,
  jsonFormsUnionRootControlTester,
  JsonFormsUuidControl,
  jsonFormsUuidControlTester,
  jsonFormsAntiScamDisclaimerBannerLayoutRenderer,
  jsonFormsAntiScamDisclaimerBannerLayoutTester,
  jsonFormsInfoCardsLayoutRenderer,
  jsonFormsInfoCardsLayoutTester,
  jsonFormsTimelineEntryLayoutRenderer,
  jsonFormsTimelineEntryLayoutTester,
  jsonFormsVerticalLayoutRenderer,
  jsonFormsVerticalLayoutTester,
  JsonFormsWidgetIntegrationControl,
  jsonFormsWidgetIntegrationControlTester,
} from "./renderers"

export const renderers: JsonFormsRendererRegistryEntry[] = [
  {
    renderer: JsonFormsColourPickerControl,
    tester: jsonFormsColourPickerControlTester,
  },
  {
    renderer: JsonFormsWidgetIntegrationControl,
    tester: jsonFormsWidgetIntegrationControlTester,
  },
  {
    renderer: JsonFormsSearchSGControl,
    tester: jsonFormsSearchSGControlTester,
  },
  {
    tester: jsonFormsTagCategoriesControlTester,
    renderer: JsonFormsTagCategoriesControl,
  },
  {
    tester: jsonFormsTagCategoryOptionsControlTester,
    renderer: JsonFormsTagCategoryOptionsControl,
  },
  {
    tester: jsonFormsDateFilterStatusLabelsControlTester,
    renderer: JsonFormsDateFilterStatusLabelsControl,
  },
  { renderer: JsonFormsUuidControl, tester: jsonFormsUuidControlTester },
  { renderer: JsonFormsTaggedControl, tester: jsonFormsTaggedControlTester },
  {
    renderer: JsonFormsDateFilterValuesControl,
    tester: jsonFormsDateFilterValuesControlTester,
  },
  {
    renderer: JsonFormsChildrenPagesOrderingControl,
    tester: jsonFormsChildrenPagesOrderingControlTester,
  },
  {
    renderer: JsonFormsNavbarControl,
    tester: jsonFormsNavbarControlTester,
  },
  {
    renderer: JsonFormsLinkArrayControl,
    tester: jsonFormsLinkArrayControlTester,
  },
  {
    renderer: JsonFormsSocialMediaControl,
    tester: jsonFormsSocialMediaControlTester,
  },
  {
    tester: jsonFormsProseControlTester,
    renderer: JsonFormsProseControl,
  },
  { tester: jsonFormsDateControlTester, renderer: JsonFormsDateControl },
  { tester: jsonFormsObjectControlTester, renderer: JsonFormsObjectControl },
  {
    tester: jsonFormsHeroCarouselSlidesControlTester,
    renderer: JsonFormsHeroCarouselSlidesControl,
  },
  { tester: jsonFormsArrayControlTester, renderer: JsonFormsArrayControl },
  { tester: jsonFormsBooleanControlTester, renderer: JsonFormsBooleanControl },
  { tester: jsonFormsConstControlTester, renderer: JsonFormsConstControl },
  {
    tester: jsonFormsUnionRootControlTester,
    renderer: JsonFormsUnionRootControl,
  },
  { tester: jsonFormsEmbedControlTester, renderer: JsonFormsEmbedControl },
  {
    tester: jsonFormsDgsDatasetIdControlTester,
    renderer: JsonFormsDgsDatasetIdControl,
  },
  { tester: jsonFormsHiddenControlTester, renderer: JsonFormsHiddenControl },
  { tester: jsonFormsIntegerControlTester, renderer: JsonFormsIntegerControl },
  {
    tester: jsonFormsImageRadioControlTester,
    renderer: JsonFormsImageRadioControl,
  },
  {
    tester: jsonFormsIconPickerControlTester,
    renderer: JsonFormsIconPickerControl,
  },
  { tester: jsonFormsImageControlTester, renderer: JsonFormsImageControl },
  { tester: jsonFormsLinkControlTester, renderer: JsonFormsLinkControl },
  { tester: jsonFormsEnumControlTester, renderer: JsonFormsEnumControl },
  {
    tester: jsonFormsTextAreaControlTester,
    renderer: JsonFormsTextAreaControl,
  },
  { tester: jsonFormsTextControlTester, renderer: JsonFormsTextControl },
  { tester: jsonFormsRefControlTester, renderer: JsonFormsRefControl },
  { tester: jsonFormsAllOfControlTester, renderer: JsonFormsAllOfControl },
  { tester: jsonFormsAnyOfControlTester, renderer: JsonFormsAnyOfControl },
  { tester: jsonFormsOneOfControlTester, renderer: JsonFormsOneOfControl },
  {
    tester: jsonFormsGroupLayoutTester,
    renderer: jsonFormsGroupLayoutRenderer,
  },
  {
    tester: jsonFormsAntiScamDisclaimerBannerLayoutTester,
    renderer: jsonFormsAntiScamDisclaimerBannerLayoutRenderer,
  },
  {
    tester: jsonFormsInfoCardsLayoutTester,
    renderer: jsonFormsInfoCardsLayoutRenderer,
  },
  {
    tester: jsonFormsTimelineEntryLayoutTester,
    renderer: jsonFormsTimelineEntryLayoutRenderer,
  },
  {
    tester: jsonFormsVerticalLayoutTester,
    renderer: jsonFormsVerticalLayoutRenderer,
  },
  {
    tester: jsonFormsMetaImageControlTester,
    renderer: JsonFormsMetaImageControl,
  },
  {
    tester: jsonFormsChildrenPagesLayoutControlTester,
    renderer: JsonFormsChildrenPagesLayoutControl,
  },
  {
    tester: jsonFormsHeroCarouselLayoutControlTester,
    renderer: JsonFormsHeroCarouselLayoutControl,
  },
  {
    tester: jsonFormsHeroActionLayoutControlTester,
    renderer: JsonFormsHeroActionLayoutControl,
  },
  {
    tester: jsonFormsHeroBlockImageControlTester,
    renderer: JsonFormsHeroBlockImageControl,
  },
  {
    tester: jsonFormsHeroQuickLinksControlTester,
    renderer: JsonFormsHeroQuickLinksControl,
  },
  {
    tester: jsonFormsMaxColumnsControlTester,
    renderer: JsonFormsMaxColumnsControl,
  },
  {
    tester: jsonFormsCollectionVariantControlTester,
    renderer: JsonFormsCollectionVariantControl,
  },
  {
    tester: jsonFormsCollectionSortOrderControlTester,
    renderer: JsonFormsCollectionSortOrderControl,
  },
  {
    // NOTE: If we fall through all our previous testers,
    // we render null so that the users don't get visual noise
    tester: rankWith(JSON_FORMS_RANKING.Catchall, () => true),
    renderer: () => null,
  },
  {
    tester: jsonFormsCollectionDropdownControlTester,
    renderer: JsonFormsCollectionDropdownControl,
  },
  {
    tester: jsonFormsPrefillLinkControlTester,
    renderer: JsonFormsPrefillLinkControl,
  },
  {
    tester: jsonFormsBoxedGroupControlTester,
    renderer: JsonFormsBoxedGroupControl,
  },
]

interface FormBuilderProps<T> {
  schema: TSchema
  validateFn: ValidateFunction<T>
  data: unknown
  handleChange: (data: T) => void
  latestDataRef?: MutableRefObject<T | null>
}

export default function FormBuilder<T>({
  schema,
  validateFn,
  data,
  handleChange,
  latestDataRef,
}: FormBuilderProps<T>): JSX.Element {
  const { setErrors } = useBuilderErrors()

  const middleware = useCallback<Middleware>(
    (state, action, defaultReducer) => {
      const nextState = defaultReducer(state, action)
      if (latestDataRef) {
        const nextData: unknown = nextState.data
        const hasErrors = Boolean(nextState.errors?.length)
        latestDataRef.current =
          !hasErrors && validateFn(nextData) ? nextData : null
      }
      return nextState
    },
    [latestDataRef, validateFn],
  )

  return (
    <JsonForms
      schema={schema}
      data={data}
      renderers={renderers}
      middleware={latestDataRef ? middleware : undefined}
      onChange={({ data, errors }) => {
        if (validateFn(data)) {
          handleChange(data)
        }
        setErrors(groupBy(errors, "instancePath"))
      }}
      ajv={ajv}
    />
  )
}
