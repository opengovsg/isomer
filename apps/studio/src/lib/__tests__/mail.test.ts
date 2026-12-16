import { DEFAULT_SENDER, sendMail } from "../mail"

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  isEmailWhitelisted: vi.fn(),
}))

vi.mock("~/env.mjs", () => ({
  env: { POSTMAN_API_KEY: "test-key", NODE_ENV: "test" },
}))

vi.mock("~/server/modules/whitelist/whitelist.service", () => ({
  isEmailWhitelisted: mocks.isEmailWhitelisted,
}))

vi.mock("wretch", () => ({
  default: () => ({
    auth: () => ({
      post: (payload: unknown) => {
        mocks.post(payload)
        return { res: () => Promise.resolve({ status: 201 }) }
      },
    }),
  }),
}))

describe("sendMail", () => {
  beforeEach(() => {
    mocks.post.mockClear()
    mocks.isEmailWhitelisted.mockResolvedValue(true)
  })

  it("sends as Isomer Studio from Postman's default address", async () => {
    await sendMail({
      recipient: "officer@agency.gov.sg",
      subject: "Your Isomer Studio OTP",
      body: "<p>Hello</p>",
    })

    expect(DEFAULT_SENDER).toBe("Isomer Studio <info@mail.postman.gov.sg>")
    expect(mocks.post).toHaveBeenCalledWith({
      from: DEFAULT_SENDER,
      recipient: "officer@agency.gov.sg",
      subject: "Your Isomer Studio OTP",
      body: "<p>Hello</p>",
    })
  })

  it("does not call Postman for a recipient that is not whitelisted", async () => {
    mocks.isEmailWhitelisted.mockResolvedValue(false)

    await expect(
      sendMail({
        recipient: "someone@example.com",
        subject: "Subject",
        body: "<p>Hello</p>",
      }),
    ).rejects.toThrow("Email not whitelisted")
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
