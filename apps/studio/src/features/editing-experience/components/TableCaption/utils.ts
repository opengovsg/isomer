export const LEGACY_REQUIRED_TABLE_CAPTION = "Table caption is required"

export const LEGACY_DEFAULT_TABLE_CAPTION = "Table caption"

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
