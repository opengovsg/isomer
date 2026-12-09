const VISIBLE_DIGITS = 2

// Shows only the last digits so the screen confirms the number without revealing it
export const maskPhoneNumber = (phone: string) =>
  `******${phone.slice(-VISIBLE_DIGITS)}`
