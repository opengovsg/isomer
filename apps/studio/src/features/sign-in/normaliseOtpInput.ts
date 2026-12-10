import { OTP_LENGTH, OTP_PREFIX_LENGTH } from "~/lib/auth"

const PREFIX_WITH_OTP = new RegExp(
  `^[A-Z]{${OTP_PREFIX_LENGTH}}(?=[A-Z0-9]{${OTP_LENGTH}}$)`,
)

export const normaliseOtpInput = (raw: string, previous = ""): string => {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(PREFIX_WITH_OTP, "")

  if (cleaned.length > OTP_LENGTH && previous.length >= OTP_LENGTH) {
    return previous
  }

  return cleaned.slice(0, OTP_LENGTH)
}
