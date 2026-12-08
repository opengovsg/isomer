import wretch from "wretch"
import AbortAddon from "wretch/addons/abort"
import BasicAuthAddon from "wretch/addons/basicAuth"
import FormUrlAddon from "wretch/addons/formUrl"
import { env } from "~/env.mjs"
import { createBaseLogger } from "~/lib/logger"

const TWILIO_API_BASE_URL = "https://api.twilio.com/2010-04-01"
// Bounds how long a hung Twilio call holds the login or verification request
export const TWILIO_REQUEST_TIMEOUT_MS = 10_000

const logger = createBaseLogger({ path: "lib/sms" })

interface SendSmsParams {
  // E.164, e.g. +6591234567
  recipient: string
  body: string
}

export const sendSms = async ({
  recipient,
  body,
}: SendSmsParams): Promise<void> => {
  const {
    TWILIO_ACCOUNT_SID,
    TWILIO_API_KEY_SID,
    TWILIO_API_KEY_SECRET,
    TWILIO_SENDER_ID,
  } = env

  if (
    !TWILIO_ACCOUNT_SID ||
    !TWILIO_API_KEY_SID ||
    !TWILIO_API_KEY_SECRET ||
    !TWILIO_SENDER_ID
  ) {
    // Local dev reads the OTP from this output; elsewhere the body must not reach logs
    if (env.NODE_ENV === "development") {
      console.warn(
        "Twilio credentials are missing. Logging the following SMS: ",
        {
          recipient,
          body,
        },
      )
      return
    }

    // Unlike mail, throw: a silent no-op would show an OTP screen for an SMS that never left
    throw new Error("Twilio credentials are missing; SMS not sent")
  }

  try {
    await wretch(
      `${TWILIO_API_BASE_URL}/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
    )
      .addon(AbortAddon())
      .addon(BasicAuthAddon)
      .addon(FormUrlAddon)
      .basicAuth(TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET)
      .formUrl({ To: recipient, From: TWILIO_SENDER_ID, Body: body })
      .post()
      .setTimeout(TWILIO_REQUEST_TIMEOUT_MS)
      .res()
  } catch (error) {
    logger.error({ originalError: error }, "Twilio SMS send failed")
    throw error
  }

  logger.info({ event: "sms_send_succeeded" }, "Twilio SMS sent")
}
