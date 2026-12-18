import type { ResourceItemContent } from "~/schemas/resource"
import { useCallback, useMemo } from "react"
import { isAllowedToHaveChildren } from "~/utils/resources"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { lastResourceItemInAncestryStack } from "./utils"

interface UseResourceSelectorProps {
  interactionType: "move" | "link"
  siteId: number
  moveDest: ResourceItemContent | undefined
  resourceStack: ResourceItemContent[]
  isResourceHighlighted: boolean
  setIsResourceHighlighted: (isResourceHighlighted: boolean) => void
  existingResource: ResourceItemContent | undefined
  setResourceStack: (resourceStack: ResourceItemContent[]) => void
  // fullPermalink is the selected resource's path (no leading slash), built from
  // the just-updated stack so it never lags a render behind resourceId.
  onChange: (resourceId: string | null, fullPermalink: string) => void
  // Called when a second click opens a folder or collection.
  onOpenItem: (resourceItemWithAncestryStack: ResourceItemContent[]) => void
}

export const useResourceSelector = ({
  interactionType,
  siteId,
  moveDest,
  resourceStack,
  isResourceHighlighted,
  setIsResourceHighlighted,
  existingResource,
  setResourceStack,
  onChange,
  onOpenItem,
}: UseResourceSelectorProps) => {
  const isResourceIdHighlighted = useCallback(
    (resourceId: string): boolean => {
      const curResourceId = moveDest?.id
      return isResourceHighlighted && curResourceId === resourceId
    },
    [isResourceHighlighted, moveDest?.id],
  )

  const isHomeHighlighted = useMemo(
    () => isResourceHighlighted && moveDest?.type === ResourceType.RootPage,
    [isResourceHighlighted, moveDest?.type],
  )

  const { data: nestedChildrenOfExistingResourceResult } =
    trpc.resource.getNestedFolderChildrenOf.useQuery({
      resourceId: String(existingResource?.id),
      siteId: String(siteId),
    })

  const nestedChildrenOfExistingResource = useMemo(
    (): ResourceItemContent[] =>
      nestedChildrenOfExistingResourceResult?.items ?? [],
    [nestedChildrenOfExistingResourceResult?.items],
  )

  const isResourceItemDisabled = useCallback(
    (resourceItem: ResourceItemContent): boolean => {
      if (!existingResource) return false

      // Then we are linking the resource and not moving any resource
      // Thus, no checks are needed because we can link to any resource
      if (interactionType === "link") return false

      // A resource should not be able to move to within itself
      if (existingResource.id === resourceItem.id) return true

      // If a resource is not allowed to have children then it is a page-ish resource
      // Thus, it can move to within any resource and no further checks are needed
      if (!isAllowedToHaveChildren(existingResource.type)) return false

      // A resource should not be able to move to its nested children
      return (
        nestedChildrenOfExistingResource.some(
          (child) => child.id === resourceItem.id,
        ) || false
      )
    },
    [existingResource, interactionType, nestedChildrenOfExistingResource],
  )

  const hasParentInStack = useMemo(
    () =>
      (resourceStack.length === 1 && !isResourceHighlighted) ||
      resourceStack.length > 1,
    [resourceStack.length, isResourceHighlighted],
  )

  const handleClickBackButton = useCallback(() => {
    // Slice here rather than in a state updater: React may run the updater
    // after this returns, which reported an empty stack (the site root).
    const updatedStack = resourceStack.slice(0, isResourceHighlighted ? -2 : -1)
    setIsResourceHighlighted(false)
    setResourceStack(updatedStack)

    const lastChild = lastResourceItemInAncestryStack(updatedStack)
    onChange(
      lastChild?.id ?? null,
      updatedStack.map((resource) => resource.permalink).join("/"),
    )
  }, [
    isResourceHighlighted,
    onChange,
    resourceStack,
    setIsResourceHighlighted,
    setResourceStack,
  ])

  const handleClickResourceItem = useCallback(
    (resourceItemWithAncestryStack: ResourceItemContent[]): void => {
      const lastChild = lastResourceItemInAncestryStack(
        resourceItemWithAncestryStack,
      )

      if (!lastChild) {
        throw new Error(
          "Unexpected undefined lastChild from lastResourceItemInAncestryStack",
        )
      }

      const isItemHighlighted = isResourceIdHighlighted(lastChild.id)
      const canClickIntoItem =
        lastChild.type === ResourceType.Folder ||
        lastChild.type === ResourceType.Collection

      if (isItemHighlighted && canClickIntoItem) {
        setIsResourceHighlighted(false)
        onOpenItem(resourceItemWithAncestryStack)
        return
      }

      setResourceStack(resourceItemWithAncestryStack)
      // The backend represents "root" as `parentId: null`, not the RootPage
      // row's own id — sending the real id here for a move would make the
      // moved resource a child of the RootPage row instead of a top-level
      // resource. Link mode still needs the real id to build the reference
      // link, so only translate to `null` for the move destination.
      const destinationResourceId =
        interactionType === "move" && lastChild.type === ResourceType.RootPage
          ? null
          : lastChild.id
      onChange(
        destinationResourceId,
        resourceItemWithAncestryStack
          .map((resource) => resource.permalink)
          .join("/"),
      )
      setIsResourceHighlighted(true)
    },
    [
      interactionType,
      onChange,
      onOpenItem,
      setIsResourceHighlighted,
      setResourceStack,
      isResourceIdHighlighted,
    ],
  )

  return {
    isResourceIdHighlighted,
    isHomeHighlighted,
    isResourceItemDisabled,
    hasParentInStack,
    handleClickBackButton,
    handleClickResourceItem,
  }
}
