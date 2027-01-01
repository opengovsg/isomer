import type { Control } from "react-hook-form"
import type { z } from "zod"
import { Button } from "@opengovsg/design-system-react"
import { useWatch } from "react-hook-form"

import type { linkEditorSchema } from "./LinkEditorModal"

interface SaveLinkButtonProps {
  control: Control<z.input<typeof linkEditorSchema>>
  // Passed in rather than imported, which would be a circular import
  schema: typeof linkEditorSchema
  onClick: () => void
  label: string
}

// Own component so watching every keystroke re-renders only the button
export const SaveLinkButton = ({
  control,
  schema,
  onClick,
  label,
}: SaveLinkButtonProps) => {
  const values = useWatch({ control })
  // Checks validity without writing to `errors`, so a type switch can
  // disable save without showing an error message
  const isValid = schema.safeParse(values).success

  return (
    <Button
      variant="solid"
      onClick={onClick}
      isDisabled={!isValid}
      type="submit"
    >
      {label}
    </Button>
  )
}
