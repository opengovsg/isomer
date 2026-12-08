import type { User } from "~prisma/generated/generatedTypes"
import { E164_PHONE_REGEX, toE164Phone } from "~/schemas/user"

export type isUserOnboardedProps = Pick<User, "name" | "phone"> & {
  // False while Singpass is disabled, because the phone cannot be set then
  isPhoneRequired: boolean
}

export const isUserOnboarded = ({
  name,
  phone,
  isPhoneRequired,
}: isUserOnboardedProps) => {
  return (
    !!name && (!isPhoneRequired || E164_PHONE_REGEX.test(toE164Phone(phone)))
  )
}
