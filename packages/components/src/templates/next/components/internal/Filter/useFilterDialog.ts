import { useEffect, useRef, useState } from "react"

const CLOSE_MS = 300

export const useFilterDialog = (isOpen: boolean) => {
  const ref = useRef<HTMLDialogElement>(null)
  const [isMounted, setMounted] = useState(isOpen)

  if (isOpen && !isMounted) {
    setMounted(true)
  }

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    if (isOpen) {
      if (!dialog.open) dialog.showModal()
      const root = dialog.ownerDocument.documentElement
      const prevOverflow = root.style.overflow
      root.style.overflow = "hidden"
      return () => {
        root.style.overflow = prevOverflow
      }
    }

    if (dialog.open) dialog.close()
    const timeout = window.setTimeout(() => setMounted(false), CLOSE_MS)
    return () => window.clearTimeout(timeout)
  }, [isOpen])

  return { ref, isMounted }
}
