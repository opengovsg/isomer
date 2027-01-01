import type { MockInstance } from "vitest"
import { TRPCError } from "@trpc/server"
import { omit } from "lodash-es"
import { resetTables } from "tests/integration/helpers/db"
import { mockGrowthBook } from "tests/integration/helpers/growthbook/mockInstance"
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
import { SINGPASS_DISABLED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import * as mailService from "~/features/mail/service"
import * as growthbookLib from "~/lib/growthbook"
import {
  applyGrowthBookOverride,
  mockFeatureFlags,
} from "~/lib/growthbookOffline"
import {
  JobFunction,
  MAX_DESIGNATION_LENGTH,
  MAX_JOB_FUNCTIONS,
  MAX_USER_ID_LENGTH,
} from "~/schemas/user"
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
    it("should return job functions, designation and main POC flag", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ jobFunctions: ["ItOfficer"], designation: "Deputy Director" })
        .execute()
      const permission = await setupAdminPermissions({
        userId: user.id,
        siteId,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc: true })
        .execute()

      // Act
      const result = await caller.list({ siteId })

      // Assert
      expect(result).toContainEqual(
        expect.objectContaining({
          id: user.id,
          jobFunctions: ["ItOfficer"],
          designation: "Deputy Director",
          isMainPoc: true,
        }),
      )
      expect(result).toContainEqual(
        expect.objectContaining({
          id: session.userId,
          jobFunctions: [],
          designation: null,
          isMainPoc: false,
        }),
      )
    })

    it("should return isMainPoc as false for Isomer admins", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      const isomerAdmin = await setupUser({ email: "isomer@open.gov.sg" })
      await setupIsomerAdmin({ userId: isomerAdmin.id })

      // Act
      const result = await caller.list({ siteId, adminType: "isomer" })

      // Assert
      expect(result).toEqual([
        expect.objectContaining({ id: isomerAdmin.id, isMainPoc: false }),
      ])
    })

    it("should return isMainPoc as false for Isomer admins with a flagged permission", async () => {
      // Arrange: starred before becoming an Isomer admin
      await setupEditorPermissions({ userId: session.userId, siteId })
      const isomerAdmin = await setupUser({ email: "isomer@open.gov.sg" })
      await setupIsomerAdmin({ userId: isomerAdmin.id })
      const permission = await setupAdminPermissions({
        userId: isomerAdmin.id,
        siteId,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc: true })
        .execute()

      // Act
      const result = await caller.list({ siteId, adminType: "isomer" })

      // Assert
      expect(result).toEqual([
        expect.objectContaining({ id: isomerAdmin.id, isMainPoc: false }),
      ])
    })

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

    it("should sort by role, Admins first, then by email", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      const publisher = await setupUser({ email: "alice@example.gov.sg" })
      const laterAdmin = await setupUser({ email: "zack@example.gov.sg" })
      const earlierAdmin = await setupUser({ email: "mike@example.gov.sg" })
      await setupPublisherPermissions({ userId: publisher.id, siteId })
      await setupAdminPermissions({ userId: laterAdmin.id, siteId })
      await setupAdminPermissions({ userId: earlierAdmin.id, siteId })

      // Act
      const result = await caller.list({ siteId, orderBy: "role" })

      // Assert
      expect(result.map(({ role }) => role)).toEqual([
        RoleType.Admin,
        RoleType.Admin,
        RoleType.Editor,
        RoleType.Publisher,
      ])
      expect(result.map(({ email }) => email).slice(0, 2)).toEqual([
        "mike@example.gov.sg",
        "zack@example.gov.sg",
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
    it("should keep the main POC flag when the role changes", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      const permission = await setupAdminPermissions({
        userId: user.id,
        siteId,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc: true })
        .execute()

      // Act
      await caller.update({ siteId, userId: user.id, role: RoleType.Publisher })

      // Assert
      const activePermission = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", user.id)
        .where("siteId", "=", siteId)
        .where("deletedAt", "is", null)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(activePermission).toMatchObject({
        role: RoleType.Publisher,
        isMainPoc: true,
      })
    })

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
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.updateDetails({
        name: "Test User",
        phone: "1234567890",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )

      // Assert DB - audit logs
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    describe("name validation", () => {
      const emptyNames = ["", " ", "  "]
      for (const emptyName of emptyNames) {
        it(`should throw error if name is empty: ${emptyName}`, async () => {
          // Act & Assert
          await expect(
            caller.updateDetails({ name: emptyName, phone: "81234567" }),
          ).rejects.toThrow("Name is required")

          // Assert DB - audit logs
          const auditLogs = await db
            .selectFrom("AuditLog")
            .selectAll()
            .execute()
          expect(auditLogs).toHaveLength(0)
        })
      }

      it("should trim whitespace from name", async () => {
        // Arrange
        const name = "  John Doe  "
        const phone = "81234567"

        // Act
        await caller.updateDetails({ name, phone })

        // Assert
        const updatedUser = await db
          .selectFrom("User")
          .where("id", "=", session.userId!)
          .selectAll()
          .executeTakeFirstOrThrow()
        expect(updatedUser.name).toBe("John Doe")

        // Assert DB - audit logs
        const auditLogs = await db
          .selectFrom("AuditLog")
          .where("eventType", "=", "UserUpdate")
          .selectAll()
          .execute()
        expect(auditLogs).toHaveLength(1)
        expect(auditLogs[0]).toMatchObject({
          eventType: "UserUpdate",
          delta: expect.objectContaining({
            before: expect.objectContaining({
              name: MOCK_TEST_USER_NAME,
              phone: MOCK_TEST_PHONE,
            }),
            after: expect.objectContaining(
              omit(updatedUser, [
                "createdAt",
                "updatedAt",
                "deletedAt",
                "detailsConfirmedAt",
              ]),
            ),
          }),
        })
      })
    })

    describe("phone validation", () => {
      const testUserName = "Test User"

      const emptyPhones = ["", " ", "  "]
      for (const emptyPhone of emptyPhones) {
        it(`should throw error if phone is empty: ${emptyPhone}`, async () => {
          // Act & Assert
          await expect(
            caller.updateDetails({ name: testUserName, phone: emptyPhone }),
          ).rejects.toThrow("Phone number is required")

          // Assert DB - audit logs
          const auditLogs = await db
            .selectFrom("AuditLog")
            .where("eventType", "=", "UserUpdate")
            .selectAll()
            .execute()
          expect(auditLogs).toHaveLength(0)
        })
      }

      const incorrectLengthPhones = ["1234567", "123456789", "812345"]
      for (const phone of incorrectLengthPhones) {
        it(`should throw error if phone number has incorrect length: ${phone}`, async () => {
          // Act & Assert
          await expect(
            caller.updateDetails({ name: testUserName, phone }),
          ).rejects.toThrow("Phone number must be exactly 8 digits")

          // Assert DB - audit logs
          const auditLogs = await db
            .selectFrom("AuditLog")
            .where("eventType", "=", "UserUpdate")
            .selectAll()
            .execute()
          expect(auditLogs).toHaveLength(0)
        })
      }

      const invalidPhones = ["12345678", "23456789", "45678901", "78901234"]
      for (const phone of invalidPhones) {
        it(`should throw error if phone number starts with invalid digit: ${phone}`, async () => {
          // Act & Assert
          await expect(
            caller.updateDetails({ name: testUserName, phone }),
          ).rejects.toThrow("Phone number must start with 6, 8, or 9")

          // Assert DB - audit logs
          const auditLogs = await db
            .selectFrom("AuditLog")
            .where("eventType", "=", "UserUpdate")
            .selectAll()
            .execute()
          expect(auditLogs).toHaveLength(0)
        })
      }

      const validPhonesWithSpaces = [
        " 81234567 ",
        "8123 4567",
        " 8123 4567 ",
        "  81234567  ",
      ]
      for (const phone of validPhonesWithSpaces) {
        it(`should handle phone numbers with whitespace: ${phone}`, async () => {
          // Act & Assert
          const result = await caller.updateDetails({
            name: testUserName,
            phone,
          })
          expect(result).toEqual({ name: testUserName, phone: "81234567" })

          const updatedUser = await db
            .selectFrom("User")
            .where("id", "=", session.userId!)
            .selectAll()
            .executeTakeFirstOrThrow()
          expect(updatedUser).toMatchObject(result)

          // Assert DB - audit logs
          const auditLogs = await db
            .selectFrom("AuditLog")
            .where("eventType", "=", "UserUpdate")
            .selectAll()
            .execute()
          expect(auditLogs).toHaveLength(1)
          expect(auditLogs[0]).toMatchObject({
            eventType: "UserUpdate",
            delta: expect.objectContaining({
              before: expect.objectContaining({
                name: MOCK_TEST_USER_NAME,
                phone: MOCK_TEST_PHONE,
              }),
              after: expect.objectContaining(
                omit(updatedUser, [
                  "createdAt",
                  "updatedAt",
                  "deletedAt",
                  "detailsConfirmedAt",
                ]),
              ),
            }),
          })
        })
      }
      it("should remove +65 country code if present", async () => {
        // Arrange
        const phone = "+6581234567"

        // Act
        const result = await caller.updateDetails({ name: testUserName, phone })

        // Assert
        expect(result).toEqual({ name: testUserName, phone: "81234567" })

        // Verify in database
        const updatedUser = await db
          .selectFrom("User")
          .where("id", "=", session.userId!)
          .selectAll()
          .executeTakeFirstOrThrow()
        expect(updatedUser).toMatchObject(result)

        // Assert DB - audit logs
        const auditLogs = await db
          .selectFrom("AuditLog")
          .where("eventType", "=", "UserUpdate")
          .selectAll()
          .execute()
        expect(auditLogs).toHaveLength(1)
        expect(auditLogs[0]).toMatchObject({
          eventType: "UserUpdate",
          delta: expect.objectContaining({
            before: expect.objectContaining({
              name: MOCK_TEST_USER_NAME,
              phone: MOCK_TEST_PHONE,
            }),
            after: expect.objectContaining(
              omit(updatedUser, [
                "createdAt",
                "updatedAt",
                "deletedAt",
                "detailsConfirmedAt",
              ]),
            ),
          }),
        })
      })

      const validSingaporePhones = ["61234567", "81234567", "91234567"]
      for (const phone of validSingaporePhones) {
        it(`should accept valid Singapore phone numbers: ${phone}`, async () => {
          // Act & Assert
          const result = await caller.updateDetails({
            name: testUserName,
            phone,
          })
          expect(result).toEqual({ name: testUserName, phone })

          const updatedUser = await db
            .selectFrom("User")
            .where("id", "=", session.userId!)
            .selectAll()
            .executeTakeFirstOrThrow()
          expect(updatedUser).toMatchObject(result)

          // Assert DB - audit logs
          const auditLogs = await db
            .selectFrom("AuditLog")
            .where("eventType", "=", "UserUpdate")
            .selectAll()
            .execute()
          expect(auditLogs).toHaveLength(1)
          expect(auditLogs[0]).toMatchObject({
            eventType: "UserUpdate",
            delta: expect.objectContaining({
              before: expect.objectContaining({
                name: MOCK_TEST_USER_NAME,
                phone: MOCK_TEST_PHONE,
              }),
              after: expect.objectContaining(
                omit(updatedUser, [
                  "createdAt",
                  "updatedAt",
                  "deletedAt",
                  "detailsConfirmedAt",
                ]),
              ),
            }),
          })
        })
      }
    })

    it("should update user details successfully", async () => {
      // Arrange
      const name = "Test User"
      const phone = "81234567"

      // Act
      const result = await caller.updateDetails({ name, phone })

      // Assert
      expect(result).toEqual({ name, phone })

      // Assert: Verify in database
      const updatedUser = await db
        .selectFrom("User")
        .where("id", "=", session.userId!)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(updatedUser).toMatchObject(result)

      // Assert DB - audit logs
      const auditLogs = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "UserUpdate")
        .selectAll()
        .execute()
      expect(auditLogs).toHaveLength(1)
      expect(auditLogs[0]).toMatchObject({
        eventType: "UserUpdate",
        delta: expect.objectContaining({
          before: expect.objectContaining({
            name: MOCK_TEST_USER_NAME,
            phone: MOCK_TEST_PHONE,
          }),
          after: expect.objectContaining(
            omit(updatedUser, [
              "createdAt",
              "updatedAt",
              "deletedAt",
              "detailsConfirmedAt",
            ]),
          ),
        }),
      })
    })

    describe("site contact fields", () => {
      const name = "Test User"
      const phone = "81234567"

      const getUpdatedUser = () =>
        db
          .selectFrom("User")
          .where("id", "=", session.userId!)
          .selectAll()
          .executeTakeFirstOrThrow()

      it("should save job functions and designation and confirm the details", async () => {
        // Arrange
        const before = new Date()

        // Act
        await caller.updateDetails({
          name,
          phone,
          jobFunctions: ["ItOfficer", "Vendor"],
          designation: "  Developer  ",
        })

        // Assert
        const updatedUser = await getUpdatedUser()
        expect(updatedUser).toMatchObject({
          jobFunctions: ["ItOfficer", "Vendor"],
          designation: "Developer",
        })
        expect(
          updatedUser.detailsConfirmedAt?.getTime(),
        ).toBeGreaterThanOrEqual(before.getTime())
      })

      it("should confirm the details when only name and phone are given", async () => {
        // Act
        await caller.updateDetails({ name, phone })

        // Assert
        const updatedUser = await getUpdatedUser()
        expect(updatedUser).toMatchObject({
          jobFunctions: [],
          designation: null,
          detailsConfirmedAt: expect.any(Date),
        })
      })

      it("should throw if no job function is selected", async () => {
        // Act & Assert
        await expect(
          caller.updateDetails({ name, phone, jobFunctions: [] }),
        ).rejects.toThrow("Select at least one job function")
      })

      it("should throw if a job function is not in the list", async () => {
        // Act & Assert
        await expect(
          caller.updateDetails({
            name,
            phone,
            jobFunctions: ["Astronaut"] as never,
          }),
        ).rejects.toThrow(TRPCError)
      })

      it("should throw if more job functions are sent than there are options", async () => {
        // Act & Assert
        await expect(
          caller.updateDetails({
            name,
            phone,
            jobFunctions: Array<JobFunction>(MAX_JOB_FUNCTIONS + 1).fill(
              JobFunction.ItOfficer,
            ),
          }),
        ).rejects.toThrow(`Select up to ${MAX_JOB_FUNCTIONS} job functions`)
      })

      it("should throw if designation is blank", async () => {
        // Act & Assert
        await expect(
          caller.updateDetails({ name, phone, designation: "  " }),
        ).rejects.toThrow("Enter your designation")
      })

      it("should throw if designation is too long", async () => {
        // Act & Assert
        await expect(
          caller.updateDetails({
            name,
            phone,
            designation: "a".repeat(MAX_DESIGNATION_LENGTH + 1),
          }),
        ).rejects.toThrow(
          `Designation must be ${MAX_DESIGNATION_LENGTH} characters or fewer`,
        )
      })
    })
  })

  describe("setMainPoc", () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it.each([true, false])(
      "should throw 403 and change nothing when Singpass is disabled (isMainPoc: %s)",
      async (isMainPoc) => {
        // Arrange
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)
        await setupAdminPermissions({ userId: session.userId, siteId })
        const user = await setupUser({ email: TEST_EMAIL })
        const permission = await setupAdminPermissions({
          userId: user.id,
          siteId,
        })
        await db
          .updateTable("ResourcePermission")
          .where("id", "=", permission.id)
          .set({ isMainPoc: !isMainPoc })
          .execute()

        // Act
        const result = caller.setMainPoc({
          siteId,
          userId: user.id,
          isMainPoc,
        })

        // Assert
        await expect(result).rejects.toThrow(
          new TRPCError({
            code: "FORBIDDEN",
            message: SINGPASS_DISABLED_ERROR_MESSAGE,
          }),
        )
        const permissions = await db
          .selectFrom("ResourcePermission")
          .where("userId", "=", user.id)
          .selectAll()
          .execute()
        expect(permissions).toEqual([
          expect.objectContaining({
            id: permission.id,
            isMainPoc: !isMainPoc,
            deletedAt: null,
          }),
        ])
        const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
        expect(auditLogs).toHaveLength(0)
      },
    )

    it("should throw if the user ID is too long", async () => {
      // Act & Assert
      await expect(
        caller.setMainPoc({
          siteId,
          userId: "a".repeat(MAX_USER_ID_LENGTH + 1),
          isMainPoc: true,
        }),
      ).rejects.toThrow("Choose a valid user")
    })

    it("should throw 403 if user is not admin of the site", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if user has no permission on the site", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })

      // Act
      const result = caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        }),
      )
    })

    it("should throw 404 if the user is an Isomer admin", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      await setupAdminPermissions({ userId: user.id, siteId })
      await setupIsomerAdmin({ userId: user.id })

      // Act
      const result = caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "NOT_FOUND", message: "User not found" }),
      )
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should throw 404 if the user is deleted", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      await setupAdminPermissions({ userId: user.id, siteId })
      await db
        .updateTable("User")
        .where("id", "=", user.id)
        .set({ deletedAt: new Date() })
        .execute()

      // Act
      const result = caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "NOT_FOUND", message: "User not found" }),
      )
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(0)
    })

    it("should mark an Editor as the main POC", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      await setupEditorPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      expect(result).toEqual({ userId: user.id, isMainPoc: true })
    })

    it("should update the permission in place and log a PermissionUpdate event", async () => {
      // Arrange
      await setupAdminPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      const permission = await setupAdminPermissions({
        userId: user.id,
        siteId,
      })

      // Act
      const result = await caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      expect(result).toEqual({ userId: user.id, isMainPoc: true })
      const permissions = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", user.id)
        .selectAll()
        .execute()
      expect(permissions).toEqual([
        expect.objectContaining({
          id: permission.id,
          role: RoleType.Admin,
          isMainPoc: true,
          deletedAt: null,
        }),
      ])
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(1)
      expect(auditLogs[0]).toMatchObject({
        eventType: "PermissionUpdate",
        userId: session.userId,
        siteId,
        delta: {
          before: expect.objectContaining({ isMainPoc: false }),
          after: expect.objectContaining({ isMainPoc: true }),
        },
      })
    })

    it("should allow Isomer admins to set the flag", async () => {
      // Arrange
      await setupIsomerAdmin({ userId: session.userId! })
      const user = await setupUser({ email: TEST_EMAIL })
      await setupAdminPermissions({ userId: user.id, siteId })

      // Act
      const result = await caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      expect(result).toEqual({ userId: user.id, isMainPoc: true })
    })
  })

  describe("setMainPoc nomination email", () => {
    let sendEmail: MockInstance<typeof mailService.sendMainPocNominationEmail>

    const setupNominee = async ({ isMainPoc = false } = {}) => {
      const user = await setupUser({ email: TEST_EMAIL })
      const permission = await setupEditorPermissions({
        userId: user.id,
        siteId,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc })
        .execute()
      return user
    }

    beforeEach(async () => {
      sendEmail = vi
        .spyOn(mailService, "sendMainPocNominationEmail")
        .mockResolvedValue()
      applyGrowthBookOverride(
        mockGrowthBook,
        growthbookLib.IS_SITE_CONTACTS_ENABLED_FEATURE_KEY,
        true,
      )
      await setupAdminPermissions({ userId: session.userId, siteId })
    })

    afterEach(() => {
      vi.restoreAllMocks()
      mockGrowthBook.setForcedFeatures(mockFeatureFlags)
    })

    it("should email the user when another Admin stars them", async () => {
      // Arrange
      const user = await setupNominee()
      const nominator = await db
        .selectFrom("User")
        .where("id", "=", session.userId!)
        .select(["name", "email"])
        .executeTakeFirstOrThrow()
      const site = await db
        .selectFrom("Site")
        .where("id", "=", siteId)
        .select("name")
        .executeTakeFirstOrThrow()

      // Act
      await caller.setMainPoc({ siteId, userId: user.id, isMainPoc: true })

      // Assert
      expect(sendEmail).toHaveBeenCalledExactlyOnceWith({
        recipientEmail: TEST_EMAIL,
        nominatorName: nominator.name,
        nominatorEmail: nominator.email,
        siteName: site.name,
      })
    })

    it("should not email an Admin who stars themselves", async () => {
      // Act
      await caller.setMainPoc({
        siteId,
        userId: session.userId!,
        isMainPoc: true,
      })

      // Assert
      expect(sendEmail).not.toHaveBeenCalled()
    })

    it("should not email the user when their star is removed", async () => {
      // Arrange
      const user = await setupNominee({ isMainPoc: true })

      // Act
      await caller.setMainPoc({ siteId, userId: user.id, isMainPoc: false })

      // Assert
      expect(sendEmail).not.toHaveBeenCalled()
    })

    it("should not email the user again when they are already starred", async () => {
      // Arrange
      const user = await setupNominee({ isMainPoc: true })

      // Act
      await caller.setMainPoc({ siteId, userId: user.id, isMainPoc: true })

      // Assert
      expect(sendEmail).not.toHaveBeenCalled()
    })

    it("should not email the user when site contacts are disabled", async () => {
      // Arrange
      applyGrowthBookOverride(
        mockGrowthBook,
        growthbookLib.IS_SITE_CONTACTS_ENABLED_FEATURE_KEY,
        false,
      )
      const user = await setupNominee()

      // Act
      await caller.setMainPoc({ siteId, userId: user.id, isMainPoc: true })

      // Assert
      expect(sendEmail).not.toHaveBeenCalled()
    })

    it("should still star the user when the email fails", async () => {
      // Arrange
      sendEmail.mockRejectedValue(new Error("Postman is down"))
      const user = await setupNominee()

      // Act
      const result = await caller.setMainPoc({
        siteId,
        userId: user.id,
        isMainPoc: true,
      })

      // Assert
      expect(result).toEqual({ userId: user.id, isMainPoc: true })
      const permission = await db
        .selectFrom("ResourcePermission")
        .where("userId", "=", user.id)
        .where("deletedAt", "is", null)
        .select("isMainPoc")
        .executeTakeFirstOrThrow()
      expect(permission.isMainPoc).toBe(true)
    })
  })

  describe("hasMainPoc", () => {
    it("should throw 403 if user does not have any permissions to the site", async () => {
      // Act
      const result = caller.hasMainPoc({ siteId })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return false if no one on the site is the main POC", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })

      // Act
      const result = await caller.hasMainPoc({ siteId })

      // Assert
      expect(result).toBe(false)
    })

    it("should return true if a user on the site is the main POC", async () => {
      // Arrange
      const permission = await setupAdminPermissions({
        userId: session.userId,
        siteId,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc: true })
        .execute()

      // Act
      const result = await caller.hasMainPoc({ siteId })

      // Assert
      expect(result).toBe(true)
    })

    it("should return true if an Editor is the main POC", async () => {
      // Arrange
      const permission = await setupEditorPermissions({
        userId: session.userId,
        siteId,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc: true })
        .execute()

      // Act
      const result = await caller.hasMainPoc({ siteId })

      // Assert
      expect(result).toBe(true)
    })

    it("should ignore main POC flags on removed permissions", async () => {
      // Arrange
      await setupEditorPermissions({ userId: session.userId, siteId })
      const user = await setupUser({ email: TEST_EMAIL })
      const permission = await setupAdminPermissions({
        userId: user.id,
        siteId,
        isDeleted: true,
        useCurrentTime: true,
      })
      await db
        .updateTable("ResourcePermission")
        .where("id", "=", permission.id)
        .set({ isMainPoc: true })
        .execute()

      // Act
      const result = await caller.hasMainPoc({ siteId })

      // Assert
      expect(result).toBe(false)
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
