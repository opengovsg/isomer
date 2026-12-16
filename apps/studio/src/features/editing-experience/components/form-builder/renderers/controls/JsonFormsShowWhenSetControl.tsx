import type {
  JsonSchema7,
  OwnPropsOfControl,
  RankedTester,
} from "@jsonforms/core"
import {
  composePaths,
  rankWith,
  schemaMatches,
  toDataPath,
  update,
} from "@jsonforms/core"
import { useJsonForms } from "@jsonforms/react"
import { get, isNil } from "lodash-es"
import { useEffect, useMemo } from "react"
import { JSON_FORMS_RANKING } from "~/constants/formBuilder"
import { ajv } from "~/utils/ajv"

import JsonFormsTextAreaControl from "./JsonFormsTextAreaControl"
import JsonFormsTextControl from "./JsonFormsTextControl"

// A text field with `showWhenSet: "<sibling>"` in its schema is shown only
// while that sibling field has a value, e.g. alt text and caption for an
// optional image.
const getShowWhenSet = (schema: unknown): string | undefined => {
  const value = (schema as { showWhenSet?: unknown }).showWhenSet
  return typeof value === "string" ? value : undefined
}

export const jsonFormsShowWhenSetControlTester: RankedTester = rankWith(
  JSON_FORMS_RANKING.ShowWhenSetControl,
  schemaMatches(
    (schema) => schema.type === "string" && !!getShowWhenSet(schema),
  ),
)

const isSet = (value: unknown) => !isNil(value) && value !== ""

// The parent schema may make this field required only under a condition
// (if/then). The text controls read `required` from the parent's list, so add
// the field to it while the condition holds.
export const getSchemaWithConditionalRequired = (
  schema: JsonSchema7,
  parentData: unknown,
  property: string,
): JsonSchema7 => {
  const { if: ifSchema, then: thenSchema } = schema
  if (
    typeof ifSchema !== "object" ||
    typeof thenSchema !== "object" ||
    !thenSchema.required?.includes(property) ||
    schema.required?.includes(property) ||
    !ajv.validate(ifSchema, parentData)
  ) {
    return schema
  }
  return { ...schema, required: [...(schema.required ?? []), property] }
}

export default function JsonFormsShowWhenSetControl(props: OwnPropsOfControl) {
  const { uischema, schema, path } = props
  const ctx = useJsonForms()
  const rootData: unknown = ctx.core?.data
  const dispatch = ctx.dispatch

  const property = uischema ? toDataPath(uischema.scope) : ""
  const ownPath = composePaths(path ?? "", property)
  const parentData: unknown = path ? get(rootData, path) : rootData
  const ownSchema = (schema as JsonSchema7 | undefined)?.properties?.[property]
  const sibling = getShowWhenSet(ownSchema)
  const isShown = !!sibling && isSet(get(parentData, sibling))
  const hasOwnValue = isSet(get(rootData, ownPath))

  // A hidden field must not keep its old value: alt text written for one
  // image would otherwise come back for the next one.
  useEffect(() => {
    if (!isShown && hasOwnValue) {
      dispatch?.(update(ownPath, () => undefined))
    }
  }, [isShown, hasOwnValue, ownPath, dispatch])

  const effectiveSchema = useMemo(
    () =>
      schema
        ? getSchemaWithConditionalRequired(
            schema as JsonSchema7,
            parentData,
            property,
          )
        : schema,
    [schema, parentData, property],
  )

  if (!isShown) return null

  const Control =
    ownSchema?.format === "textarea"
      ? JsonFormsTextAreaControl
      : JsonFormsTextControl

  return <Control {...props} schema={effectiveSchema} />
}
