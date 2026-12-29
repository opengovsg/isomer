import { TRPCError } from "@trpc/server"
import { pick } from "lodash-es"
import { SINGPASS_DISABLED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import {
  sendInvitation,
  sendMainPocNominationEmail,
} from "~/features/mail/service"
import { canResendInviteToUser } from "~/features/users/utils"
import {
  getIsSingpassEnabled,
  IS_SITE_CONTACTS_ENABLED_FEATURE_KEY,
} from "~/lib/growthbook"
import {
  countUsersInputSchema,
  countUsersOutputSchema,
  createUserInputSchema,
  createUserOutputSchema,
  deleteUserInputSchema,
  deleteUserOutputSchema,
  getUserInputSchema,
  getUserOutputSchema,
  hasMainPocInputSchema,
  hasMainPocOutputSchema,
  isIsomerAdminInputSchema,
  isIsomerAdminOutputSchema,
  listUsersInputSchema,
  listUsersOutputSchema,
  resendInviteInputSchema,
  resendInviteOutputSchema,
  setMainPocInputSchema,
  setMainPocOutputSchema,
  updateUserDetailsInputSchema,
  updateUserDetailsOutputSchema,
  updateUserInputSchema,
  updateUserOutputSchema,
} from "~/schemas/user"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

import { protectedProcedure, router } from "../../trpc"
import { db, RoleType } from "../database"
import {
  getResourcePermission,
  isActiveIsomerAdmin,
  updateUserMainPoc,
  updateUserSitewidePermission,
  validatePermissionsForManagingUsers,
} from "../permissions/permissions.service"
import { getSiteNameAndCodeBuildId } from "../site/site.service"
import {
  createUserWithPermission,
  deleteUserPermission,
  getUsersQuery,
  hasMainPoc,
  updateUserDetails,
} from "./user.service"

const throwSingpassDisabledError = () => {
  throw new TRPCError({
    code: "FORBIDDEN",
    message: SINGPASS_DISABLED_ERROR_MESSAGE,
  })
}

export const userRouter = router({
  create: protectedProcedure
    .input(createUserInputSchema)
    .output(createUserOutputSchema)
    // Arbitrary limit to prevent invite email abuse; tune if legitimate usage is blocked
    .meta({ rateLimitOptions: { max: 10, windowMs: 60 * 1000 } })
    .mutation(async ({ ctx, input: { siteId, users } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "manage",
      })

      const isSingpassEnabled = getIsSingpassEnabled({
        gb: ctx.gb,
      })
      if (!isSingpassEnabled) {
        throwSingpassDisabledError()
      }

      const possibleActor = await db
        .selectFrom("User")
        .where("id", "=", ctx.user.id)
        .selectAll()
        .executeTakeFirstOrThrow(
          () =>
            new TRPCError({
              code: "NOT_FOUND",
              message: "User not found",
            }),
        )
      const actorName = possibleActor.name || possibleActor.email

      const createdUsers = await db.transaction().execute(async (tx) => {
        return await Promise.all(
          users.map(async (user) => {
            const { user: createdUser, resourcePermission } =
              await createUserWithPermission({
                ...user,
                email: user.email.toLowerCase(),
                siteId,
                byUserId: ctx.user.id,
                tx,
              })
            return {
              id: createdUser.id,
              email: createdUser.email,
              role: resourcePermission.role,
            }
          }),
        )
      })

      // Send welcome email to users
      const { name: siteName } = await getSiteNameAndCodeBuildId(siteId)
      await Promise.all(
        createdUsers.map((createdUser) =>
          sendInvitation({
            isSingpassEnabled,
            inviterName: actorName,
            recipientEmail: createdUser.email,
            siteName,
            role: createdUser.role,
          }),
        ),
      )

      return createdUsers
    }),

  delete: protectedProcedure
    .input(deleteUserInputSchema)
    .output(deleteUserOutputSchema)
    .mutation(async ({ ctx, input: { siteId, userId } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "manage",
      })

      const isSingpassEnabled = getIsSingpassEnabled({
        gb: ctx.gb,
      })
      if (!isSingpassEnabled) {
        throwSingpassDisabledError()
      }

      if (userId === ctx.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You cannot delete your own account",
        })
      }

      const userToDeletePermissionsFrom = await db
        .selectFrom("User")
        .where("id", "=", userId)
        .where("deletedAt", "is", null)
        .selectAll()
        .executeTakeFirst()

      if (!userToDeletePermissionsFrom) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        })
      }

      const isRequestingUserIsomerAdmin = await isActiveIsomerAdmin(ctx.user.id)
      const isUserToDeleteIsomerAdmin = await isActiveIsomerAdmin(
        userToDeletePermissionsFrom.id,
      )
      if (!isRequestingUserIsomerAdmin && isUserToDeleteIsomerAdmin) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have permission to delete this user",
        })
      }

      await deleteUserPermission({
        byUserId: ctx.user.id,
        userId,
        siteId,
      })

      return {
        id: userToDeletePermissionsFrom.id,
        email: userToDeletePermissionsFrom.email,
      }
    }),

  getUser: protectedProcedure
    .input(getUserInputSchema)
    .output(getUserOutputSchema)
    .query(async ({ ctx, input: { siteId, userId } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "read",
      })

      const result = await getUsersQuery({ siteId, adminType: "agency" })
        .where("ActiveUser.id", "=", userId)
        .select((eb) => [
          "ActiveUser.id",
          "ActiveUser.email",
          "ActiveUser.name",
          "ActiveUser.createdAt",
          "ActiveUser.lastLoginAt",
          // Agency users always have an explicit ResourcePermission row (enforced
          // by the query filter), so role is guaranteed non-null here.
          eb
            .ref("ActiveResourcePermission.role")
            .$castTo<RoleType>()
            .as("role"),
        ])
        .executeTakeFirst()

      if (!result) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        })
      }

      return result
    }),

  list: protectedProcedure
    .input(listUsersInputSchema)
    .output(listUsersOutputSchema)
    .query(async ({ ctx, input }) => {
      const { siteId, adminType, orderBy, offset, limit } = input

      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "read",
      })

      // Phone numbers are PII, so only core Isomer admins may see them
      const canViewPhone = await isActiveIsomerAdmin(ctx.user.id, [
        IsomerAdminRole.Core,
      ])

      return getUsersQuery({ siteId, adminType })
        .$if(orderBy === "role", (qb) =>
          // RoleType is declared Admin, Editor, Publisher, so Admins come first
          qb.orderBy("ActiveResourcePermission.role", "asc"),
        )
        .orderBy("ActiveUser.email", "asc")
        .select((eb) => [
          "ActiveUser.id",
          "ActiveUser.email",
          "ActiveUser.name",
          "ActiveUser.lastLoginAt",
          "ActiveUser.createdAt",
          "ActiveUser.jobFunctions",
          "ActiveUser.designation",
          // Isomer admins are never main POCs, even with a flagged permission
          (adminType === "isomer"
            ? eb.lit(false)
            : eb.fn.coalesce(
                eb.ref("ActiveResourcePermission.isMainPoc"),
                eb.val(false),
              )
          ).as("isMainPoc"),
          // Isomer admins always have an effective Admin role regardless of
          // any explicit ResourcePermission entry; agency users use coalesce
          // to fall back to Admin only when no explicit role exists.
          (adminType === "isomer"
            ? eb.val(RoleType.Admin)
            : eb.fn.coalesce(
                eb.ref("ActiveResourcePermission.role"),
                eb.val(RoleType.Admin),
              )
          ).as("role"),
        ])
        .$if(canViewPhone, (qb) => qb.select("ActiveUser.phone"))
        .limit(limit)
        .offset(offset)
        .execute()
    }),

  count: protectedProcedure
    .input(countUsersInputSchema)
    .output(countUsersOutputSchema)
    .query(async ({ ctx, input: { siteId, adminType } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "read",
      })

      const result = await getUsersQuery({ siteId, adminType })
        .select((eb) => [eb.fn.countAll().as("count")])
        .executeTakeFirstOrThrow()

      return Number(result.count)
    }),

  update: protectedProcedure
    .input(updateUserInputSchema)
    .output(updateUserOutputSchema)
    .mutation(async ({ ctx, input: { siteId, userId, role } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "manage",
      })

      const isSingpassEnabled = getIsSingpassEnabled({
        gb: ctx.gb,
      })
      if (!isSingpassEnabled) {
        throwSingpassDisabledError()
      }

      if (userId === ctx.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You cannot update your own role",
        })
      }

      const user = await db
        .selectFrom("User")
        .where("id", "=", userId)
        .where("deletedAt", "is", null)
        .selectAll()
        .executeTakeFirst()

      if (!user) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        })
      }

      const updatedUserPermission = await updateUserSitewidePermission({
        byUserId: ctx.user.id,
        userId,
        siteId,
        role,
      })

      return pick(updatedUserPermission, ["id", "userId", "siteId", "role"])
    }),

  updateDetails: protectedProcedure
    .input(updateUserDetailsInputSchema)
    .output(updateUserDetailsOutputSchema)
    .mutation(async ({ ctx, input }) => {
      // We don't have to check if the user is admin here
      // because we only allow users to update their own details
      // They should be able to update their own details even without any resource permissions
      const updatedUser = await updateUserDetails({
        userId: ctx.user.id,
        ...input,
      })

      return pick(updatedUser, ["name", "phone"])
    }),

  setMainPoc: protectedProcedure
    .meta({ rateLimitOptions: { max: 10, windowMs: 60 * 1000 } })
    .input(setMainPocInputSchema)
    .output(setMainPocOutputSchema)
    .mutation(async ({ ctx, input: { siteId, userId, isMainPoc } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "manage",
      })

      const isSingpassEnabled = getIsSingpassEnabled({
        gb: ctx.gb,
      })
      if (!isSingpassEnabled) {
        throwSingpassDisabledError()
      }

      // Same eligibility as hasMainPoc, so every star counts towards it
      const user = await getUsersQuery({ siteId, adminType: "agency" })
        .where("ActiveUser.id", "=", userId)
        .select("ActiveUser.email")
        .executeTakeFirst()

      if (!user) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        })
      }

      const { before, after } = await updateUserMainPoc({
        byUserId: ctx.user.id,
        userId,
        siteId,
        isMainPoc,
      })

      const result = pick(after, ["userId", "isMainPoc"])

      // Only a star added by someone else is news to the user
      const isNomination =
        !before.isMainPoc && after.isMainPoc && userId !== ctx.user.id
      if (!isNomination) {
        return result
      }

      // The request-scoped instance has no attributes until we set them
      await ctx.gb.setAttributes({ email: ctx.user.email })
      if (!ctx.gb.isOn(IS_SITE_CONTACTS_ENABLED_FEATURE_KEY)) {
        return result
      }

      try {
        const { name: siteName } = await getSiteNameAndCodeBuildId(siteId)
        await sendMainPocNominationEmail({
          recipientEmail: user.email,
          nominatorName: ctx.user.name,
          nominatorEmail: ctx.user.email,
          siteName,
        })
      } catch (error) {
        // The star is already saved, so a failed email must not fail the request
        ctx.logger.error(
          { siteId, userId, error },
          "Failed to send main POC nomination email",
        )
      }

      return result
    }),

  hasMainPoc: protectedProcedure
    .input(hasMainPocInputSchema)
    .output(hasMainPocOutputSchema)
    .query(async ({ ctx, input: { siteId } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "read",
      })

      return hasMainPoc(siteId)
    }),

  isIsomerAdmin: protectedProcedure
    .input(isIsomerAdminInputSchema)
    .output(isIsomerAdminOutputSchema)
    .query(async ({ ctx, input: { roles } }) => {
      return isActiveIsomerAdmin(ctx.user.id, roles)
    }),

  resendInvite: protectedProcedure
    .input(resendInviteInputSchema)
    .output(resendInviteOutputSchema)
    // Arbitrary limit to prevent invite email abuse; tune if legitimate usage is blocked
    .meta({ rateLimitOptions: { max: 10, windowMs: 60 * 1000 } })
    .mutation(async ({ ctx, input: { siteId, userId } }) => {
      await validatePermissionsForManagingUsers({
        siteId,
        userId: ctx.user.id,
        action: "manage",
      })

      const isSingpassEnabled = getIsSingpassEnabled({
        gb: ctx.gb,
      })
      if (!isSingpassEnabled) {
        throwSingpassDisabledError()
      }

      const possibleActor = await db
        .selectFrom("User")
        .where("id", "=", ctx.user.id)
        .selectAll()
        .executeTakeFirstOrThrow(
          () =>
            new TRPCError({
              code: "NOT_FOUND",
              message: "User not found",
            }),
        )
      const actorName = possibleActor.name || possibleActor.email

      const user = await db
        .selectFrom("User")
        .where("id", "=", userId)
        .selectAll()
        .executeTakeFirst()

      if (!user) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        })
      }

      if (
        !canResendInviteToUser({
          createdAt: user.createdAt,
          lastLoginAt: user.lastLoginAt,
        })
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "User has already logged in",
        })
      }

      // Defensive programming to check if the user has permissions to receive invite
      const userPermission = await getResourcePermission({
        userId: user.id,
        siteId,
      })
      if (userPermission.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "User has no permissions",
        })
      }

      // Send invite
      const { name: siteName } = await getSiteNameAndCodeBuildId(siteId)
      await sendInvitation({
        isSingpassEnabled,
        inviterName: actorName,
        recipientEmail: user.email,
        siteName,
        role: userPermission[0]?.role ?? RoleType.Editor,
      })

      return pick(user, ["email"])
    }),
})
