import { TRPCError } from "@trpc/server"
import { OTP_SEND_FAILED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import { RoleType } from "~prisma/generated/generatedEnums"

import { trpcMsw } from "../mockTrpc"

export const userHandlers = {
  count: {
    default: () =>
      trpcMsw.user.count.query(() => {
        return 5
      }),
    noUsers: () =>
      trpcMsw.user.count.query(() => {
        return 0
      }),
  },
  list: {
    users: () => {
      return trpcMsw.user.list.query(() => {
        return [
          {
            id: "1",
            name: "Government Editor",
            email: "example_editor@isomer.gov.sg",
            role: RoleType.Editor,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "2",
            name: "Admin User",
            email: "admin@example.com",
            role: RoleType.Admin,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "3",
            name: "Editor User",
            email: "editor@example.com",
            role: RoleType.Editor,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
          },
          {
            id: "4",
            name: "Publisher User",
            email: "publisher@example.com",
            role: RoleType.Publisher,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
          },
          {
            id: "5",
            name: "User who last logged in 1 month ago",
            email: "last-login-1-month-ago@example.com",
            role: RoleType.Editor,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
          {
            id: "6",
            name: "User who last logged in 6 months ago",
            email: "last-login-6-months-ago@example.com",
            role: RoleType.Editor,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
          },
          {
            id: "7",
            name: "User who has never logged in",
            email: "never-logged-in@example.com",
            role: RoleType.Editor,
            createdAt: new Date(),
            lastLoginAt: null,
          },
        ]
      })
    },
    // Phone is only returned to core Isomer admins
    usersWithPhone: () => {
      return trpcMsw.user.list.query(() => {
        return [
          {
            id: "1",
            name: "Government Editor",
            email: "example_editor@isomer.gov.sg",
            role: RoleType.Editor,
            phone: "+6591234567",
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "2",
            name: "User without phone",
            email: "no-phone@example.com",
            role: RoleType.Admin,
            phone: "",
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
        ]
      })
    },
    isomerAdmins: () => {
      return trpcMsw.user.list.query(() => {
        return [
          {
            id: "1",
            name: "Should not show action menu",
            email: "admin@open.gov.sg",
            role: RoleType.Admin,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
        ]
      })
    },
    noUsers: () => {
      return trpcMsw.user.list.query(() => {
        return []
      })
    },
    removeUserModal: () => {
      return trpcMsw.user.list.query(() => {
        return [
          {
            id: "2",
            name: "Admin User",
            email: "admin@example.com",
            role: RoleType.Admin,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
        ]
      })
    },
  },
  updateDetails: {
    success: () => {
      return trpcMsw.user.updateDetails.mutation(() => {
        return {
          name: "Test User",
          phone: "+6591234567",
        }
      })
    },
    loading: () => {
      return trpcMsw.user.updateDetails.mutation(() => {
        return new Promise(() => {
          // Never resolve to simulate infinite loading
        })
      })
    },
  },
  sendPhoneOtp: {
    success: () => {
      return trpcMsw.user.sendPhoneOtp.mutation(() => {
        return { otpPrefix: "ABC" }
      })
    },
    // A transient provider failure that clears on retry. Alternates rather than
    // failing once so a re-run of the story starts with a failure again.
    failsThenSucceeds: () => {
      let shouldFail = false
      return trpcMsw.user.sendPhoneOtp.mutation(() => {
        shouldFail = !shouldFail
        if (shouldFail) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: OTP_SEND_FAILED_ERROR_MESSAGE,
          })
        }
        return { otpPrefix: "ABC" }
      })
    },
  },
  verifyPhone: {
    success: () => {
      return trpcMsw.user.verifyPhone.mutation(({ input }) => {
        return { phone: input.phone }
      })
    },
  },
  create: {
    success: ({ email }: { email: string }) => {
      return trpcMsw.user.create.mutation(() => {
        return [
          {
            id: "1",
            email,
            role: RoleType.Admin,
          },
        ]
      })
    },
    loading: () => {
      return trpcMsw.user.create.mutation(() => {
        return new Promise(() => {
          // Never resolve to simulate infinite loading
        })
      })
    },
  },
  update: {
    success: () => {
      return trpcMsw.user.update.mutation(() => {
        return {
          id: "1",
          userId: "1",
          siteId: 1,
          role: RoleType.Admin,
        }
      })
    },
    loading: () => {
      return trpcMsw.user.update.mutation(() => {
        return new Promise(() => {
          // Never resolve to simulate infinite loading
        })
      })
    },
  },
  getUser: {
    default: () => {
      return trpcMsw.user.getUser.query(() => {
        return {
          id: "1",
          name: "Test User",
          email: "test@example.com",
          role: RoleType.Admin,
          createdAt: new Date(),
          lastLoginAt: new Date(),
        }
      })
    },
  },
  delete: {
    success: () => {
      return trpcMsw.user.delete.mutation(() => {
        return {
          id: "1",
          email: "test@example.com",
        }
      })
    },
    loading: () => {
      return trpcMsw.user.delete.mutation(() => {
        return new Promise(() => {
          // Never resolve to simulate infinite loading
        })
      })
    },
  },
  isIsomerAdmin: {
    default: () => {
      return trpcMsw.user.isIsomerAdmin.query(() => {
        return false
      })
    },
    admin: () => {
      return trpcMsw.user.isIsomerAdmin.query(() => {
        return true
      })
    },
  },
}
