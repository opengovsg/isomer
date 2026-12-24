import { type NextApiRequest } from "next"
import getIP from "~/utils/getClientIp"

export const getRateLimitFingerprint = (
  req: NextApiRequest,
  userId?: string,
) => {
  const requestedPath =
    req.url && req.headers.host
      ? new URL(req.url, `http://${req.headers.host}`).pathname
      : ""

  return `${userId ? `user:${userId}` : getIP(req)}|${requestedPath}`
}
