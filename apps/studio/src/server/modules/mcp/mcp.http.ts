import type { NextApiRequest, NextApiResponse } from "next"
import { createBaseLogger } from "~/lib/logger"

export const mcpLogger = createBaseLogger({ path: "mcp" })

const HTTP_METHOD_NOT_ALLOWED = 405
const HTTP_SERVER_ERROR = 500

/**
 * Wraps an MCP route with a method check and error logging. The feature flag is
 * checked per officer once their token is verified (isMcpEnabledFor), so
 * discovery works before anyone signs in.
 */
export const mcpRoute =
  (
    method: "GET" | "POST",
    handler: (
      req: NextApiRequest,
      res: NextApiResponse,
    ) => Promise<void> | void,
  ) =>
  async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method !== method) {
      res.setHeader("Allow", method)
      res.status(HTTP_METHOD_NOT_ALLOWED).end()
      return
    }

    try {
      await handler(req, res)
    } catch (err) {
      mcpLogger.error({ err, path: req.url?.split("?")[0] }, "MCP route failed")
      if (!res.headersSent) {
        res.status(HTTP_SERVER_ERROR).end()
      }
    }
  }
