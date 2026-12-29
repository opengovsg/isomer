import addErrors from "ajv-errors"
import Ajv2019 from "ajv/dist/2019"

// Draft 2019-09, the page schema's draft: earlier drafts ignore `maxContains`.
export const ajv = new Ajv2019({
  useDefaults: true,
  allErrors: true,
  strict: false,
  logger: false,
  discriminator: true,
  // NOTE: NO_STYLIZED_UNICODE_REGEX (packages/components) blocks astral-plane
  // ranges (e.g. Mathematical Alphanumeric Symbols) via bare UTF-16 surrogate
  // pair literals, which only match without the regex `u` flag. Ajv defaults
  // `unicodeRegExp` to true and compiles `pattern` with `u`, which silently
  // no-ops those checks. Keep this false so `pattern` keeps UTF-16 semantics.
  unicodeRegExp: false,
})
addErrors(ajv)
