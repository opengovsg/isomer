import Ajv2019 from "ajv/dist/2019"
import { schema } from "~/schemas"

// Studio's options (apps/studio/src/utils/ajv.ts): a stricter or looser
// validator would test another schema.
export const validate = new Ajv2019({
  useDefaults: true,
  allErrors: true,
  strict: false,
  logger: false,
  discriminator: true,
  unicodeRegExp: false,
}).compile(schema)
