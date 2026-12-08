export const OTP_LENGTH = 6
export const OTP_PREFIX_LENGTH = 3

// Alphabet space with ambiguous characters removed.
export const OTP_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
export const OTP_PREFIX_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"

// The server rejects SMS sends inside this window; the client counts it down
export const SMS_COOLDOWN_SECONDS = 60
