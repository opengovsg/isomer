import type { GrowthbookAttributes } from "~/types/growthbook"
import { Divider, Flex, Text } from "@chakra-ui/react"
import { useFeatureValue, useGrowthBook } from "@growthbook/growthbook-react"
import {
  Menu,
  AvatarMenu as OgpAvatarMenu,
} from "@opengovsg/design-system-react"
import { useSetAtom } from "jotai"
import { useRouter } from "next/router"
import { useEffect } from "react"
import { BiBot, BiLogOut, BiPencil, BiUser } from "react-icons/bi"
import { useMe } from "~/features/me/api"
import { updateProfileModalOpenAtom } from "~/features/users/atoms"
import { EditProfileModal } from "~/features/users/components"
import { IS_MCP_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { AI_ACCESS } from "~/lib/routes"

export const AvatarMenu = () => {
  const { me, logout } = useMe()
  const gb = useGrowthBook()
  const router = useRouter()
  const isMcpEnabled = useFeatureValue<boolean>(
    IS_MCP_ENABLED_FEATURE_KEY,
    false,
  )

  const setIsEditProfileModalOpen = useSetAtom(updateProfileModalOpenAtom)

  useEffect(() => {
    const newAttributes: Partial<GrowthbookAttributes> = {
      email: me.email,
    }

    void gb.setAttributes(newAttributes)
  }, [gb, me])

  return (
    <>
      <OgpAvatarMenu
        name={me.name}
        variant="subtle"
        bg="base.canvas.brand-subtle"
        menuListProps={{ maxWidth: "19rem" }}
      >
        <Menu.Item
          isDisabled
          style={{ cursor: "default", backgroundColor: "transparent" }}
        >
          <Flex alignItems="center" gap="0.75rem">
            <BiUser size="1.25rem" color="#666c7a" />
            <Text textStyle="subhead-1" textColor="base.content.medium">
              {me.email}
            </Text>
          </Flex>
        </Menu.Item>
        <Divider orientation="horizontal" />
        <Menu.Item
          onClick={() => setIsEditProfileModalOpen(true)}
          // This is a hotfix because OGPDS MenuItem has an issue of the next item
          // covering the bottom border of the current item when current item is active
          // Reference: https://github.com/opengovsg/isomer/pull/1138#issuecomment-2683836810
          sx={{ mb: "0.125rem" }}
        >
          <Flex alignItems="center" gap="0.75rem">
            <BiPencil size="1.25rem" />
            <Text>Edit profile</Text>
          </Flex>
        </Menu.Item>
        {isMcpEnabled && (
          <Menu.Item
            onClick={() => void router.push(AI_ACCESS)}
            sx={{ mb: "0.125rem" }}
          >
            <Flex alignItems="center" gap="0.75rem">
              <BiBot size="1.25rem" />
              <Text>AI access</Text>
            </Flex>
          </Menu.Item>
        )}
        <Menu.Item onClick={() => logout()}>
          <Flex alignItems="center" gap="0.75rem">
            <BiLogOut size="1.25rem" />
            <Text>Sign out</Text>
          </Flex>
        </Menu.Item>
      </OgpAvatarMenu>
      <EditProfileModal />
    </>
  )
}
