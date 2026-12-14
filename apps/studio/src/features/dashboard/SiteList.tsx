import {
  Box,
  Button,
  Card,
  Flex,
  Image,
  LinkBox,
  LinkOverlay,
  SimpleGrid,
  Skeleton,
  Text,
} from "@chakra-ui/react"
import { Link, Searchbar } from "@opengovsg/design-system-react"
import NextLink from "next/link"
import { useState } from "react"
import { NoResultIcon } from "~/components/Svg/NoResultIcon"
import { ISOMER_SUPPORT_LINK } from "~/constants/misc"
import { withSuspense } from "~/hocs/withSuspense"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { generateAssetUrl } from "~/utils/generateAssetUrl"
import { trpc } from "~/utils/trpc"

import { filterAndSortSites } from "./utils/filterAndSortSites"

const DEFAULT_ASSET_LOGO = "/assets/isomer-logo-color.svg"

// Search only appears once the list runs past two rows of three. On
// 2026-12-14, 99.4% of agency users had 6 sites or fewer (91% had exactly 1),
// so most people never need it; the few with 7+ have up to 92.
const MIN_SITES_FOR_SEARCH = 7

const Site = ({
  siteId,
  siteName,
  siteLogoUrl,
}: {
  siteId?: number
  siteName?: string
  siteLogoUrl?: string
}): JSX.Element => {
  return (
    <LinkBox cursor="pointer" role="group">
      <LinkOverlay
        href={`/sites/${siteId}`}
        as={NextLink}
        onClick={() => {
          // The loading skeleton renders without a site.
          if (siteId === undefined) {
            return
          }

          captureSiteEvent("site_selected", siteId)
        }}
      >
        <Flex key={siteId} flexDirection="column" gap="1rem" width="100%">
          <Box position="relative">
            <Image
              src={siteLogoUrl}
              alt={siteName}
              borderRadius="0.5rem"
              border="1.5px solid"
              borderColor="base.divider.medium"
              width="100%"
              height="100%"
              objectFit="contain"
              aspectRatio="1/1"
              backgroundColor="white"
              fallbackSrc="/isomer-sites-placeholder.png"
              padding="1rem" // Leave some space so that logo won't be flush with the border
            />
            <Box
              position="absolute"
              top="0"
              left="0"
              right="0"
              bottom="0"
              backgroundColor="base.canvas.overlay"
              borderRadius="0.5rem"
              display="flex"
              justifyContent="center"
              alignItems="center"
              opacity="0"
              transition="opacity 0.2s"
              _groupHover={{ opacity: 1 }}
            >
              <Button backgroundColor="interaction.main.default">
                <Text textStyle="subhead-1">Start editing site</Text>
              </Button>
            </Box>
          </Box>
          {/* Show the full name: agencies tell similar sites apart by the end
              of the name, which a line clamp cuts off */}
          <Text textStyle="subhead-2" overflowWrap="anywhere">
            {siteName}
          </Text>
        </Flex>
      </LinkOverlay>
    </LinkBox>
  )
}

const SiteListSection = ({
  children,
}: {
  children: React.ReactNode
}): JSX.Element => {
  return (
    <Flex flexDirection="column" gap="1.5rem" marginTop="0.75rem">
      <Text textStyle="body-2">
        Don't see a site that you're supposed to have access to?{" "}
        <Link variant="inline" href={ISOMER_SUPPORT_LINK}>
          Let us know
        </Link>
        .
      </Text>
      {children}
    </Flex>
  )
}

const SiteGrid = ({ children }: { children: React.ReactNode }) => {
  return (
    <SimpleGrid columns={3} gap="2.5rem" width="100%">
      {children}
    </SimpleGrid>
  )
}

const NoSitesFound = (): JSX.Element => {
  return (
    <Flex
      flexDirection="column"
      gap="1.5rem"
      alignItems="center"
      marginTop="3rem"
    >
      <NoResultIcon />
      <Flex flexDirection="column" gap="0.5rem" alignItems="center">
        <Text textStyle="h5" textAlign="center">
          No sites found
        </Text>
        <Text textStyle="body-2" textAlign="center">
          Try searching for a different site name.
        </Text>
      </Flex>
    </Flex>
  )
}

const SuspendableSiteList = (): JSX.Element => {
  const [sites] = trpc.site.list.useSuspenseQuery()
  const [searchTerm, setSearchTerm] = useState("")

  if (sites.length === 0) {
    return (
      <Flex
        flexDirection="column"
        gap="1.5rem"
        alignItems="center"
        marginTop="6rem"
      >
        <NoResultIcon />
        <Flex flexDirection="column" gap="0.5rem" alignItems="center">
          <Text textStyle="h5" textAlign="center">
            You don't have access to any sites yet.
          </Text>
          <Text textStyle="body-2" textAlign="center">
            Speak to your System Owner to get access.<br></br>
            If you think there is an error,{" "}
            <Link variant="inline" href={ISOMER_SUPPORT_LINK}>
              let us know
            </Link>
            .
          </Text>
        </Flex>
      </Flex>
    )
  }

  const isSearchShown = sites.length >= MIN_SITES_FOR_SEARCH
  const visibleSites = filterAndSortSites(
    sites,
    isSearchShown ? searchTerm : "",
  )

  return (
    <SiteListSection>
      {isSearchShown && (
        <Searchbar
          defaultIsExpanded
          value={searchTerm}
          onChange={({ target }) => setSearchTerm(target.value)}
          // Clearing an empty field does nothing, so only offer it once there's text
          showClearButton={searchTerm !== ""}
          w="full"
          placeholder="Search sites by name"
          aria-label="Search sites by name"
        />
      )}
      {visibleSites.length === 0 ? (
        <NoSitesFound />
      ) : (
        <SiteGrid>
          {visibleSites.map((site) => (
            <Site
              key={site.id}
              siteId={site.id}
              siteName={site.config.siteName}
              siteLogoUrl={generateAssetUrl(
                site.config.logoUrl ?? DEFAULT_ASSET_LOGO,
              )}
            />
          ))}
        </SiteGrid>
      )}
    </SiteListSection>
  )
}

const SiteListSkeleton = (): JSX.Element => {
  return (
    <SiteListSection>
      <SiteGrid>
        {[1, 2, 3].map((index) => (
          <Card key={index} width="100%">
            <Skeleton>
              <Site />
            </Skeleton>
          </Card>
        ))}
      </SiteGrid>
    </SiteListSection>
  )
}

export const SiteList = withSuspense(SuspendableSiteList, <SiteListSkeleton />)
