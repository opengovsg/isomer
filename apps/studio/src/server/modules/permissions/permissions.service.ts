import type { IsomerAdminRole } from "~prisma/generated/generatedEnums"
import { AbilityBuilder, createMongoAbility } from "@casl/ability"
import { TRPCError } from "@trpc/server"
import { get, partition } from "lodash-es"
import { AuditLogEvent, RoleType } from "~prisma/generated/generatedEnums"

import type {
  BulkPermissionsProps,
  CrudResourceActions,
  PermissionsProps,
  ResourceAbility,
  SiteAbility,
  UserManagementActions,
} from "./permissions.type"
import { logPermissionEvent } from "../audit/audit.service"
import { db } from "../database"
import { PG_ERROR_CODES } from "../database/constants"
import { CRUD_ACTIONS } from "./permissions.type"
import {
  buildPermissionsForResource,
  buildUserManagementPermissions,
} from "./permissions.util"

// NOTE: Fetches roles for the given resource
// and returns the permissions wihch the user has for the given resource.
// If the resourceId is `null` or `undefined`,
// we will instead fetch the roles for the given site
export const definePermissionsForResource = async ({
  userId,
  siteId,
  resourceId,
}: PermissionsProps) => {
  const builder = new AbilityBuilder<ResourceAbility>(createMongoAbility)
  let query = db
    .selectFrom("ResourcePermission")
    .where("userId", "=", userId)
    .where("siteId", "=", siteId)
    .where("deletedAt", "is", null)

  if (!resourceId) {
    query = query.where("resourceId", "is", null)
  } else {
    query = query.where("resourceId", "=", resourceId)
  }

  const roles = await query.select("role").execute()

  roles.map(({ role }) => buildPermissionsForResource(role, builder))

  const isUserIsomerAdmin = await isActiveIsomerAdmin(userId)

  if (isUserIsomerAdmin) {
    buildPermissionsForResource(RoleType.Admin, builder)
  }

  return builder.build({ detectSubjectType: () => "Resource" })
}

export const definePermissionsForSite = async ({
  userId,
  siteId,
}: Omit<PermissionsProps, "resourceId">) => {
  const builder = new AbilityBuilder<SiteAbility>(createMongoAbility)
  const roles = await db
    .selectFrom("ResourcePermission")
    .where("userId", "=", userId)
    .where("siteId", "=", siteId)
    .where("resourceId", "is", null)
    .where("deletedAt", "is", null)
    .select("role")
    .execute()
  const isUserIsomerAdmin = await isActiveIsomerAdmin(userId)

  // NOTE: Any role should be able to read site
  if (roles.length > 0 || isUserIsomerAdmin) {
    builder.can("read", "Site")
  }

  if (roles.some(({ role }) => role === RoleType.Admin) || isUserIsomerAdmin) {
    CRUD_ACTIONS.map((action) => {
      builder.can(action, "Site")
    })
  }

  return builder.build({ detectSubjectType: () => "Site" })
}

// We do bulk validation to reduce the number of DB queries: currently at max. 1-2 queries
// TODO: this is using site wide permissions for now
// we should fetch the oldest `parent` of this resource eventually
interface BulkValidateUserPermissionsForResourcesProps extends BulkPermissionsProps {
  action: CrudResourceActions | "publish" | "unpublish"
}
export const bulkValidateUserPermissionsForResources = async ({
  action,
  siteId,
  resourceIds,
  userId,
}: BulkValidateUserPermissionsForResourcesProps) => {
  const generateResources = async (
    resourceIds: NonNullable<BulkPermissionsProps["resourceIds"]>,
  ): Promise<{ parentId: string | null }[]> => {
    if (resourceIds.length === 0) {
      return [{ parentId: null }]
    }

    if (action === "create") {
      // NOTE: If this is at root, we will always use `null` as the parent
      // otherwise, this is a `create` action and the parent of the resource that
      // we want to create is the resource passed in.
      // However, because we don't have root level permissions for now,
      // we will pass in `null` to signify the site level permissions
      return resourceIds.map((resourceId) => ({ parentId: resourceId }))
    }

    const [nullResourceIds, nonNullResourceIds] = partition(
      resourceIds,
      (resourceId) => resourceId === null,
    )

    let resources: { parentId: string | null }[] = []

    if (nonNullResourceIds.length > 0) {
      resources = await db
        .selectFrom("Resource")
        .where("siteId", "=", siteId)
        .where("id", "in", nonNullResourceIds)
        .select(["Resource.parentId"])
        .execute()

      if (nonNullResourceIds.length !== resources.length) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message:
            resourceIds.length === 1
              ? "Resource not found"
              : "Resources not found",
        })
      }
    }

    return resources.concat(nullResourceIds.map(() => ({ parentId: null })))
  }

  // This executes 1 DB query
  // NOTE: not passing in resourceIds because we are using site-wide permissions
  const perms = await definePermissionsForResource({ siteId, userId })

  // This executes 0-1 DB query
  const resources = await generateResources(resourceIds ?? [])

  await Promise.all(
    resources.map((resource) => {
      if (perms.cannot(action, resource)) {
        return Promise.reject(
          new TRPCError({
            code: "FORBIDDEN",
            message:
              "You do not have sufficient permissions to perform this action",
          }),
        )
      }
      return Promise.resolve()
    }),
  )
}

export const getResourcePermission = async ({
  userId,
  siteId,
  resourceId: _resourceId,
}: PermissionsProps) => {
  let query = db
    .selectFrom("ResourcePermission")
    .where("userId", "=", userId)
    .where("siteId", "=", siteId)
    .where("deletedAt", "is", null)

  // NOTE: we are using site-wide permissions for now
  // because there's no granular resource role
  query = query.where("resourceId", "is", null)

  const roles = await query.select("role").execute()
  const isUserIsomerAdmin = await isActiveIsomerAdmin(userId)

  // Isomer admins have implicit Admin role on any site regardless of any
  // explicit roles they have on the site
  if (isUserIsomerAdmin) {
    return [{ role: RoleType.Admin }]
  }

  return roles
}

export const validatePermissionsForManagingUsers = async ({
  siteId,
  userId,
  action,
}: Omit<PermissionsProps, "resourceId"> & {
  action: UserManagementActions
}) => {
  const roles = await getResourcePermission({ userId, siteId })
  const perms = buildUserManagementPermissions(roles)

  if (perms.cannot(action, "UserManagement")) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have sufficient permissions to perform this action",
    })
  }
}

interface UpdateUserSitewidePermissionProps {
  byUserId: string
  userId: string
  siteId: number
  role: RoleType
}

export const updateUserSitewidePermission = async ({
  byUserId,
  userId,
  siteId,
  role,
}: UpdateUserSitewidePermissionProps) => {
  return await db.transaction().execute(async (tx) => {
    const sitePermissionToRemove = await tx
      .selectFrom("ResourcePermission")
      .where("userId", "=", userId)
      .where("siteId", "=", siteId)
      .where("resourceId", "is", null) // because we are updating site-wide permissions
      .where("deletedAt", "is", null) // ensure deleted persmission deletedAt is not overwritten
      .selectAll()
      // Locked so a concurrent main POC change is carried over, not lost
      .forUpdate()
      .executeTakeFirst()

    if (!sitePermissionToRemove) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "User permission not found",
      })
    }

    const deletedSitePermission = await tx
      .updateTable("ResourcePermission")
      .where("id", "=", sitePermissionToRemove.id)
      .set({ deletedAt: new Date() }) // soft delete the old permission
      .returningAll()
      .executeTakeFirst()

    // NOTE: this is technically impossible because we're executing
    // inside a tx and this is the same resource which was fetched earlier
    if (!deletedSitePermission) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message:
          "Something went wrong while updating user permissions, please try again later",
      })
    }

    await logPermissionEvent(tx, {
      eventType: AuditLogEvent.PermissionDelete,
      by: { id: byUserId },
      delta: { before: sitePermissionToRemove, after: deletedSitePermission },
      siteId,
    })

    const createdSitePermission = await tx
      .insertInto("ResourcePermission")
      // Site-wide permission; only Admins can be main POCs
      .values({
        userId,
        siteId,
        role,
        resourceId: null,
        isMainPoc: role === RoleType.Admin && sitePermissionToRemove.isMainPoc,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
      .catch((err) => {
        if (get(err, "code") === PG_ERROR_CODES.uniqueViolation) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Permission already exists",
          })
        }
        throw err
      })

    await logPermissionEvent(tx, {
      eventType: AuditLogEvent.PermissionCreate,
      by: { id: byUserId },
      delta: { before: null, after: createdSitePermission },
      siteId,
    })

    return createdSitePermission
  })
}

interface UpdateUserMainPocProps {
  byUserId: string
  userId: string
  siteId: number
  isMainPoc: boolean
}

export const updateUserMainPoc = async ({
  byUserId,
  userId,
  siteId,
  isMainPoc,
}: UpdateUserMainPocProps) => {
  return await db.transaction().execute(async (tx) => {
    // Rechecked under a row lock: a concurrent role change can replace the
    // Admin row the caller checked with a non-Admin one
    const before = await tx
      .selectFrom("ResourcePermission")
      .where("userId", "=", userId)
      .where("siteId", "=", siteId)
      .where("resourceId", "is", null)
      .where("deletedAt", "is", null)
      .where("role", "=", RoleType.Admin)
      .selectAll()
      .forUpdate()
      .executeTakeFirst()

    if (!before) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Admin permission not found",
      })
    }

    // Updated in place: unlike a role change, this grants no access
    const after = await tx
      .updateTable("ResourcePermission")
      .where("id", "=", before.id)
      .set({ isMainPoc })
      .returningAll()
      .executeTakeFirstOrThrow()

    await logPermissionEvent(tx, {
      eventType: AuditLogEvent.PermissionUpdate,
      by: { id: byUserId },
      delta: { before, after },
      siteId,
    })

    return after
  })
}

export const isActiveIsomerAdmin = async (
  userId: string,
  roles?: IsomerAdminRole[],
): Promise<boolean> => {
  const now = new Date()
  let query = db
    .selectFrom("IsomerAdmin")
    .where("userId", "=", userId)
    .where((eb) => eb.or([eb("expiry", "is", null), eb("expiry", ">", now)]))

  if (roles && roles.length > 0) {
    query = query.where("role", "in", roles)
  }

  const result = await query.select("id").executeTakeFirst()
  return !!result
}

interface ValidateUserIsIsomerAdminProps {
  userId: string
  roles: IsomerAdminRole[]
}

export const validateUserIsIsomerAdmin = async ({
  userId,
  roles,
}: ValidateUserIsIsomerAdminProps) => {
  const isAdmin = await isActiveIsomerAdmin(userId, roles)

  if (!isAdmin) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have sufficient permissions to perform this action",
    })
  }
}

interface ValidateUserIsSiteAdminProps {
  userId: string
  siteId: number
}
export const validateUserIsSiteAdmin = async ({
  userId,
  siteId,
}: ValidateUserIsSiteAdminProps) => {
  // Use the shared permission lookup so platform-level Isomer Admins inherit
  // every capability guarded as Site Admin-only. This also keeps expiry and
  // soft-deletion handling consistent with the rest of the permission system.
  const roles = await getResourcePermission({ userId, siteId })

  if (!roles.some(({ role }) => role === RoleType.Admin)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have sufficient permissions to perform this action",
    })
  }

  return true
}
