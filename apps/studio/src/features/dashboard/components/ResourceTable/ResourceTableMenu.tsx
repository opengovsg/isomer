import { MenuButton, MenuList, Portal } from "@chakra-ui/react"
import { IconButton, Menu } from "@opengovsg/design-system-react"
import { useSetAtom } from "jotai"
import {
  BiCog,
  BiDotsHorizontalRounded,
  BiFolderOpen,
  BiTrash,
} from "react-icons/bi"
import { MenuItem } from "~/components/Menu"
import { moveResourceAtom } from "~/features/editing-experience/atoms"
import { Can } from "~/features/permissions"
import { ResourceType } from "~prisma/generated/generatedEnums"

import type { ResourceTableData } from "./types"
import {
  deleteResourceModalAtom,
  folderSettingsModalAtom,
  pageSettingsModalAtom,
} from "../../atoms"

interface ResourceTableMenuProps {
  title: ResourceTableData["title"]
  resourceId: ResourceTableData["id"]
  type: ResourceTableData["type"]
  permalink: ResourceTableData["permalink"]
  resourceType: ResourceTableData["type"]
  parentId: ResourceTableData["parentId"]
  liveStatus: ResourceTableData["liveStatus"]
  scheduledAt: ResourceTableData["scheduledAt"]
}

export const ResourceTableMenu = ({
  resourceId,
  title,
  type,
  permalink,
  resourceType,
  parentId,
  liveStatus,
  scheduledAt,
}: ResourceTableMenuProps) => {
  const setMoveResource = useSetAtom(moveResourceAtom)
  const handleMoveResourceClick = () =>
    setMoveResource({ id: resourceId, title, permalink, parentId, type })
  const setResourceModalState = useSetAtom(deleteResourceModalAtom)
  const setFolderSettingsModalState = useSetAtom(folderSettingsModalAtom)
  const setPageSettingsModalState = useSetAtom(pageSettingsModalAtom)

  // Live content must be unpublished before it can be deleted; a pending
  // schedule also blocks deletion (the server always guards against that).
  const isBlockedByLiveStatus = liveStatus !== "notLive"
  const isBlockedBySchedule = scheduledAt !== null
  const isDeleteBlocked = isBlockedByLiveStatus || isBlockedBySchedule
  const isContainer =
    resourceType === ResourceType.Folder ||
    resourceType === ResourceType.Collection
  let deleteBlockedReason: string | undefined
  const resourceLabel = isContainer
    ? "This folder or collection has"
    : "This page has"
  if (isBlockedBySchedule) {
    deleteBlockedReason = `${resourceLabel} a pending schedule — cancel it before deleting`
  } else if (isBlockedByLiveStatus) {
    deleteBlockedReason = `${resourceLabel} live content — unpublish before deleting`
  }

  return (
    <Menu isLazy size="sm">
      <MenuButton
        aria-label={`Options for ${title}`}
        as={IconButton}
        colorScheme="neutral"
        icon={<BiDotsHorizontalRounded />}
        variant="clear"
        position="relative"
        zIndex={1}
      />
      <Portal>
        <MenuList minWidth="8rem">
          {/* TODO: Open edit modal depending on resource  */}
          {(type === ResourceType.Page ||
            type === ResourceType.CollectionPage ||
            type === ResourceType.CollectionLink) && (
            <MenuItem
              onClick={() =>
                setPageSettingsModalState({
                  pageId: resourceId,
                  type,
                })
              }
              icon={<BiCog fontSize="1rem" />}
            >
              Edit settings
            </MenuItem>
          )}
          {type === ResourceType.Folder && (
            <MenuItem
              onClick={() =>
                setFolderSettingsModalState({
                  folderId: resourceId,
                })
              }
              icon={<BiCog fontSize="1rem" />}
            >
              Edit folder settings
            </MenuItem>
          )}
          {(type === ResourceType.Page ||
            type === ResourceType.CollectionPage ||
            type === ResourceType.CollectionLink ||
            type === ResourceType.Folder ||
            type === ResourceType.Collection) && (
            // TODO: we need to change the resourceid next time when we implement root level permissions
            <Can do="move" on={{ parentId }} passThrough>
              {({ isAllowed }) => (
                <MenuItem
                  as="button"
                  onClick={handleMoveResourceClick}
                  icon={<BiFolderOpen fontSize="1rem" />}
                  aria-label={`Move resource to another location for ${title}`}
                  isDisabled={!isAllowed}
                  tooltip={
                    isAllowed
                      ? undefined
                      : "You need to be an Admin to move or delete items under Home."
                  }
                >
                  Move to...
                </MenuItem>
              )}
            </Can>
          )}
          {resourceType !== ResourceType.RootPage && (
            <Can do="delete" on={{ parentId }} passThrough>
              {({ isAllowed }) => (
                <MenuItem
                  onClick={() => {
                    setResourceModalState({
                      title,
                      resourceId,
                      resourceType,
                    })
                  }}
                  colorScheme="critical"
                  icon={<BiTrash fontSize="1rem" />}
                  isDisabled={!isAllowed || isDeleteBlocked}
                  tooltip={
                    !isAllowed
                      ? "You need to be an Admin to move or delete items under Home."
                      : deleteBlockedReason
                  }
                >
                  Delete
                </MenuItem>
              )}
            </Can>
          )}
        </MenuList>
      </Portal>
    </Menu>
  )
}
