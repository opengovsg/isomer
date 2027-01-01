import type { User } from "~prisma/generated/selectableTypes"
import { createEmailSchema } from "@opengovsg/validators/email"
import { z } from "zod"
import { IsomerAdminRole, RoleType } from "~prisma/generated/generatedEnums"

import { offsetPaginationSchema } from "./pagination"

// Keys must match the column's generated union exactly, so the list cannot
// drift from the database type
export const JobFunction = {
  ItOfficer: "ItOfficer",
  CorpCommsOfficer: "CorpCommsOfficer",
  ContentOwnerOrEditor: "ContentOwnerOrEditor",
  Vendor: "Vendor",
} as const satisfies { [K in User["jobFunctions"][number]]: K }
export type JobFunction = (typeof JobFunction)[keyof typeof JobFunction]

export const MAX_DESIGNATION_LENGTH = 256
export const MAX_JOB_FUNCTIONS = Object.keys(JobFunction).length
// User IDs are cuids (25 characters); the margin allows for a format change
export const MAX_USER_ID_LENGTH = 64

const _emailValidator = createEmailSchema()
const emailSchema = z
  .string()
  .superRefine((val, ctx) => {
    const result = _emailValidator.safeParse(val)
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue.message })
      })
    }
  })
  .transform((val) => val.trim().toLowerCase())

export const createUserInputSchema = z.object({
  siteId: z.number().min(1),
  users: z
    .array(
      z.object({
        email: emailSchema,
        role: z.enum(RoleType).optional().default(RoleType.Editor),
      }),
    )
    .max(100),
})

export const createUserOutputSchema = z.array(
  z.object({
    id: z.string(),
    email: emailSchema,
    role: z.enum(RoleType),
  }),
)

export const deleteUserInputSchema = z.object({
  siteId: z.number().min(1),
  userId: z.string(),
})

export const deleteUserOutputSchema = z.object({
  id: z.string(),
  email: emailSchema,
})

export const getUserInputSchema = z.object({
  siteId: z.number().min(1),
  userId: z.string(),
})

export const getUserOutputSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: emailSchema,
  role: z.enum(RoleType),
  createdAt: z.date().nullable(),
  lastLoginAt: z.date().nullable(),
})

const ADMIN_TYPE = z.enum(["agency", "isomer"] as const)
export type AdminType = z.infer<typeof ADMIN_TYPE>

export const userOrderByOptions = ["email", "role"] as const
export type UserOrderByOption = (typeof userOrderByOptions)[number]

export const listUsersInputSchema = z.object({
  siteId: z.number().min(1),
  adminType: ADMIN_TYPE.optional().default("agency"),
  orderBy: z.enum(userOrderByOptions).optional().default("email"),
  ...offsetPaginationSchema.shape,
})

export const listUsersOutputSchema = z.array(
  z.object({
    id: z.string(),
    email: emailSchema,
    name: z.string().optional().nullable(),
    lastLoginAt: z.date().nullable(),
    createdAt: z.date().nullable(),
    role: z.enum(RoleType),
    // Only returned to core Isomer admins
    phone: z.string().optional(),
    // Not the enum: a value outside the list shows as its raw code instead of
    // failing the whole query
    jobFunctions: z.array(z.string()),
    designation: z.string().nullable(),
    isMainPoc: z.boolean(),
  }),
)

export const countUsersInputSchema = z.object({
  siteId: z.number().min(1),
  adminType: ADMIN_TYPE.optional().default("agency"),
})

export const countUsersOutputSchema = z.number()

export const updateUserInputSchema = z.object({
  siteId: z.number().min(1),
  userId: z.string(),
  role: z.enum(RoleType),
})

export const updateUserOutputSchema = z.object({
  id: z.string().min(1),
  siteId: z.number().min(1),
  userId: z.string(),
  role: z.enum(RoleType),
})

export const updateUserDetailsInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .transform((phone) => phone.replace(/\s+/g, ""))
    .transform((phone) => (phone.startsWith("+65") ? phone.slice(3) : phone)) // Remove country code if present
    .refine(
      (phone) => !isNaN(Number(phone)) && phone.length === 8,
      "Phone number must be exactly 8 digits",
    )
    .refine(
      (phone) =>
        phone.startsWith("6") || phone.startsWith("8") || phone.startsWith("9"),
      "Phone number must start with 6, 8, or 9",
    ),
  // Optional so the form works unchanged while is-site-contacts-enabled is off
  jobFunctions: z
    .array(z.enum(JobFunction))
    .min(1, "Select at least one job function")
    .max(MAX_JOB_FUNCTIONS, `Select up to ${MAX_JOB_FUNCTIONS} job functions`)
    .optional(),
  designation: z
    .string()
    .trim()
    .min(1, "Enter your designation")
    .max(
      MAX_DESIGNATION_LENGTH,
      `Designation must be ${MAX_DESIGNATION_LENGTH} characters or fewer`,
    )
    .optional(),
})

export const updateUserDetailsOutputSchema = z.object({
  name: z.string().nullable(),
  phone: z.string().nullable(),
})

export const setMainPocInputSchema = z.object({
  siteId: z.number().min(1),
  userId: z.string().max(MAX_USER_ID_LENGTH, "Choose a valid user"),
  isMainPoc: z.boolean(),
})

export const setMainPocOutputSchema = z.object({
  userId: z.string(),
  isMainPoc: z.boolean(),
})

export const hasMainPocInputSchema = z.object({
  siteId: z.number().min(1),
})

export const hasMainPocOutputSchema = z.boolean()

export const resendInviteInputSchema = z.object({
  siteId: z.number().min(1),
  userId: z.string(),
})

export const resendInviteOutputSchema = z.object({
  email: z.email(),
})

export const isIsomerAdminInputSchema = z.object({
  roles: z.array(z.enum(IsomerAdminRole)).min(1),
})

export const isIsomerAdminOutputSchema = z.boolean()
