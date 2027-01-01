import { useDisclosure } from "@chakra-ui/react"
import { useCallback, useEffect, useState } from "react"
import { REQUIRE_UPDATE_EVENT } from "~/constants/version"

import { VersionBanner } from "./VersionBanner"
import { VersionModal } from "./VersionModal"

export const VersionWrapper = () => {
  const [requireUpdate, setRequireUpdate] = useState(false)
  const {
    isOpen: isVersionModalOpen,
    onOpen: onVersionModalOpen,
    onClose: onVersionModalClose,
  } = useDisclosure()

  const handleRequireUpdateEvent = useCallback(() => {
    setRequireUpdate(true)
  }, [])

  useEffect(() => {
    window.addEventListener(REQUIRE_UPDATE_EVENT, handleRequireUpdateEvent)

    return () => {
      window.removeEventListener(REQUIRE_UPDATE_EVENT, handleRequireUpdateEvent)
    }
  }, [handleRequireUpdateEvent])

  useEffect(() => {
    if (requireUpdate) {
      onVersionModalOpen()
    }
  }, [onVersionModalOpen, requireUpdate])

  return (
    <>
      {requireUpdate && <VersionBanner />}
      <VersionModal isOpen={isVersionModalOpen} onClose={onVersionModalClose} />
    </>
  )
}
