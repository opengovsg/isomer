import type { StockFeatures } from "@tanstack/react-table"
import type { AdminType, UserOrderByOption } from "~/schemas/user"
import { Badge, HStack, Icon, Text, VStack, Wrap } from "@chakra-ui/react"
import { useFeatureValue } from "@growthbook/growthbook-react"
import { TouchableTooltip } from "@opengovsg/design-system-react"
import { keepPreviousData } from "@tanstack/react-query"
import {
  createColumnHelper,
  stockFeatures,
  useTable,
} from "@tanstack/react-table"
import { useContext, useMemo, useState } from "react"
import { BiInfoCircle } from "react-icons/bi"
import { TableHeader } from "~/components/Datatable"
import { Datatable } from "~/components/Datatable/Datatable"
import { SortMenu } from "~/components/SortMenu"
import { UserManagementContext } from "~/features/users"
import { useIsUserIsomerAdmin } from "~/hooks/useIsUserIsomerAdmin"
import { useTablePagination } from "~/hooks/useTablePagination"
import { IS_SITE_CONTACTS_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { trpc } from "~/utils/trpc"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

import type { UserTableData } from "./types"
import {
  getJobFunctionTagLabel,
  MAIN_POC_DESCRIPTION,
  USER_TABLE_SORT_OPTIONS,
} from "../../constants"
import { LastLoginCell } from "./LastLoginCell"
import { MainPocCell } from "./MainPocCell"
import { UserTableEmptyState } from "./UserTableEmptyState"
import { UserTableMenu } from "./UserTableMenu"

export interface UserTableProps {
  siteId: number
  adminType: AdminType
}

const columnsHelper = createColumnHelper<StockFeatures, UserTableData>()

const getColumns = ({
  siteId,
  shouldShowActions,
  shouldShowPhone,
  shouldShowContactColumns,
}: Pick<UserTableProps, "siteId"> & {
  shouldShowActions: boolean
  shouldShowPhone: boolean
  shouldShowContactColumns: boolean
}) => {
  const baseColumns = [
    ...(shouldShowContactColumns
      ? [
          columnsHelper.display({
            id: "user_main_poc",
            header: () => (
              <TableHeader>
                <HStack gap="0.25rem">
                  <Text as="span">Main POC</Text>
                  <TouchableTooltip
                    label={MAIN_POC_DESCRIPTION}
                    // Below or centred, it covers the first row or side nav
                    placement="top-start"
                    // The default inline wrapper sits the icon above the text
                    wrapperStyles={{ display: "flex", alignItems: "center" }}
                  >
                    <Icon
                      as={BiInfoCircle}
                      aria-label={MAIN_POC_DESCRIPTION}
                      tabIndex={0}
                    />
                  </TouchableTooltip>
                </HStack>
              </TableHeader>
            ),
            cell: ({ row }) => (
              <MainPocCell
                siteId={siteId}
                userId={row.original.id}
                userLabel={row.original.name || row.original.email}
                isMainPoc={row.original.isMainPoc}
                canEdit={shouldShowActions}
              />
            ),
            size: 24,
          }),
        ]
      : []),
    columnsHelper.display({
      id: "user_info",
      header: () => <TableHeader>User</TableHeader>,
      cell: ({ row }) => (
        <VStack gap="0.25rem" align="start">
          <Text textStyle="subhead-2" textColor="base.content.strong">
            {row.original.name}
          </Text>
          <Text textStyle="caption-2" textColor="base.content.medium">
            {row.original.email}
          </Text>
        </VStack>
      ),
    }),
    ...(shouldShowPhone
      ? [
          columnsHelper.display({
            id: "user_phone",
            header: () => <TableHeader>Phone</TableHeader>,
            cell: ({ row }) => (
              <Text textStyle="caption-2">{row.original.phone || "-"}</Text>
            ),
            size: 80,
          }),
        ]
      : []),
    ...(shouldShowContactColumns
      ? [
          columnsHelper.display({
            id: "user_job_functions",
            header: () => <TableHeader>Job function</TableHeader>,
            cell: ({ row }) =>
              row.original.jobFunctions.length === 0 ? (
                <Text textStyle="caption-2">-</Text>
              ) : (
                <Wrap spacing="0.25rem">
                  {row.original.jobFunctions.map((jobFunction) => (
                    <Badge
                      key={jobFunction}
                      variant="subtle"
                      colorScheme="neutral"
                      size="xs"
                    >
                      {getJobFunctionTagLabel(jobFunction)}
                    </Badge>
                  ))}
                </Wrap>
              ),
            size: 80,
          }),
          columnsHelper.display({
            id: "user_designation",
            header: () => <TableHeader>Designation</TableHeader>,
            cell: ({ row }) => (
              <Text
                textStyle="caption-2"
                // Long designations would otherwise stretch the row or table
                noOfLines={2}
                overflowWrap="anywhere"
                title={row.original.designation ?? undefined}
              >
                {row.original.designation || "-"}
              </Text>
            ),
            size: 80,
          }),
        ]
      : []),
    columnsHelper.display({
      id: "user_role",
      header: () => <TableHeader>Role</TableHeader>,
      cell: ({ row }) => <Text textStyle="caption-2">{row.original.role}</Text>,
      size: 80,
    }),
    columnsHelper.display({
      id: "user_last_login",
      header: () => <TableHeader>Last login</TableHeader>,
      cell: ({ row }) => (
        <LastLoginCell
          createdAt={row.original.createdAt}
          lastLoginAt={row.original.lastLoginAt}
        />
      ),
      size: 80,
    }),
  ]

  if (!shouldShowActions) {
    return baseColumns
  }

  return [
    ...baseColumns,
    columnsHelper.display({
      id: "user_menu",
      header: () => <TableHeader>Actions</TableHeader>,
      cell: ({ row }) => (
        <UserTableMenu
          siteId={siteId}
          userId={row.original.id}
          userName={row.original.name}
          email={row.original.email}
          role={row.original.role}
          // The warnings about main POCs belong to the flagged feature
          isMainPoc={shouldShowContactColumns && row.original.isMainPoc}
          createdAt={row.original.createdAt}
          lastLoginAt={row.original.lastLoginAt}
        />
      ),
      size: 24,
    }),
  ]
}

export const UserTable = ({ siteId, adminType }: UserTableProps) => {
  const ability = useContext(UserManagementContext)
  // The server only returns phone numbers to core Isomer admins
  const { isAdmin: isCoreIsomerAdmin } = useIsUserIsomerAdmin({
    roles: [IsomerAdminRole.Core],
  })
  const isSiteContactsEnabled = useFeatureValue<boolean>(
    IS_SITE_CONTACTS_ENABLED_FEATURE_KEY,
    false,
  )
  const [orderBy, setOrderBy] = useState<UserOrderByOption>("email")

  const columns = useMemo(
    () =>
      getColumns({
        siteId,
        // Only show actions if not "Isomer Admins" tab
        // because we should not let agencies manage isomer admins
        shouldShowActions:
          ability.can("manage", "UserManagement") && adminType === "agency",
        shouldShowPhone: isCoreIsomerAdmin,
        // Isomer admins have no permission row to star
        shouldShowContactColumns:
          isSiteContactsEnabled && adminType === "agency",
      }),
    [siteId, ability, adminType, isCoreIsomerAdmin, isSiteContactsEnabled],
  )

  const { data: totalRowCount = 0, isLoading: isCountLoading } =
    trpc.user.count.useQuery({
      siteId,
      adminType,
    })

  const { limit, onPaginationChange, skip, pagination, pageCount } =
    useTablePagination({
      pageIndex: 0,
      pageSize: 25,
      totalCount: totalRowCount,
    })

  const { data: users, isFetching } = trpc.user.list.useQuery(
    {
      siteId,
      adminType,
      orderBy,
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
    data: users ?? [],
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
      {/* Isomer admins all have the Admin role, so there is nothing to sort */}
      {adminType === "agency" && (
        <HStack justifyContent="flex-end" px="0.75rem" mb="0.5rem">
          <SortMenu
            options={USER_TABLE_SORT_OPTIONS}
            value={orderBy}
            onChange={(option) => {
              setOrderBy(option)
              onPaginationChange((old) => ({ ...old, pageIndex: 0 }))
            }}
          />
        </HStack>
      )}
      <Datatable
        pagination
        isFetching={isFetching || isCountLoading}
        instance={tableInstance}
        sx={{
          tableLayout: "auto",
          overflowX: "auto",
        }}
        totalRowCount={totalRowCount}
        emptyPlaceholder={
          <UserTableEmptyState
            siteId={siteId}
            promptAddUser={adminType === "agency"}
            colSpan={columns.length}
          />
        }
      />
    </>
  )
}
