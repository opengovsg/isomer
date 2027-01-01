import type { TSchema } from "@sinclair/typebox"
import { IsomerPageSchema } from "~/types"

import { componentSchemaDefinitions } from "./components"

export const schema: TSchema = {
  $schema: "https://json-schema.org/draft/2019-09/schema",
  title: "Isomer Next Page Schema",
  ...IsomerPageSchema,
  ...componentSchemaDefinitions,
}
