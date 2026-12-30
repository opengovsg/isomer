import type { Static } from "@sinclair/typebox"
import type { IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"
import { ASKGOV_ID_OR_URL_REGEX } from "~/utils/validation"

export const AskgovSchema = Type.Object(
  {
    "data-agency": Type.String({
      title: "AskGov ID",
      description:
        'This is what comes after ask.gov.sg. For example, for https://ask.gov.sg/help, "help" is the ID.',
      pattern: ASKGOV_ID_OR_URL_REGEX,
      errorMessage: {
        pattern: "must be an ID or a valid ask.gov.sg URL",
      },
    }),
    "data-topic": Type.Optional(
      Type.String({
        title: "Topic Identifier",
        description: "The topic identifier for Askgov integration.",
        format: "hidden",
        readOnly: true,
      }),
    ),
  },
  {
    title: "Askgov Widget",
    description: "Schema for the Askgov widget integration.",
    format: "widget-integration/askgov",
  },
)

export type AskgovProps = Static<typeof AskgovSchema>

export type AskgovWidgetProps = AskgovProps & {
  environment: IsomerSiteProps["environment"]
}

export type AskgovWidgetClientProps = AskgovProps & {
  scriptUrl: string
}
