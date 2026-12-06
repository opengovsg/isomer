import { z } from "zod"

export const MCP_ACCESS = {
  None: "none",
  Read: "read",
  Edit: "edit",
} as const
export type McpAccess = (typeof MCP_ACCESS)[keyof typeof MCP_ACCESS]

export const setMcpGrantSchema = z.object({
  siteId: z.number().int().min(1),
  access: z.enum(Object.values(MCP_ACCESS)),
})

export const setAllMcpGrantsSchema = setMcpGrantSchema.pick({ access: true })
