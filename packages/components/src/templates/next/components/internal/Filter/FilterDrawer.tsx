"use client"

import { useButton } from "@react-aria/button"
import { useFocusRing } from "@react-aria/focus"
import { mergeProps } from "@react-aria/utils"
import { useEffect, useId, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { BiChevronDown, BiX } from "react-icons/bi"
import { useScrollLock } from "usehooks-ts"
import { tv } from "~/lib/tv"
import { twMerge } from "~/lib/twMerge"
import {
  DEFAULT_DATE_FILTER_SIDEBAR_VISIBILITY,
  TAG_CATEGORY_TYPE,
} from "~/types/constants"
import { focusRing } from "~/utils/tailwind"

import type { AppliedFilter, FilterProps } from "../../../types/Filter"
import { Button } from "../Button"
import { Checkbox, CheckboxGroup } from "../Checkbox"
import { IconButton } from "../IconButton"
import { DateFilterControls } from "./DateFilterControls"
import { getFilterPanelIdSuffix } from "./filterPanelIdSuffix"
import { filterChevronStyles } from "./filterStyles"

const expandFilterButtonStyle = tv({
  extend: focusRing,
  base: "prose-headline-base-semibold flex w-full flex-row items-center justify-between gap-4 text-left text-base-content",
})

interface ExpandFilterButtonProps {
  label: string
  isExpanded: boolean
  onPress: () => void
  panelId: string
}

const ExpandFilterButton = ({
  label,
  isExpanded,
  onPress,
  panelId,
}: ExpandFilterButtonProps) => {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { buttonProps } = useButton({ onPress }, buttonRef)
  const { focusProps, isFocusVisible } = useFocusRing()
  const mergedProps = mergeProps(buttonProps, focusProps)

  return (
    <button
      {...mergedProps}
      ref={buttonRef}
      aria-expanded={isExpanded}
      aria-controls={panelId}
      className={twMerge(
        expandFilterButtonStyle({
          isFocusVisible,
        }),
      )}
    >
      <span>{label}</span>
      <BiChevronDown
        aria-hidden
        className={twMerge(filterChevronStyles({ isOpen: isExpanded }), "mr-3")}
      />
    </button>
  )
}

interface FilterDrawerProps extends FilterProps {
  isOpen: boolean
  onOpen: (isOpen: boolean) => void
}

type DateRangesById = Record<string, AppliedFilter["dateRange"]>

const holdingDateRangesFromApplied = (
  appliedFilters: AppliedFilter[],
): DateRangesById =>
  Object.fromEntries(
    appliedFilters.flatMap(({ id, dateRange }) =>
      dateRange ? [[id, dateRange]] : [],
    ),
  )

const transform = {
  toCheckboxes: (appliedFilters: AppliedFilter[]) => {
    return appliedFilters.reduce(
      (acc, { id, items }) => ({ ...acc, [id]: items.map(({ id }) => id) }),
      {} as Record<string, string[]>,
    )
  },
  toAppliedFilters: (
    holdingFiltersById: Record<string, string[]>,
    holdingDateRangesById: DateRangesById,
  ) => {
    const ids = [
      ...new Set([
        ...Object.keys(holdingFiltersById),
        ...Object.keys(holdingDateRangesById),
      ]),
    ]
    return ids
      .map((id) => ({
        id,
        items: (holdingFiltersById[id] ?? []).map((itemId) => ({ id: itemId })),
        dateRange: holdingDateRangesById[id],
      }))
      .filter(({ items, dateRange }) => items.length > 0 || dateRange)
  },
}

const FilterDrawerContent = ({
  onOpen,
  filters,
  appliedFilters: initialAppliedFilters,
  handleClearFilter,
  setAppliedFilters,
}: FilterDrawerProps) => {
  const [showFilter, setShowFilter] = useState<Record<string, boolean>>(
    filters.reduce((acc, { id }) => ({ ...acc, [id]: true }), {}),
  )

  const [holdingFiltersById, setHoldingFiltersById] = useState(
    transform.toCheckboxes(initialAppliedFilters),
  )
  const [holdingDateRangesById, setHoldingDateRangesById] = useState(
    holdingDateRangesFromApplied(initialAppliedFilters),
  )

  // Synchronize the applied filters with the holding filters
  useEffect(() => {
    setHoldingFiltersById(transform.toCheckboxes(initialAppliedFilters))
    setHoldingDateRangesById(
      holdingDateRangesFromApplied(initialAppliedFilters),
    )
  }, [initialAppliedFilters])

  const updateFilterToggle = (filterId: string) => {
    setShowFilter((prevFilters) => ({
      ...prevFilters,
      [filterId]: !prevFilters[filterId],
    }))
  }

  const handleApplyFilters = () => {
    setAppliedFilters(
      transform.toAppliedFilters(holdingFiltersById, holdingDateRangesById),
    )
    onOpen(false)
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleApplyFilters()
  }

  return (
    <form className="flex flex-1 flex-col" onSubmit={handleSubmit}>
      <div className="flex-1 px-6 md:px-10">
        {filters.map(
          ({
            id,
            label,
            items,
            type,
            showStatusLabelsFilter,
            showDateRangeFilter,
          }) => {
            const panelId = `drawer-filter-panel-${getFilterPanelIdSuffix(id)}`
            const isExpanded = showFilter[id] ?? false

            return (
              <div
                className="border-b border-b-divider-medium py-4 last:border-0"
                key={id}
              >
                <ExpandFilterButton
                  label={label}
                  isExpanded={isExpanded}
                  onPress={() => updateFilterToggle(id)}
                  panelId={panelId}
                />

                <div
                  id={panelId}
                  className={isExpanded ? "flex flex-col" : "hidden"}
                >
                  {type === TAG_CATEGORY_TYPE.Date ? (
                    <DateFilterControls
                      items={items}
                      checkboxValue={holdingFiltersById[id] ?? []}
                      statusGroupLabel={`${label} status`}
                      onCheckboxValuesChange={(values) => {
                        setHoldingFiltersById((prev) => ({
                          ...prev,
                          [id]: values,
                        }))
                      }}
                      dateRange={holdingDateRangesById[id]}
                      onDateRangeChange={(dateRange) =>
                        setHoldingDateRangesById((prev) => ({
                          ...prev,
                          [id]: dateRange,
                        }))
                      }
                      showStatusLabelsFilter={
                        showStatusLabelsFilter ??
                        DEFAULT_DATE_FILTER_SIDEBAR_VISIBILITY.showStatusLabelsFilter
                      }
                      showDateRangeFilter={
                        showDateRangeFilter ??
                        DEFAULT_DATE_FILTER_SIDEBAR_VISIBILITY.showDateRangeFilter
                      }
                    />
                  ) : (
                    <CheckboxGroup
                      aria-label={label}
                      className="mt-4 gap-0"
                      value={holdingFiltersById[id] ?? []}
                      onChange={(values) => {
                        setHoldingFiltersById((prev) => ({
                          ...prev,
                          [id]: values,
                        }))
                      }}
                    >
                      {items.map(({ id: itemId, label: itemLabel, count }) => (
                        <Checkbox
                          value={itemId}
                          key={itemId}
                          className="w-fit cursor-pointer p-2"
                        >
                          {itemLabel} ({count.toLocaleString()})
                        </Checkbox>
                      ))}
                    </CheckboxGroup>
                  )}
                </div>
              </div>
            )
          },
        )}
      </div>
      <div className="sticky bottom-0 left-0 right-0 flex flex-col gap-3 border-t border-t-divider-medium bg-white px-6 pb-12 pt-8 md:px-10">
        <Button
          className="w-full justify-center"
          variant="solid"
          size="lg"
          type="submit"
        >
          Apply filters
        </Button>
        <Button
          type="button"
          size="lg"
          className="w-full justify-center"
          variant="outline"
          onPress={handleClearFilter}
        >
          Clear all filters
        </Button>
      </div>
    </form>
  )
}

const CLOSE_TRANSITION_MS = 300

const drawerStyles = tv({
  base: "h-full max-h-none w-full max-w-none translate-y-full outline-none transition-transform duration-300 backdrop:bg-black/25 backdrop:opacity-0 backdrop:transition-opacity backdrop:duration-300 backdrop:ease-linear lg:hidden",
  variants: {
    isVisible: {
      true: "translate-y-0 backdrop:opacity-100",
    },
  },
})

export const FilterDrawer = (props: FilterDrawerProps): JSX.Element | null => {
  const { isOpen, onOpen } = props
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const [hasEntered, setHasEntered] = useState(false)
  useScrollLock({ autoLock: isOpen })

  useEffect(() => {
    if (!isOpen) {
      const timeout = setTimeout(() => {
        flushSync(() => setHasEntered(false))
        triggerRef.current?.focus({ preventScroll: true })
      }, CLOSE_TRANSITION_MS)
      return () => clearTimeout(timeout)
    }

    const dialog = dialogRef.current
    if (!dialog) return

    if (!dialog.open) {
      triggerRef.current = dialog.ownerDocument.activeElement as HTMLElement
      dialog.showModal()
    }
    dialog.focus()
    dialog.getBoundingClientRect()
    setHasEntered(true)
    const closeWhenHidden = new ResizeObserver(() => {
      if (dialog.offsetWidth === 0) onOpen(false)
    })
    closeWhenHidden.observe(dialog)

    return () => closeWhenHidden.disconnect()
  }, [isOpen, onOpen])

  if (!isOpen && !hasEntered) return null

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      className={drawerStyles({ isVisible: isOpen && hasEntered })}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpen(false)
      }}
      onCancel={(event) => {
        event.preventDefault()
        onOpen(false)
      }}
    >
      <div className="flex h-full flex-col overflow-y-auto overscroll-contain bg-white">
        <div className="mx-6 flex items-center justify-between border-b border-b-divider-medium pb-3 pt-12 md:mx-10">
          <h2
            id={titleId}
            className="prose-title-lg-medium text-base-content-medium"
          >
            Filters
          </h2>
          <IconButton
            icon={BiX}
            onPress={() => onOpen(false)}
            aria-label="Close filter menu"
          />
        </div>

        <FilterDrawerContent {...props} key={String(isOpen)} />
      </div>
    </dialog>
  )
}
