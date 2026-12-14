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
import { Infobox, Link } from "@opengovsg/design-system-react"
import NextLink from "next/link"
import { useState } from "react"
import { NoResultIcon } from "~/components/Svg/NoResultIcon"
import { ISOMER_SUPPORT_LINK } from "~/constants/misc"
import {
  ExpiredSiteAccessModal,
  type ExpiredSite,
} from "~/features/dashboard/ExpiredSiteAccess/ExpiredSiteAccessModal"
import { ExpiredSiteCard } from "~/features/dashboard/ExpiredSiteAccess/ExpiredSiteCard"
import { useMe } from "~/features/me/api"
import { withSuspense } from "~/hocs/withSuspense"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { generateAssetUrl } from "~/utils/generateAssetUrl"
import { trpc } from "~/utils/trpc"

import { sortSitesByName } from "./utils/sortSitesByName"

const DEFAULT_ASSET_LOGO = "/assets/isomer-logo-color.svg"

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
  expiredSiteCount,
}: {
  children: React.ReactNode
  expiredSiteCount: number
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
      {expiredSiteCount > 0 ? (
        <Infobox variant="info" size="sm">
          Your access to{" "}
          {expiredSiteCount === 1
            ? "a site below"
            : `${expiredSiteCount} sites below`}{" "}
          has expired because you haven&apos;t logged in for 90 days. Select the
          site to see who can add you back.
        </Infobox>
      ) : null}
      <SimpleGrid columns={3} gap="2.5rem" width="100%">
        {children}
      </SimpleGrid>
    </Flex>
  )
}

const SuspendableSiteList = (): JSX.Element => {
  const [sites] = trpc.site.list.useSuspenseQuery()
  const [expiredSites] = trpc.site.listExpired.useSuspenseQuery()
  const { me } = useMe()
  const [selectedExpiredSite, setSelectedExpiredSite] =
    useState<ExpiredSite | null>(null)

  if (sites.length === 0 && expiredSites.length === 0) {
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

  return (
<<<<<<< HEAD
    <SiteListSection>
      {sortSitesByName(sites).map((site) => (
        <Site
          key={site.id}
          siteId={site.id}
          siteName={site.config.siteName}
          siteLogoUrl={generateAssetUrl(
            site.config.logoUrl ?? DEFAULT_ASSET_LOGO,
          )}
        />
      ))}
    </SiteListSection>
=======
    <>
      <SiteListSection expiredSiteCount={expiredSites.length}>
        {sites.map((site) => (
          <Site
            key={site.id}
            siteId={site.id}
            siteName={site.config.siteName}
            siteLogoUrl={generateAssetUrl(
              site.config.logoUrl ?? DEFAULT_ASSET_LOGO,
            )}
          />
        ))}
        {expiredSites.map((site) => (
          <ExpiredSiteCard
            key={site.id}
            siteName={site.config.siteName}
            siteLogoUrl={generateAssetUrl(
              site.config.logoUrl ?? DEFAULT_ASSET_LOGO,
            )}
            onSelect={() => setSelectedExpiredSite(site)}
          />
        ))}
      </SiteListSection>
      <ExpiredSiteAccessModal
        site={selectedExpiredSite}
        loginEmail={me.email}
        onClose={() => setSelectedExpiredSite(null)}
      />
    </>
>>>>>>> c136d2a23 (fix(dashboard): merge expired sites into single Your sites list)
  )
}

const SiteListSkeleton = (): JSX.Element => {
  return (
    <SiteListSection expiredSiteCount={0}>
      {[1, 2, 3].map((index) => (
        <Card key={index} width="100%">
          <Skeleton>
            <Site />
          </Skeleton>
        </Card>
      ))}
    </SiteListSection>
  )
}

export const SiteList = withSuspense(SuspendableSiteList, <SiteListSkeleton />)
