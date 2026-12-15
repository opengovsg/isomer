import type { UseDisclosureReturn } from "@chakra-ui/react"
import type { IconType } from "react-icons"
import { VStack } from "@chakra-ui/react"
import { useFeatureValue } from "@growthbook/growthbook-react"
import { useRouter } from "next/router"
import { useContext } from "react"
import { BiDirections, BiPaint, BiWrench } from "react-icons/bi"
import { CmsCollapsibleSidenav } from "~/components/CmsSidebar/CmsCollapsibleSidenav"
import { siteSchema } from "~/features/editing-experience/schema"
import { UserManagementContext } from "~/features/users"
import { useQueryParse } from "~/hooks/useQueryParse"
import { IS_AUDIT_LOG_ENABLED_FEATURE_KEY } from "~/lib/growthbook"

import { HeaderRow } from "./components"
import { SettingsItem } from "./components/SettingsItem"

interface SettingsSidenavProps {
  onSidenavClose: UseDisclosureReturn["onClose"]
}

interface SideNavItem {
  header: {
    label: string
    icon: IconType
  }
  items: {
    label: string
    href: string
    isNew?: boolean
  }[]
}

export const SettingsSidenav = ({ onSidenavClose }: SettingsSidenavProps) => {
  const { siteId } = useQueryParse(siteSchema)
  const router = useRouter()

  // Audit log export is a site-admin-only surface, gated by the same
  // `manage UserManagement` ability used elsewhere for admin-only actions.
  // The ability derivation is owned by `UserManagementProvider` (mounted by
  // `SiteSettingsLayout` around this sidenav); read it here instead of
  // re-deriving so there is a single source of truth.
  const ability = useContext(UserManagementContext)
  const isAdmin = ability.can("manage", "UserManagement")

  // Additionally feature-flagged so the surface can ship dark and be rolled
  // out per-environment. Defaults to hidden until GrowthBook features load;
  // the entry simply appears once the flag arrives.
  const isAuditLogEnabled = useFeatureValue<boolean>(
    IS_AUDIT_LOG_ENABLED_FEATURE_KEY,
    false,
  )

  const SIDENAV_ITEMS: SideNavItem[] = [
    {
      header: { label: "General", icon: BiWrench },
      items: [
        { label: "Name and agency", href: `/sites/${siteId}/settings/agency` },
        {
          label: "Notification banner",
          href: `/sites/${siteId}/settings/notification`,
        },
        {
          label: "Integrations",
          href: `/sites/${siteId}/settings/integrations`,
        },
        {
          label: "Redirects",
          href: `/sites/${siteId}/settings/redirects`,
        },
        ...(isAdmin && isAuditLogEnabled
          ? [
              {
                label: "Logs",
                href: `/sites/${siteId}/settings/audit-log`,
              },
            ]
          : []),
      ],
    },
    {
      header: { label: "Navigation", icon: BiDirections },
      items: [
        {
          label: "Navigation bar",
          href: `/sites/${siteId}/settings/navbar`,
        },
        // Between Navigation bar and Footer, in the order they sit on a page.
        {
          label: "Table of contents",
          href: `/sites/${siteId}/settings/table-of-contents`,
          isNew: true,
        },
        {
          label: "Footer",
          href: `/sites/${siteId}/settings/footer`,
        },
      ],
    },
    {
      header: { label: "Branding", icon: BiPaint },
      items: [
        {
          label: "Colours",
          href: `/sites/${siteId}/settings/colours`,
        },
        {
          label: "Logos and favicon",
          href: `/sites/${siteId}/settings/logo`,
        },
      ],
    },
  ]

  return (
    <CmsCollapsibleSidenav
      title="Site settings"
      onSidenavClose={onSidenavClose}
    >
      {SIDENAV_ITEMS.map(({ header, items }) => {
        return (
          <VStack align="start">
            <HeaderRow {...header} />
            <VStack
              borderLeft="1px solid"
              borderColor="base.divider.medium"
              px="0.75rem"
              align="start"
              w="100%"
            >
              {items.map((item) => (
                <SettingsItem
                  {...item}
                  isActive={router.asPath === item.href}
                  key={item.href}
                />
              ))}
            </VStack>
          </VStack>
        )
      })}
    </CmsCollapsibleSidenav>
  )
}
