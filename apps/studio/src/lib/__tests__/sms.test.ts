import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { sendSms, TWILIO_REQUEST_TIMEOUT_MS } from "../sms"

const mockEnv = vi.hoisted(() => {
  const env: Record<string, string | undefined> = {
    NODE_ENV: "test",
    TWILIO_ACCOUNT_SID: "AC123",
    TWILIO_API_KEY_SID: "SK123",
    TWILIO_API_KEY_SECRET: "secret",
    TWILIO_SENDER_ID: "Isomer",
  }
  return { env }
})

vi.mock("~/env.mjs", () => mockEnv)

const HTTP_CREATED = 201
const HTTP_BAD_REQUEST = 400

const fetchMock = vi.fn()

describe("sendSms", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock)
    mockEnv.env.TWILIO_ACCOUNT_SID = "AC123"
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    fetchMock.mockReset()
  })

  it("posts the message to Twilio with basic auth", async () => {
    // Arrange
    fetchMock.mockResolvedValue(new Response("{}", { status: HTTP_CREATED }))

    // Act
    await sendSms({ recipient: "+6591234567", body: "Your OTP is 123456" })

    // Assert
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(
      "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json",
    )
    expect(new Headers(init.headers).get("Authorization")).toBe(
      `Basic ${btoa("SK123:secret")}`,
    )
    expect(
      Object.fromEntries(new URLSearchParams(init.body as string)),
    ).toEqual({
      To: "+6591234567",
      From: "Isomer",
      Body: "Your OTP is 123456",
    })
  })

  it("throws when Twilio rejects the message", async () => {
    // Arrange
    fetchMock.mockResolvedValue(
      new Response("{}", { status: HTTP_BAD_REQUEST }),
    )

    // Act / Assert
    await expect(
      sendSms({ recipient: "+6591234567", body: "Your OTP is 123456" }),
    ).rejects.toThrow()
  })

  it("aborts when Twilio does not respond in time", async () => {
    // Arrange
    vi.useFakeTimers()
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          )
        }),
    )

    // Act
    const send = sendSms({
      recipient: "+6591234567",
      body: "Your OTP is 123456",
    })
    const assertion = expect(send).rejects.toThrow("Aborted")
    await vi.advanceTimersByTimeAsync(TWILIO_REQUEST_TIMEOUT_MS)

    // Assert
    await assertion
  })

  it("throws without calling Twilio when credentials are missing", async () => {
    // Arrange
    mockEnv.env.TWILIO_ACCOUNT_SID = undefined

    // Act / Assert
    await expect(
      sendSms({ recipient: "+6591234567", body: "Your OTP is 123456" }),
    ).rejects.toThrow("Twilio credentials are missing")
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
