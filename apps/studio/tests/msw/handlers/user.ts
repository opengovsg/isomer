import { TRPCError } from "@trpc/server"
import { sortBy } from "lodash-es"
import { delay } from "msw"
import { RoleType } from "~prisma/generated/generatedEnums"

import { trpcMsw } from "../mockTrpc"

// Mirrors the server: by email, or by role (declared Admin, Editor,
// Publisher) with email breaking ties
const sortUsers = <User extends { role: RoleType; email: string }>(
  orderBy: string | undefined,
  users: User[],
) =>
  orderBy === "role"
    ? sortBy(users, [
        ({ role }) => Object.values(RoleType).indexOf(role),
        "email",
      ])
    : sortBy(users, "email")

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
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "2",
            name: "Admin User",
            email: "admin@example.com",
            role: RoleType.Admin,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "3",
            name: "Editor User",
            email: "editor@example.com",
            role: RoleType.Editor,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
          },
          {
            id: "4",
            name: "Publisher User",
            email: "publisher@example.com",
            role: RoleType.Publisher,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
          },
          {
            id: "5",
            name: "User who last logged in 1 month ago",
            email: "last-login-1-month-ago@example.com",
            role: RoleType.Editor,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
          {
            id: "6",
            name: "User who last logged in 6 months ago",
            email: "last-login-6-months-ago@example.com",
            role: RoleType.Editor,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
          },
          {
            id: "7",
            name: "User who has never logged in",
            email: "never-logged-in@example.com",
            role: RoleType.Editor,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: null,
          },
        ]
      })
    },
    // Out of order, and the role order differs from the email order, so a
    // story can tell the two sorts apart
    sortable: () => {
      return trpcMsw.user.list.query(({ input }) => {
        return sortUsers(input.orderBy, [
          {
            id: "1",
            name: "Dana",
            email: "dana@example.com",
            role: RoleType.Admin,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "2",
            name: "Alice",
            email: "alice@example.com",
            role: RoleType.Publisher,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "3",
            name: "Carol",
            email: "carol@example.com",
            role: RoleType.Admin,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "4",
            name: "Bob",
            email: "bob@example.com",
            role: RoleType.Editor,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
        ])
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
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            phone: "91234567",
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "2",
            name: "User without phone",
            email: "no-phone@example.com",
            role: RoleType.Admin,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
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
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
        ]
      })
    },
    withContactDetails: () => {
      return trpcMsw.user.list.query(() => {
        return [
          {
            id: "1",
            name: "Admin User",
            email: "admin@example.com",
            role: RoleType.Admin,
            jobFunctions: ["CorpCommsOfficer"],
            designation: "Senior Manager (Digital Comms)",
            isMainPoc: true,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "2",
            name: "IT Admin User",
            email: "it-admin@example.com",
            role: RoleType.Admin,
            jobFunctions: ["ItOfficer"],
            designation: "Deputy Director (IT)",
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "3",
            name: "Publisher User",
            email: "publisher@example.com",
            role: RoleType.Publisher,
            jobFunctions: ["ContentOwnerOrEditor"],
            designation: "Manager (Policy)",
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
          {
            id: "4",
            name: "Vendor User",
            email: "vendor@example.com",
            role: RoleType.Editor,
            jobFunctions: ["Vendor", "ItOfficer"],
            designation: "Developer",
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: null,
          },
          {
            id: "5",
            name: "Invited User",
            email: "invited@example.com",
            role: RoleType.Editor,
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: null,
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
            jobFunctions: [],
            designation: null,
            isMainPoc: false,
            createdAt: new Date(),
            lastLoginAt: new Date(),
          },
        ]
      })
    },
  },
  updateDetails: {
    // onSave lets a story check what the form sent
    success: (onSave?: (input: unknown) => void) => {
      return trpcMsw.user.updateDetails.mutation(({ input }) => {
        onSave?.(input)
        return {
          name: "Test User",
          phone: "91234567",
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
    error: () => {
      return trpcMsw.user.updateDetails.mutation(() => {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" })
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
  setMainPoc: {
    // onSave lets a story check which user was starred
    success: (onSave?: (input: unknown) => void) => {
      return trpcMsw.user.setMainPoc.mutation(({ input }) => {
        onSave?.(input)
        return { userId: input.userId, isMainPoc: input.isMainPoc }
      })
    },
  },
  hasMainPoc: {
    none: () => {
      return trpcMsw.user.hasMainPoc.query(() => {
        return false
      })
    },
    exists: () => {
      return trpcMsw.user.hasMainPoc.query(() => {
        return true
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
    error: () => {
      return trpcMsw.user.isIsomerAdmin.query(() => {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" })
      })
    },
    delayed: (wait: number) => {
      return trpcMsw.user.isIsomerAdmin.query(async () => {
        await delay(wait)
        return false
      })
    },
  },
}
