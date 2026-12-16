import type { PropsWithChildren } from "react"
import type {
  LinkTypeMapping,
  LinkTypes,
} from "~/features/editing-experience/components/LinkEditor/constants"
import { createContext, useContext, useRef, useState } from "react"

import { getLinkHrefType } from "./utils"

type LinkEditorContextReturn = ReturnType<typeof useLinkEditorContext>
const LinkEditorContext = createContext<LinkEditorContextReturn | undefined>(
  undefined,
)

interface UseLinkEditorContextProps {
  linkHref: string
  linkTypes: Partial<LinkTypeMapping>
  error?: string
  onChange: (value: string, options: { shouldValidate: boolean }) => void
}
const useLinkEditorContext = ({
  linkHref,
  linkTypes,
  error,
  onChange,
}: UseLinkEditorContextProps) => {
  const [curType, setCurType] = useState<LinkTypes>(() => {
    const hrefType = getLinkHrefType(linkHref)
    // Fall back to the first offered type, e.g. when Page is not offered
    return hrefType in linkTypes
      ? hrefType
      : ((Object.keys(linkTypes)[0] as LinkTypes | undefined) ?? hrefType)
  })
  const [curHref, setHref] = useState(linkHref)
  // Each type keeps its own href so the shown type always matches what's saved
  const hrefsByType = useRef<Partial<Record<LinkTypes, string>>>({
    [getLinkHrefType(linkHref)]: linkHref,
  })

  return {
    linkTypes,
    curHref,
    setHref: (value: string) => {
      onChange(value, { shouldValidate: true })
      setHref(value)
    },
    error,
    curType,
    setCurType: (type: LinkTypes) => {
      hrefsByType.current[curType] = curHref
      const restoredHref = hrefsByType.current[type] ?? ""
      // Empty types stay quiet; a restored draft shows why it can't be saved
      onChange(restoredHref, { shouldValidate: !!restoredHref })
      setHref(restoredHref)
      setCurType(type)
    },
  }
}

export const LinkEditorContextProvider = ({
  children,
  ...passthroughProps
}: PropsWithChildren<UseLinkEditorContextProps>) => {
  const values = useLinkEditorContext(passthroughProps)
  return (
    <LinkEditorContext.Provider value={values}>
      {children}
    </LinkEditorContext.Provider>
  )
}

export const useLinkEditor = () => {
  const context = useContext(LinkEditorContext)
  if (!context) {
    throw new Error(
      `useLinkEditor must be used within a LinkEditorContextProvider component`,
    )
  }
  return context
}
