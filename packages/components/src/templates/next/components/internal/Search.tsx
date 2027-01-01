"use client"

import type { ClassNames } from "~/utils/rac"
import { useFocusRing } from "@react-aria/focus"
import { useEffect, useRef, useState } from "react"
import { BiSearch, BiX } from "react-icons/bi"
import { tv } from "~/lib/tv"
import { twMerge } from "~/lib/twMerge"

import { IconButton } from "./IconButton"

const inputStyles = tv({
  base: "prose-body-base min-w-0 flex-1 bg-white text-base-content outline-none placeholder:text-interaction-support-placeholder disabled:text-interaction-support-placeholder",
})

const fieldGroupStyles = tv({
  base: "group flex items-center gap-4 overflow-hidden rounded bg-white py-1 pl-4 shadow-[0_0_0_1.5px] forced-colors:bg-[Field]",
  variants: {
    isFocusWithin: {
      false: "shadow-brand-interaction forced-colors:border-[ButtonBorder]",
      true: "bg-interaction-main-subtle-hover shadow-[0_0_0_2px] shadow-utility-feedback-info",
    },
    isInvalid: {
      true: "border-red-600 forced-colors:border-[Mark]",
    },
    isDisabled: {
      true: "border-gray-200 forced-colors:border-[GrayText]",
    },
  },
})

interface SearchFieldProps {
  placeholder?: string
  value: string
  onChange: (value: string) => void
  isDisabled?: boolean
  isInvalid?: boolean
  "aria-label"?: string
  classNames?: ClassNames<
    | "container"
    | "fieldgroup"
    | "label"
    | "input"
    | "submit"
    | "reset"
    | "description"
    | "error"
  >
}

export function SearchField({
  classNames,
  placeholder,
  value,
  onChange,
  isDisabled = false,
  isInvalid = false,
  "aria-label": ariaLabel,
}: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isFocusWithin, setIsFocusWithin] = useState(false)
  const { focusProps } = useFocusRing()
  useEffect(() => {
    if (inputRef.current) inputRef.current.value = value
  }, [value])

  const isEmpty = !value || value.length === 0

  const handleClear = () => {
    onChange("")
    inputRef.current?.focus()
  }

  return (
    <div className={twMerge("flex flex-col gap-2", classNames?.container)}>
      <div
        className={twMerge(
          fieldGroupStyles({
            isFocusWithin,
            isInvalid,
            isDisabled,
          }),
          classNames?.fieldgroup,
        )}
        onFocus={() => setIsFocusWithin(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsFocusWithin(false)
          }
        }}
      >
        <BiSearch
          aria-hidden
          className={
            isDisabled
              ? "h-5 w-5 text-base-content-medium forced-colors:text-[GrayText]"
              : "h-5 w-5 text-base-content-medium forced-colors:text-[ButtonText]"
          }
        />
        <input
          {...focusProps}
          ref={inputRef}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={isDisabled}
          aria-invalid={isInvalid || undefined}
          aria-label={ariaLabel}
          className={twMerge(
            inputStyles(),
            "bg-transparent [&::-webkit-search-cancel-button]:hidden",
            classNames?.input,
          )}
          placeholder={placeholder}
        />
        <IconButton
          icon={BiX}
          onPress={handleClear}
          className={twMerge(isEmpty && "invisible", classNames?.reset)}
          aria-label="Clear search field"
        />
      </div>
    </div>
  )
}
