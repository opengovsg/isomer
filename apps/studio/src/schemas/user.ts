import { createEmailSchema } from "@opengovsg/validators/email"
import { z } from "zod"
import { OTP_LENGTH } from "~/lib/auth"
import { IsomerAdminRole, RoleType } from "~prisma/generated/generatedEnums"

import { offsetPaginationSchema } from "./pagination"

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

export const listUsersInputSchema = z.object({
  siteId: z.number().min(1),
  adminType: ADMIN_TYPE.optional().default("agency"),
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

// E.164: "+", a country code that cannot start with 0, then the subscriber
// number, 8 to 15 digits in total. PhoneNumberInput emits this and Twilio expects it.
export const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/

// Rows saved before E.164 hold bare 8-digit Singapore numbers, e.g. 91234567
const LEGACY_SG_PHONE_REGEX = /^[689]\d{7}$/

// Lets the +65 backfill run after deploy instead of racing it: the previous
// release rejects E.164, so backfilling first would break it.
// ponytail: delete once the backfill has run in every environment
export const toE164Phone = (phone: string) =>
  LEGACY_SG_PHONE_REGEX.test(phone) ? `+65${phone}` : phone

const phoneSchema = z
  .string()
  .trim()
  .regex(E164_PHONE_REGEX, { error: "Enter a valid phone number" })

export const updateUserDetailsInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
})

export const updateUserDetailsOutputSchema = z.object({
  name: z.string().nullable(),
  phone: z.string().nullable(),
})

export const sendPhoneOtpInputSchema = z.object({
  phone: phoneSchema,
})

export const sendPhoneOtpOutputSchema = z.object({
  otpPrefix: z.string(),
})

export const verifyPhoneInputSchema = sendPhoneOtpInputSchema.extend({
  token: z
    .string()
    .trim()
    .length(OTP_LENGTH, { error: `Enter the ${OTP_LENGTH} character OTP` }),
})

export const verifyPhoneOutputSchema = z.object({
  phone: z.string(),
})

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
