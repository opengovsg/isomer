import type { AdminType, JobFunction } from "~/schemas/user"
import type { ResourcePermission, User } from "~prisma/generated/generatedTypes"
import { createId } from "@paralleldrive/cuid2"
import { TRPCError } from "@trpc/server"
import isEmail from "validator/lib/isEmail"
import { AuditLogEvent } from "~prisma/generated/generatedEnums"

import type { DB, Transaction } from "../database"
import { logPermissionEvent, logUserEvent } from "../audit/audit.service"
import { db, RoleType } from "../database"
import { isEmailWhitelisted } from "../whitelist/whitelist.service"

export const isUserDeleted = async (email: string) => {
  const lowercaseEmail = email.toLowerCase()
  const user = await db
    .selectFrom("User")
    .where("email", "=", lowercaseEmail)
    .select(["deletedAt"])
    // Email is a unique field in User table
    .executeTakeFirst()

  return user?.deletedAt ? true : false
}

interface CreateUserProps {
  email: User["email"]
  name?: User["name"]
  phone?: User["phone"]
  role: ResourcePermission["role"]
  siteId: ResourcePermission["siteId"]
  byUserId: User["id"]
  tx: Transaction<DB> // allows for transaction to be passed in from parent transaction
}

export const createUserWithPermission = async ({
  email,
  name = "",
  phone = "",
  role = RoleType.Editor,
  siteId,
  byUserId,
  tx,
}: CreateUserProps) => {
  if (!isEmail(email)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid email",
    })
  }

  const isWhitelisted = await isEmailWhitelisted(email)
  if (!isWhitelisted) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "There are non-gov.sg domains that need to be whitelisted.",
    })
  }

  const createUserInTransaction = async () => {
    const user = await tx
      .insertInto("User")
      .values({
        id: createId(),
        email,
        name: name || email.split("@")[0] || "",
        phone,
      })
      .onConflict((oc) => oc.columns(["email", "deletedAt"]).doNothing())
      .returningAll()
      .executeTakeFirst()

    // if user is defined, it means it's newly created and there's no conflict
    if (user) {
      await logUserEvent(tx, {
        eventType: AuditLogEvent.UserCreate,
        by: { id: byUserId },
        delta: { before: null, after: user },
      })
      return user
    }

    // if user is undefined, it means there's a conflict
    // Nothing happened but we need to return the existing user
    return await tx
      .selectFrom("User")
      .where("email", "=", email)
      .where("deletedAt", "is", null)
      .selectAll()
      .executeTakeFirstOrThrow()
  }

  const createPermissionInTransaction = async (userId: User["id"]) => {
    const resourcePermission = await tx
      .insertInto("ResourcePermission")
      .values({
        userId,
        siteId,
        role,
      })
      .onConflict((oc) =>
        oc.columns(["userId", "siteId", "resourceId", "deletedAt"]).doNothing(),
      )
      .returningAll()
      .executeTakeFirst()

    if (!resourcePermission) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "User already has permission for this site",
      })
    }

    await logPermissionEvent(tx, {
      eventType: AuditLogEvent.PermissionCreate,
      by: { id: byUserId },
      delta: { before: null, after: resourcePermission },
      siteId,
    })

    return resourcePermission
  }

  const user = await createUserInTransaction()
  const permission = await createPermissionInTransaction(user.id)
  return { user, resourcePermission: permission }
}

interface GetUsersQueryProps {
  siteId: number
  adminType: AdminType
}

export const getUsersQuery = ({ siteId, adminType }: GetUsersQueryProps) => {
  return db
    .with("ActiveResourcePermission", (qb) =>
      qb
        .selectFrom("ResourcePermission")
        .where("deletedAt", "is", null)
        .where("siteId", "=", siteId)
        // Site-wide permissions only; resource-level rows would cause duplicate
        // users in the join once resource-level permissions are introduced.
        .where("resourceId", "is", null)
        .selectAll(),
    )
    .with("ActiveIsomerAdmin", (qb) =>
      qb
        .selectFrom("IsomerAdmin")
        .where((eb) =>
          eb.or([eb("expiry", "is", null), eb("expiry", ">", new Date())]),
        )
        .select("userId")
        .distinct(),
    )
    .with("ActiveUser", (qb) => {
      let query = qb
        .selectFrom("User")
        .selectAll()
        .where("deletedAt", "is", null)

      if (adminType === "isomer") {
        query = query.where("id", "in", (sb) =>
          sb.selectFrom("ActiveIsomerAdmin").select("userId"),
        )
      } else {
        query = query.where("id", "not in", (sb) =>
          sb.selectFrom("ActiveIsomerAdmin").select("userId"),
        )
      }

      return query
    })
    .selectFrom("ActiveUser")
    .leftJoin(
      "ActiveResourcePermission",
      "ActiveUser.id",
      "ActiveResourcePermission.userId",
    )
    .$if(adminType !== "isomer", (qb) =>
      // For agency users, only show those with an explicit ResourcePermission for this site
      qb.where("ActiveResourcePermission.userId", "is not", null),
    )
}

export const hasMainPoc = async (siteId: number) => {
  const mainPoc = await getUsersQuery({ siteId, adminType: "agency" })
    .where("ActiveResourcePermission.isMainPoc", "=", true)
    .where("ActiveResourcePermission.role", "=", RoleType.Admin)
    .select("ActiveUser.id")
    .executeTakeFirst()

  return !!mainPoc
}

interface DeleteUserPermissionProps {
  byUserId: User["id"]
  userId: User["id"]
  siteId: number
}

// FYI this might be a performance bottleneck once we start having resource-level
// permissions. However, this is not a problem for the current use case because
// we only have site-level permissions.
export const deleteUserPermission = async ({
  byUserId,
  userId,
  siteId,
}: DeleteUserPermissionProps) => {
  // Putting outside the tx to reduce unnecessary extended DB locks
  await db.transaction().execute(async (tx) => {
    const userPermissionsToDelete = await tx
      .selectFrom("ResourcePermission")
      .where("userId", "=", userId)
      .where("siteId", "=", siteId)
      .where("deletedAt", "is", null)
      .selectAll()
      .execute()

    if (userPermissionsToDelete.length === 0) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "User permissions not found",
      })
    }

    const deletedUserPermissions = await tx
      .updateTable("ResourcePermission")
      .where(
        "id",
        "in",
        userPermissionsToDelete.map((p) => p.id),
      )
      .set({ deletedAt: new Date() })
      .returningAll()
      .execute()

    // NOTE: this is technically impossible because we're executing
    // inside a tx and this is the same resource which was fetched earlier
    if (deletedUserPermissions.length !== userPermissionsToDelete.length) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message:
          "Something went wrong while attempting to move your resource, please try again later",
      })
    }

    for (const deletedUserPermission of deletedUserPermissions) {
      const before = userPermissionsToDelete.find(
        (p) => p.id === deletedUserPermission.id,
      )

      // Note: this is technically impossible because we're executing
      // inside a tx and we have checked previously that the user permission existed
      if (!before) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "Something went wrong while attempting to move your resource, please try again later",
        })
      }

      await logPermissionEvent(tx, {
        eventType: AuditLogEvent.PermissionDelete,
        by: { id: byUserId },
        delta: { before, after: deletedUserPermission },
        siteId,
      })
    }
  })
}

interface UpdateUserDetailsProps {
  userId: User["id"]
  name?: string
  phone?: string
  jobFunctions?: JobFunction[]
  designation?: string
}

export const updateUserDetails = async ({
  userId,
  name,
  phone,
  jobFunctions,
  designation,
}: UpdateUserDetailsProps) => {
  const user = await db
    .selectFrom("User")
    .where("id", "=", userId)
    .selectAll()
    .executeTakeFirstOrThrow()

  return await db.transaction().execute(async (tx) => {
    const updatedUser = await tx
      .updateTable("User")
      .where("id", "=", user.id)
      // Every save counts as the user confirming their details
      .set({
        name,
        phone,
        jobFunctions,
        designation,
        detailsConfirmedAt: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow()

    await logUserEvent(tx, {
      eventType: AuditLogEvent.UserUpdate,
      by: { id: user.id },
      delta: { before: user, after: updatedUser },
    })

    return updatedUser
  })
}
