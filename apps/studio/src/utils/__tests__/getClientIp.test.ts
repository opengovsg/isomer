import { type NextApiRequest } from "next"
import { describe, expect, it } from "vitest"

import getIP from "../getClientIp"

const makeNextApiRequest = (
  headers: NextApiRequest["headers"],
  remoteAddress?: string,
) =>
  ({
    headers,
    socket: {
      remoteAddress,
    },
  }) as NextApiRequest

describe("getIP", () => {
  it("prefers cf-connecting-ip over spoofable headers and socket addresses", () => {
    // Arrange / Act
    const req = makeNextApiRequest(
      {
        "cf-connecting-ip": "203.0.113.10",
        "x-forwarded-for": "1.2.3.4, 198.51.100.20",
      },
      "10.0.0.1",
    )

    // Assert
    expect(getIP(req)).toBe("203.0.113.10")
  })

  it("ignores cf-connecting-ip when it is empty and falls through to x-forwarded-for", () => {
    // Arrange / Act
    const req = makeNextApiRequest(
      {
        "cf-connecting-ip": "",
        "x-forwarded-for": "1.2.3.4, 198.51.100.20",
      },
      "10.0.0.1",
    )

    // Assert
    expect(getIP(req)).toBe("198.51.100.20")
  })

  it("prefers cf-connecting-ip for Request instances", () => {
    // Arrange / Act
    const req = new Request("https://example.com", {
      headers: {
        "cf-connecting-ip": "203.0.113.10",
        "x-forwarded-for": "1.2.3.4, 198.51.100.20",
      },
    })

    // Assert
    expect(getIP(req)).toBe("203.0.113.10")
  })

  it("prefers rightmost x-forwarded-for over socket remote address", () => {
    // Arrange / Act
    const req = makeNextApiRequest(
      {
        "x-forwarded-for": "1.2.3.4, 198.51.100.20",
      },
      "10.0.0.1",
    )

    // Assert
    expect(getIP(req)).toBe("198.51.100.20")
  })

  it("falls back to socket remote address when x-forwarded-for is absent", () => {
    // Arrange / Act
    const req = makeNextApiRequest({}, "10.0.0.1")

    // Assert
    expect(getIP(req)).toBe("10.0.0.1")
  })

  it("ignores socket remote address when it is whitespace-only", () => {
    // Arrange / Act
    const req = makeNextApiRequest({}, "   ")

    // Assert
    expect(getIP(req)).toBe("127.0.0.1")
  })

  it("uses the rightmost x-forwarded-for value for web requests by default", () => {
    // Arrange / Act
    const req = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.20",
      },
    })

    // Assert
    expect(getIP(req)).toBe("198.51.100.20")
  })

  it("uses the rightmost x-forwarded-for value for longer proxy chains", () => {
    // Arrange / Act
    const req = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.20, 10.0.0.1",
      },
    })

    // Assert
    expect(getIP(req)).toBe("10.0.0.1")
  })

  it("normalizes repeated x-forwarded-for headers before selecting an IP", () => {
    // Arrange / Act
    const req = makeNextApiRequest({
      "x-forwarded-for": ["1.2.3.4, 198.51.100.20", "10.0.0.1"],
    })

    // Assert
    expect(getIP(req)).toBe("10.0.0.1")
  })

  it("falls back to localhost when no IP source is available", () => {
    // Arrange / Act / Assert
    expect(getIP(makeNextApiRequest({}))).toBe("127.0.0.1")
  })
})
