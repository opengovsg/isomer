import { OTP_LENGTH, OTP_PREFIX_LENGTH } from "~/lib/auth"

const PREFIX_WITH_OTP = new RegExp(
  `^[A-Z]{${OTP_PREFIX_LENGTH}}(?=[A-Z0-9]{${OTP_LENGTH}}$)`,
)

export const normaliseOtpInput = (raw: string): string =>
  raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(PREFIX_WITH_OTP, "")
    .slice(0, OTP_LENGTH)
