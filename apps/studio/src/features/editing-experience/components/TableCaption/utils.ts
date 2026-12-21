export const LEGACY_REQUIRED_TABLE_CAPTION = "Table caption is required"

export const LEGACY_DEFAULT_TABLE_CAPTION = "Table caption"

// Captions are a single line. Collapse pasted or legacy line breaks, including
// the spaces around them, so the field and the stored value stay aligned.
export const normalizeTableCaption = (caption: string): string =>
  caption.replace(/\s*\n\s*/g, " ")

const normalizeCaptionsInUnknown = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeCaptionsInUnknown(item))
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>
    const next: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(record)) {
      next[key] = normalizeCaptionsInUnknown(child)
    }
    if (
      record.type === "table" &&
      next.attrs &&
      typeof next.attrs === "object"
    ) {
      const attrs = { ...(next.attrs as Record<string, unknown>) }
      if (typeof attrs.caption === "string") {
        attrs.caption = normalizeTableCaption(attrs.caption)
      }
      next.attrs = attrs
    }
    return next
  }
  return value
}

export const normalizeTableCaptionsInContent = <T>(value: T): T =>
  normalizeCaptionsInUnknown(value) as T

// Legacy defaults display as placeholders but don't block saving.
export const isEmptyTableCaption = (caption: string): boolean =>
  caption.trim() === ""

export const isPlaceholderTableCaption = (caption: string): boolean => {
  const trimmed = caption.trim()
  return (
    trimmed === "" ||
    trimmed === LEGACY_REQUIRED_TABLE_CAPTION ||
    trimmed === LEGACY_DEFAULT_TABLE_CAPTION
  )
}
