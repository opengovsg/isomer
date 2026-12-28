"use client"

import type { DgsApiDatasetSearchParams } from "~/hooks/useDgsData/types"
import type { DynamicComponentListProps } from "~/interfaces"
import { useMemo } from "react"
import { useDgsData } from "~/hooks/useDgsData"

import { type ContentBlockIndexProps } from "../../../render/contentBlockIndex"
import { DgsTransformedContactInformation } from "../ContactInformation"

// We do not know how many records will be returned
// thus we play safe and just return 1 for loading state
const DEFAULT_NUMBER_OF_RECORDS_FOR_LOADING = 1

export const DynamicComponentListClient = ({
  dataSource: { resourceId, sort, filters },
  component,
  layout,
  headingLevel,
  contentBlockIndex,
}: Omit<DynamicComponentListProps, "site"> & ContentBlockIndexProps) => {
  const params = useMemo(
    () => ({
      resourceId,
      sort,
      filters: filters?.reduce<
        NonNullable<DgsApiDatasetSearchParams["filters"]>
      >((acc, filter) => {
        acc[filter.fieldKey] = filter.fieldValue
        return acc
      }, {}),
    }),
    [resourceId, sort, filters],
  )

  const { records, isLoading, isError } = useDgsData(params)

  // Should display nothing if there is an realtime error
  // as any rendering will likely seems jank and useless
  if ((isError || !records || records.length === 0) && !isLoading) {
    return null
  }

  switch (component.type) {
    // Disabling for now so its easier to extend in the future
    case "contactinformation":
      return (
        records ?? Array.from({ length: DEFAULT_NUMBER_OF_RECORDS_FOR_LOADING })
      ).map((record, index) => (
        <DgsTransformedContactInformation
          key={`${component.type}-${index}`}
          record={record}
          {...component}
          layout={layout}
          isLoading={isLoading}
          headingLevel={headingLevel}
          contentBlockIndex={contentBlockIndex}
        />
      ))

    default:
      const _exhaustiveCheck: never = component.type
      return <></>
  }
}
