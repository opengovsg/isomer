import type { McpAccess } from "~/schemas/mcp"
import {
  Box,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Code,
  Flex,
  Skeleton,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react"
import { SingleSelect, useToast } from "@opengovsg/design-system-react"
import NextLink from "next/link"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { DASHBOARD } from "~/lib/routes"
import { MCP_ACCESS } from "~/schemas/mcp"
import { getBaseUrl } from "~/utils/getBaseUrl"
import { trpc } from "~/utils/trpc"

const ACCESS_OPTIONS = [
  { value: MCP_ACCESS.None, label: "No access" },
  { value: MCP_ACCESS.Read, label: "Read pages" },
  { value: MCP_ACCESS.Edit, label: "Read and edit drafts" },
]

const SELECT_WIDTH = "14rem"

const isMcpAccess = (value: string): value is McpAccess =>
  Object.values<string>(MCP_ACCESS).includes(value)

export const AiAccessPage = () => {
  const toast = useToast()
  const utils = trpc.useUtils()
  const { data: sites, isLoading } = trpc.mcp.listGrants.useQuery()

  const mutationOptions = {
    onSuccess: () => utils.mcp.listGrants.invalidate(),
    onError: () =>
      toast({
        title: "Could not update AI access. Try again.",
        status: "error",
        ...BRIEF_TOAST_SETTINGS,
      }),
  } as const
  const setGrant = trpc.mcp.setGrant.useMutation(mutationOptions)
  const setAllGrants = trpc.mcp.setAllGrants.useMutation(mutationOptions)
  const isSaving = setGrant.isPending || setAllGrants.isPending

  // Empty while sites differ, so the "all sites" control shows its placeholder.
  const sharedAccess = new Set(sites?.map((site) => site.access))
  const allSitesValue =
    sharedAccess.size === 1 ? ([...sharedAccess][0] ?? "") : ""

  return (
    <Flex flexDir="column" py="2rem" maxW="57rem" mx="auto" width="100%">
      <Breadcrumb>
        <BreadcrumbItem>
          <BreadcrumbLink href={DASHBOARD} as={NextLink}>
            Home
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem isCurrentPage>
          <BreadcrumbLink>AI access</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>

      <Text as="h3" textStyle="h3" mt="1rem">
        AI access
      </Text>
      <Text textStyle="body-1" mt="0.5rem">
        Let AI apps such as Claude act as you on the sites you choose. They sign
        in with one.gov.sg and can never publish: a publisher still reviews
        every change in Studio.
      </Text>
      <Text textStyle="body-2" mt="0.5rem" color="base.content.medium">
        To connect, add this MCP server in your AI app:{" "}
        <Code>{`${getBaseUrl()}/api/mcp`}</Code>. Page content you share with it
        leaves Studio.
      </Text>

      {isLoading && <Skeleton mt="2rem" height="8rem" />}
      {sites?.length === 0 && (
        <Text textStyle="body-2" mt="2rem">
          You do not have access to any sites.
        </Text>
      )}
      {!!sites?.length && (
        <Flex
          mt="2rem"
          p="1rem"
          gap="1rem"
          align="center"
          justify="space-between"
          borderWidth="1px"
          borderColor="base.divider.medium"
          borderRadius="md"
          bg="base.canvas.default"
        >
          <Box>
            <Text id="all-sites-label" textStyle="subhead-2">
              Set access for all sites
            </Text>
            <Text textStyle="caption-2" color="base.content.medium">
              Applies to every site in the table below.
            </Text>
          </Box>
          <Box width={SELECT_WIDTH} flexShrink={0}>
            <SingleSelect
              size="sm"
              name="all-sites"
              placeholder="Mixed"
              value={allSitesValue}
              items={ACCESS_OPTIONS}
              isClearable={false}
              isSearchable={false}
              isDisabled={isSaving}
              onChange={(value) => {
                if (isMcpAccess(value)) {
                  setAllGrants.mutate({ access: value })
                }
              }}
            />
          </Box>
        </Flex>
      )}
      {!!sites?.length && (
        <Box mt="1rem" layerStyle="shadow" bg="base.canvas.default">
          <Table>
            <Thead>
              <Tr borderBottomWidth="1px" borderColor="base.divider.medium">
                <Th>Site</Th>
                <Th width={SELECT_WIDTH}>AI access</Th>
              </Tr>
            </Thead>
            <Tbody>
              {sites.map((site) => (
                <Tr
                  key={site.siteId}
                  borderBottomWidth="1px"
                  borderColor="base.divider.medium"
                  _hover={{ bg: "interaction.muted.main.hover" }}
                >
                  <Td>
                    <Text id={`site-${site.siteId}-label`} textStyle="body-2">
                      {site.name}
                    </Text>
                  </Td>
                  <Td>
                    <SingleSelect
                      size="sm"
                      name={`site-${site.siteId}`}
                      value={site.access}
                      items={ACCESS_OPTIONS}
                      isClearable={false}
                      isSearchable={false}
                      isDisabled={isSaving}
                      onChange={(value) => {
                        if (isMcpAccess(value)) {
                          setGrant.mutate({
                            siteId: site.siteId,
                            access: value,
                          })
                        }
                      }}
                    />
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      )}
    </Flex>
  )
}
