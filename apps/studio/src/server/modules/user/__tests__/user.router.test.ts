import type { MockInstance } from "vitest"
import { TRPCError } from "@trpc/server"
import { omit } from "lodash-es"
import { resetTables } from "tests/integration/helpers/db"
import {
  applyAuthedSession,
  applySession,
  createMockRequest,
} from "tests/integration/helpers/iron-session"
import {
  setupAdminPermissions,
  setupEditorPermissions,
  setupIsomerAdmin,
  setupPublisherPermissions,
  setupSite,
  setupUser,
  setUpWhitelist,
} from "tests/integration/helpers/seed"
import {
  MOCK_STORY_DATE,
  MOCK_TEST_PHONE,
  MOCK_TEST_USER_NAME,
} from "tests/msw/constants"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import {
  OTP_NOT_REQUESTED_ERROR_MESSAGE,
  OTP_SEND_FAILED_ERROR_MESSAGE,
  PHONE_CHANGE_SINGPASS_DISABLED_ERROR_MESSAGE,
} from "~/constants/customErrorMessage"
import * as growthbookLib from "~/lib/growthbook"
import * as smsLib from "~/lib/sms"
import { db, jsonb, RoleType } from "~/server/modules/database"
import { createCallerFactory } from "~/server/trpc"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

import { userRouter } from "../user.router"
import { isomerAdminsCount, setupIsomerAdmins } from "./utils"

const createCaller = createCallerFactory(userRouter)

describe("user.router", () => {
  const TEST_EMAIL = "test@open.gov.sg"

  let caller: ReturnType<typeof createCaller>
  let session: Awaited<ReturnType<typeof applyAuthedSession>>
  let siteId: number

  beforeAll(async () => {
    await setUpWhitelist({ email: TEST_EMAIL })
  })

  beforeEach(async () => {
    await resetTables("User", "Site", "ResourcePermission", "AuditLog")

    const { site } = await setupSite()
    siteId = site.id
    session = await applyAuthedSession()
    caller = createCaller(createMockRequest(session))
  })

  describe("create", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.create({
        siteId,
        users: [{ email: TEST_EMAIL }],
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if user is not admin of the site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const { site: newSite } = await setupSite()

      // Act
      const result = caller.create({
        siteId: newSite.id,
        users: [{ email: TEST_EMAIL }],
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw error if email is invalid", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.create({
        siteId,
        users: [{ email: "not-an-email" }],
      })

      // Assert
      await expect(result).rejects.toThrow()

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should create user if user already exists but has non-null deletedAt", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: true })

      // Act
      const roleToCreate = RoleType.Editor
      const createdUsers = await caller.create({
        siteId,
        users: [{ email: user.email, role: roleToCreate }],
      })

      // Assert
      expect(createdUsers).toHaveLength(1)
      const createdUser = createdUsers[0]
      expect(createdUser).toEqual(
        expect.objectContaining({
          email: TEST_EMAIL,
          id: expect.any(String),
        }),
      )

      // Assert: Verify user in database
      const dbUserResult = await db
        .selectFrom("User")
        .where("email", "=", TEST_EMAIL)
        .selectAll()
        .execute()
      expect(dbUserResult).toHaveLength(2) // original + newly created record
      expect(dbUserResult).toEqual([
        expect.objectContaining({
          email: TEST_EMAIL,
          id: user.id, // original record
          deletedAt: expect.any(Date),
        }),
        expect.objectContaining({
          email: TEST_EMAIL,
          id: expect.any(String),
          deletedAt: null,
        }),
      ])

      // Assert: Verify permissions in database
      const resourcePermissions = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", createdUser?.id ?? "")
        .where("siteId", "=", siteId)
        .selectAll()
        .execute()
      expect(resourcePermissions).toHaveLength(1)
      expect(resourcePermissions).toEqual([
        expect.objectContaining({
          userId: expect.any(String),
          siteId,
          role: roleToCreate,
        }),
      ])

      // Assert DB - audit logs (user)
      const userAuditEntry = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserCreate")
        .selectAll()
        .execute()
      expect(userAuditEntry).toHaveLength(1)
      expect(userAuditEntry[0]).toMatchObject({
        eventType: "UserCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            id: createdUser?.id,
            email: TEST_EMAIL,
          }),
        }),
      })

      // Assert DB - audit logs (permission)
      const permissionAuditEntry = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(permissionAuditEntry).toHaveLength(1)
      expect(permissionAuditEntry[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining(
            omit(resourcePermissions[0], ["createdAt", "updatedAt"]),
          ),
        }),
      })
    })

    it("should throw error if both user and permission already exists", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupAdminPermissions({ userId: user.id, siteId })

      // Act
      const result = caller.create({
        siteId,
        users: [{ email: TEST_EMAIL }],
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "CONFLICT",
          message: "User already has permission for this site",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if creating a non-whitelisted non-gov.sg email with any role", async () => {
      // Arrange
      const nonGovSgEmail = "test@coolvendor.com"
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.create({
        siteId,
        users: [{ email: nonGovSgEmail, role: RoleType.Editor }],
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message: "There are non-gov.sg domains that need to be whitelisted.",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if assigning a non-whitelisted non-gov.sg email with admin role", async () => {
      // Arrange
      const nonGovSgEmail = "test@coolvendor.com"
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.create({
        siteId,
        users: [{ email: nonGovSgEmail, role: RoleType.Admin }],
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message: "There are non-gov.sg domains that need to be whitelisted.",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should create a temporarily (vendor) whitelisted non-gov.sg email with admin role", async () => {
      // Arrange
      const nonGovSgEmail = "test-vendor-whitelisted@coolvendor.com"
      const oneYearFromNow = new Date()
      oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1)
      await setupAdminPermissions({ userId: session.userId, siteId })
      await setUpWhitelist({ email: nonGovSgEmail, expiry: oneYearFromNow })

      // Act
      const result = await caller.create({
        siteId,
        users: [{ email: nonGovSgEmail, role: RoleType.Admin }],
      })

      // Assert
      expect(result).toEqual(expect.anything())
    })

    it("should create a whitelisted non-gov.sg email with admin role", async () => {
      // Arrange
      const nonGovSgEmail = "test@coolvendor.com"
      await setupAdminPermissions({ userId: session.userId, siteId })
      await setUpWhitelist({ email: nonGovSgEmail })

      // Act
      const result = await caller.create({
        siteId,
        users: [{ email: nonGovSgEmail, role: RoleType.Admin }],
      })

      // Assert
      expect(result).toEqual(expect.anything())
    })

    it("should create a whitelisted non-gov.sg email with non-admin role", async () => {
      // Arrange
      const nonGovSgEmail = "test@coolvendor.com"
      const role = RoleType.Editor
      await setupAdminPermissions({ userId: session.userId, siteId })
      await setUpWhitelist({ email: nonGovSgEmail })

      // Act
      const result = await caller.create({
        siteId,
        users: [{ email: nonGovSgEmail, role }],
      })

      // Assert
      expect(result).toEqual(expect.anything())

      // Assert DB - audit logs (user)
      const userAuditEntry = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserCreate")
        .selectAll()
        .execute()
      expect(userAuditEntry).toHaveLength(1)
      expect(userAuditEntry[0]).toMatchObject({
        eventType: "UserCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            id: result[0]?.id,
            email: nonGovSgEmail,
          }),
        }),
      })

      // Assert DB - audit logs (permission)
      const permissionAuditEntry = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(permissionAuditEntry).toHaveLength(1)
      expect(permissionAuditEntry[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            userId: result[0]?.id,
            siteId,
            role,
          }),
        }),
      })
    })

    it("should create user permissions successfully if user already exists but permissions do not exist", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })

      // Act
      const result = await caller.create({
        siteId,
        users: [{ email: TEST_EMAIL }],
      })

      // Assert
      expect(result).toHaveLength(1)
      const createdUser = result[0]
      expect(createdUser).toEqual(
        expect.objectContaining({
          email: TEST_EMAIL,
          id: expect.any(String),
        }),
      )

      // Assert: No new user was created
      const dbUserResult = await db
        .selectFrom("User")
        .where("email", "=", TEST_EMAIL)
        .selectAll()
        .execute()
      expect(dbUserResult).toHaveLength(1)

      // Assert: Verify permissions in database
      const resourcePermissions = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", user.id)
        .where("siteId", "=", siteId)
        .selectAll()
        .execute()
      expect(resourcePermissions).toHaveLength(1)
      expect(resourcePermissions).toEqual([
        expect.objectContaining({
          userId: createdUser?.id,
          siteId,
          role: RoleType.Editor,
        }),
      ])

      // Assert: Verify audit logs (user)
      // should not create audit log for user create as user already exists
      const userAuditEntries = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserCreate")
        .selectAll()
        .execute()
      expect(userAuditEntries).toHaveLength(0)

      // Assert: Verify audit logs (permission)
      const permissionAuditEntry = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(permissionAuditEntry).toHaveLength(1)
      expect(permissionAuditEntry[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining(
            omit(resourcePermissions[0], ["createdAt", "updatedAt"]),
          ),
        }),
      })
    })

    it("should create both user and permissions successfully if user is admin", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const createdUsers = await caller.create({
        siteId,
        users: [{ email: TEST_EMAIL }],
      })

      // Assert
      expect(createdUsers).toHaveLength(1)
      const createdUser = createdUsers[0]
      expect(createdUser).toEqual(
        expect.objectContaining({
          email: TEST_EMAIL,
          id: expect.any(String),
        }),
      )

      // Assert: Verify user in database
      const user = await db
        .selectFrom("User")
        .where("email", "=", TEST_EMAIL)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(user).toMatchObject({
        email: TEST_EMAIL,
        id: createdUser?.id,
        deletedAt: null,
      })

      // Assert: Verify permissions in database
      const resourcePermissions = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", user.id)
        .where("siteId", "=", siteId)
        .selectAll()
        .execute()
      expect(resourcePermissions).toHaveLength(1)
      expect(resourcePermissions).toEqual([
        expect.objectContaining({
          userId: createdUser?.id,
          siteId,
        }),
      ])

      // Assert: Verify audit logs (user)
      const userAuditEntries = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserCreate")
        .selectAll()
        .execute()
      expect(userAuditEntries).toHaveLength(1)
      expect(userAuditEntries[0]).toMatchObject({
        eventType: "UserCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            id: createdUser?.id,
            email: TEST_EMAIL,
          }),
        }),
      })

      // Assert: Verify audit logs (permission)
      const permissionAuditEntry = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(permissionAuditEntry).toHaveLength(1)
      expect(permissionAuditEntry[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining(
            omit(resourcePermissions[0], ["createdAt", "updatedAt"]),
          ),
        }),
      })
    })

    // Skip for now as we aren't working on multiple users creation yet
    it.skip("should create multiple users successfully if user is admin", async () => {})
    it.skip("should not create any users if one of the emails is invalid", async () => {})
  })

  describe("delete", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.delete({
        siteId,
        userId: "test-user-id",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if user is not admin of the site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const { site: newSite } = await setupSite()
      const newUser = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })

      // Act
      const result = caller.delete({
        siteId: newSite.id,
        userId: newUser.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user does not exist", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.delete({
        siteId,
        userId: "non-existent-id",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user exist but the permissions do not exist", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })

      // Act
      const result = caller.delete({ siteId, userId: user.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User permissions not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user to delete is not from the same site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const { site: newSite } = await setupSite()
      const newUser = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })
      await setupAdminPermissions({ userId: newUser.id, siteId: newSite.id })

      // Act
      const result = caller.delete({
        siteId,
        userId: newUser.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User permissions not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if user tries to delete their own account", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.delete({
        siteId,
        userId: session.userId!,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message: "You cannot delete your own account",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if non-isomer admins try to delete isomer admins", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const isomerAdmin = await setupUser({
        email: "testisomeradmin@open.gov.sg",
        isDeleted: false,
      })
      await setupAdminPermissions({ userId: isomerAdmin.id, siteId })
      await db
        .insertInto("IsomerAdmin")
        .values({
          userId: isomerAdmin.id,
          role: IsomerAdminRole.Core,
          expiry: null,
        })
        .execute()

      // Act
      const result = caller.delete({ siteId, userId: isomerAdmin.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message: "You do not have permission to delete this user",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should soft delete an existing user's permissions successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToDelete = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })
      await setupEditorPermissions({ userId: userToDelete.id, siteId })

      // Act
      const result = await caller.delete({
        siteId,
        userId: userToDelete.id,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          id: userToDelete.id,
          email: userToDelete.email,
        }),
      )

      // Verify in database
      const deletedUserPermissions = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToDelete.id)
        .where("siteId", "=", siteId)
        .select("deletedAt")
        .execute()
      expect(deletedUserPermissions).toHaveLength(1) // ensure it's not hard deleted
      expect(deletedUserPermissions[0]?.deletedAt).not.toBeNull()

      // Assert DB - audit logs (user)
      // Should not have any audit logs as user is not being deleted
      const auditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserDelete")
        .selectAll()
        .execute()
      expect(auditLogs).toHaveLength(0)

      // Assert DB - audit logs (permissions)
      const permissionsAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionDelete")
        .selectAll()
        .execute()
      expect(permissionsAuditLogs).toHaveLength(1)
      expect(permissionsAuditLogs[0]).toMatchObject({
        eventType: "PermissionDelete",
        delta: expect.objectContaining({
          before: expect.objectContaining({
            ...omit(deletedUserPermissions[0], [
              "createdAt",
              "updatedAt",
              "deletedAt",
            ]),
            deletedAt: null,
          }),
          after: expect.objectContaining({
            ...omit(deletedUserPermissions[0], [
              "createdAt",
              "updatedAt",
              "deletedAt",
            ]),
            deletedAt: expect.anything(),
          }),
        }),
      })
    })

    // User might have permissions to multiple sites
    // We should only soft delete the permissions for the site that the user is being deleted from
    it("should soft delete a user's permissions and not their account", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToDelete = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })
      await setupEditorPermissions({ userId: userToDelete.id, siteId })

      // Act
      const result = await caller.delete({
        siteId,
        userId: userToDelete.id,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          id: userToDelete.id,
          email: userToDelete.email,
        }),
      )

      // Verify in database
      const dbUsers = await db
        .selectFrom("User")
        .where("id", "=", userToDelete.id)
        .select("deletedAt")
        .execute()
      expect(dbUsers).toHaveLength(1)
      expect(dbUsers[0]?.deletedAt).toBeNull()

      // Assert DB - audit logs (user)
      // Should not have any audit logs as user is not being deleted
      const auditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserDelete")
        .selectAll()
        .execute()
      expect(auditLogs).toHaveLength(0)

      // Assert DB - audit logs (permissions)
      const deletedUserPermission = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToDelete.id)
        .where("siteId", "=", siteId)
        .select("deletedAt")
        .executeTakeFirst()
      const permissionsAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionDelete")
        .selectAll()
        .execute()
      expect(permissionsAuditLogs).toHaveLength(1)
      expect(permissionsAuditLogs[0]).toMatchObject({
        eventType: "PermissionDelete",
        delta: expect.objectContaining({
          before: expect.objectContaining({
            ...omit(deletedUserPermission, [
              "createdAt",
              "updatedAt",
              "deletedAt",
            ]),
            deletedAt: null,
          }),
          after: expect.objectContaining({
            ...omit(deletedUserPermission, [
              "createdAt",
              "updatedAt",
              "deletedAt",
            ]),
            deletedAt: expect.anything(),
          }),
        }),
      })
    })
  })

  describe("getUser", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getUser({
        siteId,
        userId: "test-user-id",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have any permissions to the site", async () => {
      // Act
      const result = caller.getUser({
        siteId,
        userId: "test-user-id",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should throw 404 if user does not exist", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.getUser({
        siteId,
        userId: "non-existent-id",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )
    })

    it("should throw 404 if user exists but has no permissions for the site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const { site: newSite } = await setupSite()
      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupEditorPermissions({ userId: user.id, siteId: newSite.id })

      // Act
      const result = caller.getUser({
        siteId,
        userId: user.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )
    })

    it("should not return user if all their permissions are deleted", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupEditorPermissions({ userId: user.id, siteId, isDeleted: true })

      // Act
      const result = caller.getUser({
        siteId,
        userId: user.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )
    })

    it("should return user with their last login date", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupEditorPermissions({ userId: user.id, siteId })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ lastLoginAt: MOCK_STORY_DATE })
        .execute()

      // Act
      const result = await caller.getUser({
        siteId,
        userId: user.id,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          id: user.id,
          email: TEST_EMAIL,
          lastLoginAt: MOCK_STORY_DATE,
        }),
      )
    })
  })

  describe("list", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.list({ siteId })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have any permissions to the site", async () => {
      // Act
      const result = caller.list({ siteId })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should not return users with deletedAt set", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: true })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(1) // only the current admin user
      expect(result).not.toContain(
        expect.objectContaining({
          id: user.id,
        }),
      )
    })

    it("should not return users with all permissions deleted", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupAdminPermissions({
        userId: user.id,
        siteId,
        isDeleted: true,
        useCurrentTime: true,
      })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(1) // only the current admin user
      expect(result).not.toContain(
        expect.objectContaining({
          id: user.id,
        }),
      )
    })

    it("should return users with at least one non-deleted permission", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupEditorPermissions({
        userId: user.id,
        siteId,
        isDeleted: true, // assuming previously soft deleted
      })
      await setupEditorPermissions({
        userId: user.id,
        siteId,
        isDeleted: false, // assuming being granted new permissions
      })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(2)
      expect(result).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: user.id,
          }),
        ]),
      )
    })

    it("should return array with self when no other users exist", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(1) // only the current admin user
      expect(result).toEqual([
        expect.objectContaining({
          id: session.userId,
          name: MOCK_TEST_USER_NAME,
          lastLoginAt: null,
        }),
      ])
    })

    it("should return users with their last login date", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await db
        .updateTable("User")
        .where("id", "=", session.userId!)
        .set({ lastLoginAt: MOCK_STORY_DATE })
        .execute()

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toEqual([
        expect.objectContaining({
          id: session.userId,
          lastLoginAt: MOCK_STORY_DATE,
        }),
      ])
    })

    it("should not return isomer admins if adminType is not set", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await setupIsomerAdmins({ siteId })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(1) // only the current admin user
      expect(result).not.toContain(
        expect.objectContaining({
          id: session.userId,
          role: RoleType.Admin,
        }),
      )
    })

    it("should not return isomer admins if adminType is set to agency", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await setupIsomerAdmins({ siteId })

      // Act
      const result = await caller.list({ siteId, adminType: "agency" })

      // Assert
      expect(result).toHaveLength(1) // only the current admin user
      expect(result).not.toContain(
        expect.objectContaining({
          id: session.userId,
          role: RoleType.Admin,
        }),
      )
    })

    it("should only return isomer admins if adminType is set as isomer", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await setupIsomerAdmins({ siteId })

      // Act
      const result = await caller.list({ siteId, adminType: "isomer" })

      // Assert
      expect(result).toHaveLength(Math.min(isomerAdminsCount, 10))
      expect(result).not.toContain(
        expect.objectContaining({
          id: session.userId,
          role: RoleType.Admin,
        }),
      )
    })

    it("should return phone numbers if requester is a core isomer admin", async () => {
      // Arrange
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })
      const user = await setupUser({ email: TEST_EMAIL, phone: "91234567" })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toEqual([
        expect.objectContaining({ id: user.id, phone: "91234567" }),
      ])
    })

    it("should not return phone numbers if requester is not a core isomer admin", async () => {
      // Arrange
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Migrator,
      })
      const user = await setupUser({ email: TEST_EMAIL, phone: "91234567" })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(1)
      expect(result[0]).not.toHaveProperty("phone")
    })

    it("should not return phone numbers if requester is not an isomer admin", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL, phone: "91234567" })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(2) // the current admin user and the editor
      for (const listedUser of result) {
        expect(listedUser).not.toHaveProperty("phone")
      }
    })

    it("should return paginated results (10 users per page)", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      for (let i = 0; i < 15; i++) {
        const editorUser = await setupUser({
          email: `editor.user.${i}@open.gov.sg`,
          isDeleted: false,
        })
        await setupEditorPermissions({ userId: editorUser.id, siteId })
      }

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(10)
    })

    it("should return paginated results (10 users per page) with offset", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      for (let i = 0; i < 15; i++) {
        const editorUser = await setupUser({
          email: `editor.user.${i}@open.gov.sg`,
          isDeleted: false,
        })
        await setupEditorPermissions({ userId: editorUser.id, siteId })
      }

      // Act
      const result = await caller.list({ siteId, offset: 10 })

      // Assert
      expect(result).toHaveLength(6)
    })

    it("should return users with emails in ascending alphabetical order", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      // Create users with emails in non-alphabetical order
      const userC = await setupUser({
        email: "charlie@example.gov.sg",
        isDeleted: false,
      })
      const userA = await setupUser({
        email: "alice@example.gov.sg",
        isDeleted: false,
      })
      const userB = await setupUser({
        email: "bob@example.gov.sg",
        isDeleted: false,
      })
      await Promise.all(
        [userA, userB, userC].map((user) =>
          setupEditorPermissions({ userId: user.id, siteId }),
        ),
      )

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toHaveLength(4) // current user + 3 new users
      expect(result.map((user) => user.email).slice(0, 3)).toEqual([
        "alice@example.gov.sg",
        "bob@example.gov.sg",
        "charlie@example.gov.sg",
      ])
    })
  })

  describe("count", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.count({ siteId })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have any permissions to the site", async () => {
      // Act
      const result = caller.count({ siteId })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should not return users with deletedAt set", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: true })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.count({ siteId })

      // Assert
      expect(result).toBe(1) // only the current admin user
    })

    it("should not return users with all permissions deleted", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupAdminPermissions({
        userId: user.id,
        siteId,
        isDeleted: true,
        useCurrentTime: true,
      })

      // Act
      const result = await caller.count({ siteId })

      // Assert
      expect(result).toBe(1) // only the current admin user
    })

    it("should return users with at least one non-deleted permission", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })
      await setupEditorPermissions({
        userId: user.id,
        siteId,
        isDeleted: true, // assuming previously soft deleted
      })
      await setupAdminPermissions({
        userId: user.id,
        siteId,
        isDeleted: false, // assuming being granted new permissions
      })
      // Act
      const result = await caller.count({ siteId })

      // Assert
      expect(result).toBe(2)
    })

    it("should return array with self when no other users exist", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      // Act
      const result = await caller.count({ siteId })

      // Assert
      expect(result).toBe(1) // only the current admin user
    })

    it("should not return isomer admins if adminType is not set", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await setupIsomerAdmins({ siteId })

      // Act
      const result = await caller.count({ siteId })

      // Assert
      expect(result).toBe(1) // only the current admin user
    })

    it("should not return isomer admins if adminType is set to agency", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await setupIsomerAdmins({ siteId })

      // Act
      const result = await caller.count({ siteId, adminType: "agency" })

      // Assert
      expect(result).toBe(1) // only the current admin user
    })

    it("should only return isomer admins if adminType is set as isomer", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      await setupIsomerAdmins({ siteId })

      // Act
      const result = await caller.count({ siteId, adminType: "isomer" })

      // Assert
      expect(result).toBe(isomerAdminsCount)
    })
  })

  describe("update", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.update({
        siteId,
        userId: "test-user-id",
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if user is not admin of the site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const { site: newSite } = await setupSite()

      // Act
      const result = caller.update({
        siteId: newSite.id,
        userId: "test-user-id",
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user does not exist", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.update({
        siteId,
        userId: "non-existent-id",
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user exist but the permissions do not exist", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: false })

      // Act
      const result = caller.update({
        siteId,
        userId: user.id,
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User permission not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user to update is not from the same site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const { site: newSite } = await setupSite()
      const newUser = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })
      await setupAdminPermissions({ userId: newUser.id, siteId: newSite.id })

      // Act
      const result = caller.update({
        siteId,
        userId: newUser.id,
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User permission not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user exists but only has non-null deletedAt", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({ email: TEST_EMAIL, isDeleted: true })

      // Act
      const result = caller.update({
        siteId,
        userId: user.id,
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 403 if user tries to update their own role", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.update({
        siteId,
        userId: session.userId!,
        role: RoleType.Editor,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message: "You cannot update your own role",
        }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    // Unlike createUserWithPermission, the update flow has never checked
    // whitelist status for any role, including Admin -- it only cares that
    // the caller has permission to manage users on the site. This means a
    // user whose whitelist entry later expires keeps whatever role they
    // already have, and if they're re-whitelisted (even temporarily), they
    // don't need to go through this check again to keep/regain that role.
    it("should update a non-whitelisted non-gov.sg email to admin role successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToUpdate = await setupUser({
        email: "test-not-whitelisted@coolvendor.com",
        isDeleted: false,
      })
      await setupEditorPermissions({ userId: userToUpdate.id, siteId })

      // Act
      const result = await caller.update({
        siteId,
        userId: userToUpdate.id,
        role: RoleType.Admin,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          siteId,
          userId: userToUpdate.id,
          role: RoleType.Admin,
        }),
      )
    })

    it("should update a whitelisted non-gov.sg email to admin role successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToUpdate = await setupUser({
        email: "test@coolvendor.com",
        isDeleted: false,
      })
      await setupEditorPermissions({ userId: userToUpdate.id, siteId })
      await setUpWhitelist({ email: userToUpdate.email })

      // Act
      const result = await caller.update({
        siteId,
        userId: userToUpdate.id,
        role: RoleType.Admin,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          siteId,
          userId: userToUpdate.id,
          role: RoleType.Admin,
        }),
      )
    })

    it("should update a temporarily (vendor) whitelisted non-gov.sg email to admin role successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToUpdate = await setupUser({
        email: "test-vendor-whitelisted@coolvendor.com",
        isDeleted: false,
      })
      await setupEditorPermissions({ userId: userToUpdate.id, siteId })
      const oneYearFromNow = new Date()
      oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1)
      await setUpWhitelist({
        email: userToUpdate.email,
        expiry: oneYearFromNow,
      })

      // Act
      const result = await caller.update({
        siteId,
        userId: userToUpdate.id,
        role: RoleType.Admin,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          siteId,
          userId: userToUpdate.id,
          role: RoleType.Admin,
        }),
      )
    })

    it("should update a non-gov.sg email with non-admin role successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToUpdate = await setupUser({
        email: "test@coolvendor.com",
        isDeleted: false,
      })
      const currentPermission = await setupEditorPermissions({
        userId: userToUpdate.id,
        siteId,
      })
      const newRole = RoleType.Publisher

      // Act
      const result = await caller.update({
        siteId,
        userId: userToUpdate.id,
        role: newRole,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          siteId,
          userId: userToUpdate.id,
          role: newRole,
        }),
      )

      // Verify in database
      const updatedUser = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToUpdate.id)
        .where("siteId", "=", siteId)
        .where("role", "=", newRole)
        .select("role")
        .executeTakeFirst()
      expect(updatedUser).not.toBeNull()

      // Assert DB - audit logs (soft-deleted permission)
      const deletedPermissionAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionDelete")
        .selectAll()
        .execute()
      expect(deletedPermissionAuditLogs).toHaveLength(1)
      expect(deletedPermissionAuditLogs[0]).toMatchObject({
        eventType: "PermissionDelete",
        delta: expect.objectContaining({
          before: expect.objectContaining({
            ...omit(currentPermission, ["createdAt", "updatedAt", "deletedAt"]),
            deletedAt: null,
          }),
          after: expect.objectContaining({
            ...omit(currentPermission, ["createdAt", "updatedAt", "deletedAt"]),
            deletedAt: expect.anything(),
          }),
        }),
      })

      // Assert DB - audit logs (new permission)
      const newPermission = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToUpdate.id)
        .where("siteId", "=", siteId)
        .where("role", "=", newRole)
        .selectAll()
        .executeTakeFirst()
      const newPermissionAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(newPermissionAuditLogs).toHaveLength(1)
      expect(newPermissionAuditLogs[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            ...omit(newPermission, ["createdAt", "updatedAt"]),
          }),
        }),
      })
    })

    it("should update a user's role successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToUpdate = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })
      const currentPermission = await setupEditorPermissions({
        userId: userToUpdate.id,
        siteId,
      })
      const newRole = RoleType.Admin

      // Act
      const result = await caller.update({
        siteId,
        userId: userToUpdate.id,
        role: newRole,
      })

      // Assert
      expect(result).toEqual(
        expect.objectContaining({
          siteId,
          userId: userToUpdate.id,
          role: newRole,
        }),
      )

      // Verify in database
      const updatedUser = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToUpdate.id)
        .where("siteId", "=", siteId)
        .where("resourceId", "is", null)
        .where("deletedAt", "is", null)
        .select("role")
        .executeTakeFirst()
      expect(updatedUser?.role).toBe(newRole)

      // Assert DB - audit logs (soft-deleted permission)
      const deletedPermissionAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionDelete")
        .selectAll()
        .execute()
      expect(deletedPermissionAuditLogs).toHaveLength(1)
      expect(deletedPermissionAuditLogs[0]).toMatchObject({
        eventType: "PermissionDelete",
        delta: expect.objectContaining({
          before: expect.objectContaining({
            ...omit(currentPermission, ["createdAt", "updatedAt", "deletedAt"]),
            deletedAt: null,
          }),
          after: expect.objectContaining({
            ...omit(currentPermission, ["createdAt", "updatedAt", "deletedAt"]),
            deletedAt: expect.anything(), // should be set to a new date
          }),
        }),
      })

      // Assert DB - audit logs (new permission)
      const newPermission = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToUpdate.id)
        .where("siteId", "=", siteId)
        .where("role", "=", newRole)
        .selectAll()
        .executeTakeFirst()
      const newPermissionAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(newPermissionAuditLogs).toHaveLength(1)
      expect(newPermissionAuditLogs[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            ...omit(newPermission, ["createdAt", "updatedAt"]),
          }),
        }),
      })
    })

    it("when updating a user's role, create a new permission for the user and update the old permission's deletedAt", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const userToUpdate = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
      })
      // If deletedAt is set, it should not be overwritten
      const originalDeletedPermission = await setupEditorPermissions({
        userId: userToUpdate.id,
        siteId,
      })
      const originalDeletedPermissionDeletedAt = new Date()
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", originalDeletedPermission.id)
        .set({ deletedAt: originalDeletedPermissionDeletedAt })
        .execute()
      // original active permission
      const originalPermission = await setupEditorPermissions({
        userId: userToUpdate.id,
        siteId,
      })
      const newRole = RoleType.Publisher

      // Act
      const result = await caller.update({
        siteId,
        userId: userToUpdate.id,
        role: newRole,
      })

      // Assert
      expect(result).toEqual({
        id: expect.not.stringContaining(originalPermission.id),
        siteId,
        userId: userToUpdate.id,
        role: newRole,
      })

      // Assert: Verify in DB
      const userPermissions = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", userToUpdate.id)
        .where("siteId", "=", siteId)
        .selectAll()
        .execute()
      expect(userPermissions).toHaveLength(3) // 1 old (deleted) + 1 old (active) + 1 new
      expect(userPermissions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: originalDeletedPermission.id,
            role: RoleType.Editor,
            deletedAt: originalDeletedPermissionDeletedAt,
          }),
          expect.objectContaining({
            id: originalPermission.id,
            role: RoleType.Editor,
            deletedAt: expect.any(Date),
          }),
          expect.objectContaining({
            id: result.id,
            role: RoleType.Publisher,
            deletedAt: null,
          }),
        ]),
      )

      // Assert DB - audit logs (soft-deleted permission)
      const deletedPermissionAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionDelete")
        .selectAll()
        .execute()
      expect(deletedPermissionAuditLogs).toHaveLength(1)
      expect(deletedPermissionAuditLogs[0]).toMatchObject({
        eventType: "PermissionDelete",
        delta: expect.objectContaining({
          before: expect.objectContaining({
            ...omit(originalPermission, [
              "createdAt",
              "updatedAt",
              "deletedAt",
            ]),
            deletedAt: null,
          }),
          after: expect.objectContaining({
            ...omit(originalPermission, [
              "createdAt",
              "updatedAt",
              "deletedAt",
            ]),
            deletedAt: expect.anything(), // should be set to a new date
          }),
        }),
      })

      // Assert DB - audit logs (new permission)
      const createdPermissionAuditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "PermissionCreate")
        .selectAll()
        .execute()
      expect(createdPermissionAuditLogs).toHaveLength(1)
      expect(createdPermissionAuditLogs[0]).toMatchObject({
        eventType: "PermissionCreate",
        delta: expect.objectContaining({
          before: null,
          after: expect.objectContaining({
            ...omit(
              userPermissions.find((p) => p.deletedAt === null),
              ["createdAt", "updatedAt"],
            ),
          }),
        }),
      })
    })
  })

  describe("updateDetails", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.updateDetails({ name: "Test User" })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    const emptyNames = ["", " ", "  "]
    for (const emptyName of emptyNames) {
      it(`should throw error if name is empty: ${emptyName}`, async () => {
        // Act / Assert
        await expect(caller.updateDetails({ name: emptyName })).rejects.toThrow(
          "Name is required",
        )
        const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
        expect(auditLogs).toHaveLength(0)
      })
    }

    it("should trim the name and leave the phone unchanged", async () => {
      // Act
      const result = await caller.updateDetails({ name: "  John Doe  " })

      // Assert
      expect(result).toEqual({ name: "John Doe", phone: MOCK_TEST_PHONE })
      const updatedUser = await db
        .selectFrom("User")
        .where("id", "=", session.userId!)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(updatedUser).toMatchObject(result)
      const auditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserUpdate")
        .selectAll()
        .execute()
      expect(auditLogs).toHaveLength(1)
      expect(auditLogs[0]).toMatchObject({
        delta: expect.objectContaining({
          before: expect.objectContaining({ name: MOCK_TEST_USER_NAME }),
          after: expect.objectContaining(
            omit(updatedUser, ["createdAt", "updatedAt", "deletedAt"]),
          ),
        }),
      })
    })
  })

  describe("phone verification", () => {
    const NEW_PHONE = "+14155550123"

    // The SMS body is "...OTP is <prefix>-<token>. ..."; capture the token
    const OTP_IN_SMS_REGEX = /OTP is [A-Z]+-([A-Z0-9]+)\./

    let sendSmsSpy: MockInstance<typeof smsLib.sendSms>

    const sendOtpAndReadToken = async (phone = NEW_PHONE) => {
      await caller.sendPhoneOtp({ phone })
      const { body } = sendSmsSpy.mock.lastCall![0]
      return OTP_IN_SMS_REGEX.exec(body)![1]!
    }

    beforeEach(async () => {
      await resetTables("VerificationToken", "RateLimiterFlexible")
      sendSmsSpy = vi.spyOn(smsLib, "sendSms").mockResolvedValue()
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    describe("sendPhoneOtp", () => {
      it("should throw 401 if not logged in", async () => {
        // Arrange
        const unauthedCaller = createCaller(createMockRequest(applySession()))

        // Act
        const result = unauthedCaller.sendPhoneOtp({ phone: NEW_PHONE })

        // Assert
        await expect(result).rejects.toThrow(
          new TRPCError({ code: "UNAUTHORIZED" }),
        )
        expect(sendSmsSpy).not.toHaveBeenCalled()
      })

      it("should reject a number without a country code", async () => {
        // Act
        const result = caller.sendPhoneOtp({ phone: "91234567" })

        // Assert
        await expect(result).rejects.toThrow("Enter a valid phone number")
        expect(sendSmsSpy).not.toHaveBeenCalled()
      })

      it("should SMS an OTP to the number", async () => {
        // Act
        const result = await caller.sendPhoneOtp({ phone: NEW_PHONE })

        // Assert
        expect(result).toEqual({ otpPrefix: expect.any(String) })
        expect(sendSmsSpy).toHaveBeenCalledWith({
          recipient: NEW_PHONE,
          body: expect.stringContaining(`OTP is ${result.otpPrefix}-`),
        })
      })

      it("should throw the OTP send failure message when Twilio fails", async () => {
        // Arrange
        sendSmsSpy.mockRejectedValue(new Error("Twilio is down"))

        // Act
        const result = caller.sendPhoneOtp({ phone: NEW_PHONE })

        // Assert
        await expect(result).rejects.toMatchObject({
          code: "INTERNAL_SERVER_ERROR",
          message: OTP_SEND_FAILED_ERROR_MESSAGE,
        })
      })

      it("should throw 403 while Singpass is disabled", async () => {
        // Arrange
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)

        // Act
        const result = caller.sendPhoneOtp({ phone: NEW_PHONE })

        // Assert
        await expect(result).rejects.toThrow(
          new TRPCError({
            code: "FORBIDDEN",
            message: PHONE_CHANGE_SINGPASS_DISABLED_ERROR_MESSAGE,
          }),
        )
        expect(sendSmsSpy).not.toHaveBeenCalled()
      })

      it("should throw 403 for a first phone while Singpass is disabled", async () => {
        // Arrange
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)
        await db
          .updateTable("User")
          .where("id", "=", session.userId!)
          .set({ phone: "" })
          .execute()

        // Act
        const result = caller.sendPhoneOtp({ phone: NEW_PHONE })

        // Assert
        await expect(result).rejects.toMatchObject({ code: "FORBIDDEN" })
        expect(sendSmsSpy).not.toHaveBeenCalled()
      })

      it("should throw 429 for a second SMS within the cooldown, even to another number", async () => {
        // Arrange
        await caller.sendPhoneOtp({ phone: NEW_PHONE })

        // Act
        const result = caller.sendPhoneOtp({ phone: "+6598765432" })

        // Assert
        await expect(result).rejects.toMatchObject({
          code: "TOO_MANY_REQUESTS",
        })
        expect(sendSmsSpy).toHaveBeenCalledOnce()
      })

      it("should allow an immediate retry after Twilio fails", async () => {
        // Arrange
        sendSmsSpy.mockRejectedValueOnce(new Error("Twilio is down"))
        await expect(
          caller.sendPhoneOtp({ phone: NEW_PHONE }),
        ).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" })

        // Act
        const result = await caller.sendPhoneOtp({ phone: NEW_PHONE })

        // Assert
        expect(result).toEqual({ otpPrefix: expect.any(String) })
        expect(sendSmsSpy).toHaveBeenCalledTimes(2)
      })
    })

    describe("verifyPhone", () => {
      it("should throw 400 if no OTP was requested", async () => {
        // Act
        const result = caller.verifyPhone({ phone: NEW_PHONE, token: "ABC123" })

        // Assert
        await expect(result).rejects.toThrow(
          new TRPCError({
            code: "BAD_REQUEST",
            message: OTP_NOT_REQUESTED_ERROR_MESSAGE,
          }),
        )
      })

      it("should save the phone and audit log the change on a correct OTP", async () => {
        // Arrange
        const token = await sendOtpAndReadToken()

        // Act
        const result = await caller.verifyPhone({ phone: NEW_PHONE, token })

        // Assert
        expect(result).toEqual({ phone: NEW_PHONE })
        const updatedUser = await db
          .selectFrom("User")
          .where("id", "=", session.userId!)
          .selectAll()
          .executeTakeFirstOrThrow()
        expect(updatedUser.phone).toBe(NEW_PHONE)
        const auditLogs = await db
          .selectFrom("AuditLog")
          .where("eventType", "=", "UserUpdate")
          .selectAll()
          .execute()
        expect(auditLogs).toHaveLength(1)
        expect(auditLogs[0]).toMatchObject({
          delta: expect.objectContaining({
            before: expect.objectContaining({ phone: MOCK_TEST_PHONE }),
            after: expect.objectContaining({ phone: NEW_PHONE }),
          }),
        })
      })

      it("should not save the phone on a wrong OTP", async () => {
        // Arrange
        await sendOtpAndReadToken()

        // Act
        const result = caller.verifyPhone({ phone: NEW_PHONE, token: "WRONG1" })

        // Assert
        await expect(result).rejects.toThrow("Token is invalid or has expired")
        const user = await db
          .selectFrom("User")
          .where("id", "=", session.userId!)
          .select("phone")
          .executeTakeFirstOrThrow()
        expect(user.phone).toBe(MOCK_TEST_PHONE)
      })

      it("should not accept an OTP sent to a different number", async () => {
        // Arrange
        const token = await sendOtpAndReadToken("+6598765432")

        // Act
        const result = caller.verifyPhone({ phone: NEW_PHONE, token })

        // Assert
        await expect(result).rejects.toThrow(OTP_NOT_REQUESTED_ERROR_MESSAGE)
      })

      it("should throw 403 while Singpass is disabled", async () => {
        // Arrange
        const token = await sendOtpAndReadToken()
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)

        // Act
        const result = caller.verifyPhone({ phone: NEW_PHONE, token })

        // Assert
        await expect(result).rejects.toThrow(
          new TRPCError({
            code: "FORBIDDEN",
            message: PHONE_CHANGE_SINGPASS_DISABLED_ERROR_MESSAGE,
          }),
        )
      })
    })
  })

  describe("resendInvite", () => {
    it("should throw 401 if not logged in", async () => {
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.resendInvite({
        siteId,
        userId: "123",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have admin permissions", async () => {
      // Arrange
      await setupPublisherPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.resendInvite({ siteId, userId: "123" })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should throw 404 if user does not exist", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      // Act
      const result = caller.resendInvite({ siteId, userId: "123" })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )
    })

    it("should throw 400 if user has already logged in", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
        lastLoginAt: MOCK_STORY_DATE,
      })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = caller.resendInvite({ siteId, userId: user.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "User has already logged in",
        }),
      )
    })

    it("should throw 400 if user has not logged in and was created before user management launch", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
        lastLoginAt: null,
      })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ createdAt: new Date("2025-03-01") })
        .execute()
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = caller.resendInvite({ siteId, userId: user.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "User has already logged in",
        }),
      )
    })

    it("should throw 400 if user does not have any permissions to the site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
        lastLoginAt: null,
      })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ createdAt: new Date("2025-03-10") })
        .execute()

      // Act
      const result = caller.resendInvite({ siteId, userId: user.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "User has no permissions",
        }),
      )
    })

    it("should send invite successfully", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
        lastLoginAt: null,
      })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ createdAt: new Date("2025-03-10") })
        .execute()
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.resendInvite({ siteId, userId: user.id })

      // Assert
      expect(result).toEqual({ email: user.email })
    })

    it("should fall back to Site.name when Site.config is JSON null", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })

      const user = await setupUser({
        email: TEST_EMAIL,
        isDeleted: false,
        lastLoginAt: null,
      })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ createdAt: new Date("2025-03-10") })
        .execute()
      await setupEditorPermissions({ userId: user.id, siteId })

      // Simulate malformed-but-allowed JSONB payload written by admin JSON API.
      await db
        .updateTable("Site")
        .where("id", "=", siteId)
        .set({ config: jsonb(null) })
        .execute()

      // Act
      const result = await caller.resendInvite({ siteId, userId: user.id })

      // Assert
      expect(result).toEqual({ email: user.email })
    })
  })
})
