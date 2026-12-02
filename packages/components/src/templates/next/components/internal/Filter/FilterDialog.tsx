import type {
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  SyntheticEvent,
} from "react"
import { useId } from "react"
import { BiX } from "react-icons/bi"

import { IconButton } from "../IconButton"
import { useFilterDialog } from "./useFilterDialog"

interface FilterDialogProps {
  isOpen: boolean
  onClose: () => void
  children: ReactNode
}

const keepDialogOpenWhenDateFieldEscapes = (
  event: KeyboardEvent<HTMLDialogElement>,
) => {
  const InputElement =
    event.currentTarget.ownerDocument.defaultView?.HTMLInputElement ??
    HTMLInputElement

  if (
    event.key === "Escape" &&
    event.target instanceof InputElement &&
    event.target.type === "date"
  ) {
    event.preventDefault()
  }
}

export const FilterDialog = ({
  isOpen,
  onClose,
  children,
}: FilterDialogProps): JSX.Element | null => {
  const titleId = useId()
  const dialog = useFilterDialog(isOpen)

  const closeOnBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  const syncNativeClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (isOpen && !event.currentTarget.open) onClose()
  }

  if (!dialog.isMounted) return null

  return (
    <dialog
      ref={dialog.ref}
      aria-labelledby={titleId}
      className="fixed inset-0 z-40 m-0 hidden h-full max-h-none w-full max-w-none translate-y-full overflow-hidden border-0 bg-transparent p-0 transition-[transform,overlay,display] duration-300 ease-in-out [transition-behavior:allow-discrete] open:flex open:translate-y-0 lg:!hidden [&::backdrop]:bg-black [&::backdrop]:bg-opacity-25 [&::backdrop]:opacity-0 [&::backdrop]:transition-[opacity,overlay,display] [&::backdrop]:duration-300 [&::backdrop]:ease-linear [&::backdrop]:[transition-behavior:allow-discrete] open:[&::backdrop]:opacity-100 [@starting-style]:open:translate-y-full [@starting-style]:open:[&::backdrop]:opacity-0"
      onClick={closeOnBackdropClick}
      onClose={syncNativeClose}
      onKeyDownCapture={keepDialogOpenWhenDateFieldEscapes}
    >
      <div className="flex h-full w-full flex-col overflow-y-auto overscroll-contain bg-white">
        <div className="mx-6 flex items-center justify-between border-b border-b-divider-medium pb-3 pt-12 md:mx-10">
          <h2
            id={titleId}
            className="prose-title-lg-medium text-base-content-medium"
          >
            Filters
          </h2>
          <IconButton
            icon={BiX}
            onPress={onClose}
            aria-label="Close filter menu"
          />
        </div>
        {children}
      </div>
    </dialog>
  )
}
