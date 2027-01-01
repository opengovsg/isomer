"use client"

import type { ChangeEvent, KeyboardEvent, ReactNode } from "react"
import { useFocusRing } from "@react-aria/focus"
import { createContext, useContext, useState } from "react"
import { BiCheck, BiMinus } from "react-icons/bi"
import { tv } from "~/lib/tv"
import { twMerge } from "~/lib/twMerge"
import { focusRing } from "~/utils/tailwind"

interface CheckboxGroupProps {
  "aria-label"?: string
  children?: ReactNode
  className?: string
  value: string[]
  onChange?: (value: string[]) => void
}

const CheckboxGroupContext = createContext<Pick<
  CheckboxGroupProps,
  "value" | "onChange"
> | null>(null)

export function CheckboxGroup({
  "aria-label": ariaLabel,
  children,
  className,
  value,
  onChange,
}: CheckboxGroupProps) {
  return (
    <CheckboxGroupContext.Provider value={{ value, onChange }}>
      <div
        role="group"
        aria-label={ariaLabel}
        className={twMerge("flex flex-col gap-4", className)}
      >
        {children}
      </div>
    </CheckboxGroupContext.Provider>
  )
}

const checkboxStyles = tv({
  base: "prose-body-base flex touch-manipulation items-start gap-3 transition active:select-none",
  variants: {
    isDisabled: {
      false: "group text-base-content-strong",
      true: "text-interaction-support-placeholder forced-colors:text-[GrayText]",
    },
  },
})

const boxStyles = tv({
  extend: focusRing,
  base: "flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border-2 transition",
  variants: {
    isSelected: {
      false:
        "border-[--color] bg-white [--color:theme(colors.base.divider.medium)] group-active:[--color:theme(colors.base.divider.strong)]",
      true: "border-[--color] bg-[--color] [--color:theme(colors.brand.interaction.DEFAULT)] group-active:[--color:theme(colors.brand.interaction.pressed)] forced-colors:![--color:Highlight]",
    },
    isInvalid: {
      true: "[--color:theme(colors.red.700)] group-active:[--color:theme(colors.red.800)] forced-colors:![--color:Mark]",
    },
    isDisabled: {
      true: "[--color:theme(colors.gray.200)] forced-colors:![--color:GrayText]",
    },
  },
})

const iconStyles =
  "w-4 h-4 text-white group-disabled:text-gray-400 forced-colors:text-[HighlightText]"

interface CheckboxProps {
  children?: ReactNode
  className?: string
  value?: string
  isSelected?: boolean
  isDisabled?: boolean
  isInvalid?: boolean
  isIndeterminate?: boolean
  onChange?: (isSelected: boolean) => void
}

const toggleOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key !== "Enter") return
  event.preventDefault()
  if (!event.repeat) event.currentTarget.click()
}

export function Checkbox({
  children,
  className,
  value,
  isSelected: controlledIsSelected,
  isDisabled = false,
  isInvalid = false,
  isIndeterminate = false,
  onChange,
}: CheckboxProps) {
  const group = useContext(CheckboxGroupContext)
  const [uncontrolledIsSelected, setUncontrolledIsSelected] = useState(false)
  const { focusProps, isFocusVisible } = useFocusRing()

  const isSelected =
    group && value !== undefined
      ? group.value.includes(value)
      : (controlledIsSelected ?? uncontrolledIsSelected)

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const isChecked = event.target.checked
    if (group && value !== undefined) {
      group.onChange?.(
        isChecked
          ? [...group.value, value]
          : group.value.filter((selected) => selected !== value),
      )
    } else {
      setUncontrolledIsSelected(isChecked)
    }
    onChange?.(isChecked)
  }

  return (
    <label
      className={twMerge(checkboxStyles({ isDisabled }), className)}
      data-selected={isSelected || isIndeterminate ? "true" : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget.control) return
        event.preventDefault()
        event.currentTarget.control?.click()
      }}
    >
      <input
        {...focusProps}
        ref={(input) => {
          if (input) input.indeterminate = isIndeterminate
        }}
        type="checkbox"
        tabIndex={0}
        value={value}
        disabled={isDisabled}
        aria-invalid={isInvalid || undefined}
        onChange={handleChange}
        onKeyDown={toggleOnEnter}
        checked={isSelected || isIndeterminate}
        className="sr-only"
      />
      <div
        // Used to align icon with text
        className="flex items-center justify-center before:invisible before:w-0 before:content-['hidden']"
      >
        <div
          className={boxStyles({
            isSelected: isSelected || isIndeterminate,
            isInvalid,
            isDisabled,
            isFocusVisible,
          })}
        >
          {isIndeterminate ? (
            <BiMinus aria-hidden className={iconStyles} />
          ) : isSelected ? (
            <BiCheck aria-hidden className={iconStyles} />
          ) : null}
        </div>
      </div>
      {children}
    </label>
  )
}
