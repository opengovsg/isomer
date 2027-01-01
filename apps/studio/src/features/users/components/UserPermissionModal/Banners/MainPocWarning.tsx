import type { PropsWithChildren } from "react"
import { Infobox } from "@opengovsg/design-system-react"

export const MainPocWarning = ({ children }: PropsWithChildren) => (
  <Infobox
    textStyle="body-2"
    size="sm"
    variant="warning"
    w="100%"
    border="none"
    borderRadius="md"
  >
    {children}
  </Infobox>
)
