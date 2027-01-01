import type { StockFeatures } from "@tanstack/react-table"
import type { ResourceOrderByOption } from "~/schemas/resource"
import { HStack, Text } from "@chakra-ui/react"
import { keepPreviousData } from "@tanstack/react-query"
import {
  createColumnHelper,
  stockFeatures,
  useTable,
} from "@tanstack/react-table"
import { useMemo, useState } from "react"
import { TableHeader } from "~/components/Datatable"
import { Datatable } from "~/components/Datatable/Datatable"
import { EmptyTablePlaceholder } from "~/components/Datatable/EmptyTablePlaceholder"
import { LiveStatusBadges } from "~/components/LiveStatusBadges"
import { SortMenu } from "~/components/SortMenu"
import { useTablePagination } from "~/hooks/useTablePagination"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

import type { CollectionTableData } from "./types"
import { RESOURCE_TABLE_SORT_OPTIONS } from "../ResourceTable/constants"
import { TitleCell } from "../ResourceTable/TitleCell"
import { CollectionTableMenu } from "./CollectionTableMenu"

const columnsHelper = createColumnHelper<StockFeatures, CollectionTableData>()

const getColumns = ({ siteId }: CollectionTableProps) =>
  columnsHelper.columns([
    columnsHelper.accessor("title", {
      minSize: 300,
      header: () => <TableHeader>Title</TableHeader>,
      cell: ({ row }) => (
        <TitleCell
          draftBlobId={row.original.draftBlobId}
          siteId={siteId}
          id={row.original.id}
          title={row.original.title}
          permalink={
            row.original.type === ResourceType.CollectionLink
              ? ""
              : `/${row.original.permalink}`
          }
          type={row.original.type}
        />
      ),
    }),
    columnsHelper.display({
      id: "status",
      header: () => <TableHeader>Status</TableHeader>,
      cell: ({ row }) => (
        <LiveStatusBadges
          liveStatus={row.original.liveStatus}
          scheduledAt={row.original.scheduledAt}
          scheduledAction={row.original.scheduledAction}
        />
      ),
    }),
    columnsHelper.display({
      id: "resource_menu",
      header: () => <TableHeader>Actions</TableHeader>,
      cell: ({ row }) => (
        <CollectionTableMenu
          permalink={row.original.permalink}
          parentId={row.original.parentId}
          resourceType={row.original.type}
          title={row.original.title}
          resourceId={row.original.id}
          liveStatus={row.original.liveStatus}
          scheduledAt={row.original.scheduledAt}
        />
      ),
      size: 24,
    }),
  ])

interface CollectionTableProps {
  siteId: number
  resourceId: number
}

export const CollectionTable = ({
  siteId,
  resourceId,
}: CollectionTableProps): JSX.Element => {
  const [sortOption, setSortOption] =
    useState<ResourceOrderByOption>("updated-desc")

  const columns = useMemo(
    () => getColumns({ siteId, resourceId }),
    [siteId, resourceId],
  )

  const { data: totalRowCount = 0, isLoading: isCountLoading } =
    trpc.resource.countWithoutRoot.useQuery({
      siteId,
      resourceId,
    })

  const { limit, onPaginationChange, skip, pagination, pageCount } =
    useTablePagination({
      pageIndex: 0,
      pageSize: 25,
      totalCount: totalRowCount,
    })

  const { data: resources, isFetching } = trpc.collection.list.useQuery(
    {
      siteId,
      resourceId,
      orderBy: sortOption,
      limit,
      offset: skip,
    },
    {
      placeholderData: keepPreviousData, // Required for table to show previous data while fetching next page
    },
  )

  const tableInstance = useTable({
    features: stockFeatures,
    columns,
    data: resources ?? [],
    manualFiltering: true,
    manualPagination: true,
    autoResetPageIndex: false,
    onPaginationChange,
    state: {
      pagination,
    },
    pageCount,
  })

  return (
    <>
      <HStack
        px="0.75rem"
        mb="-0.25rem"
        w="full"
        justifyContent="space-between"
      >
        <Text textStyle="caption-1" color="base.content.default">
          {totalRowCount} {totalRowCount === 1 ? "item" : "items"}
        </Text>

        <SortMenu
          options={RESOURCE_TABLE_SORT_OPTIONS}
          value={sortOption}
          onChange={(option) => {
            setSortOption(option)
            onPaginationChange((old) => ({ ...old, pageIndex: 0 }))
          }}
        />
      </HStack>

      <Datatable
        pagination
        isRowLink
        isFetching={isFetching || isCountLoading}
        emptyPlaceholder={
          <EmptyTablePlaceholder
            groupLabel="collection"
            entityName="collection page"
            hasSearchTerm={false}
          />
        }
        instance={tableInstance}
        sx={{
          tableLayout: "auto",
          overflowX: "auto",
        }}
        totalRowCount={totalRowCount}
      />
    </>
  )
}
