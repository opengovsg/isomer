import { formatInTimeZone } from "date-fns-tz"
import { customAlphabet } from "nanoid"
import { scryptSync, timingSafeEqual } from "node:crypto"
import { ISOMER_SUPPORT_EMAIL } from "~/constants/misc"
import { env } from "~/env.mjs"
import {
  OTP_ALPHABET,
  OTP_LENGTH,
  OTP_PREFIX_ALPHABET,
  OTP_PREFIX_LENGTH,
} from "~/lib/auth"

export const createVfnToken = customAlphabet(OTP_ALPHABET, OTP_LENGTH)

export const createVfnPrefix = customAlphabet(
  OTP_PREFIX_ALPHABET,
  OTP_PREFIX_LENGTH,
)

export const createTokenHash = (token: string, email: string) => {
  return scryptSync(token, email, 64).toString("base64")
}

export const compareHash = (token: string, email: string, hash: string) => {
  return timingSafeEqual(
    Buffer.from(hash),
    Buffer.from(createTokenHash(token, email)),
  )
}

interface CreateOtpSmsBodyParams {
  otpPrefix: string
  token: string
}

export const createOtpSmsBody = ({
  otpPrefix,
  token,
}: CreateOtpSmsBodyParams) =>
  `Your Isomer Studio OTP is ${otpPrefix}-${token}. It expires in ${Math.floor(env.OTP_EXPIRY / 60)} minutes. Never share this OTP with anyone.`

const SINGAPORE_TIME_ZONE = "Asia/Singapore"

export const createLoginAlertSmsBody = () =>
  `Your Isomer Studio account was signed in to on ${formatInTimeZone(new Date(), SINGAPORE_TIME_ZONE, "d MMM yyyy, h:mm a")} (SGT). If this wasn't you, contact ${ISOMER_SUPPORT_EMAIL} immediately.`
