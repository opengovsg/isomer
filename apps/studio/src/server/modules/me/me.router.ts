import { protectedProcedure, router } from "~/server/trpc"

import { db } from "../database"
import { defaultUserSelect } from "./me.select"

export const meRouter = router({
  get: protectedProcedure.query(async ({ ctx }) => {
    return (
      db
        .selectFrom("User")
        // Not in defaultUserSelect: email OTP returns that before Singpass
        // verifies the account holder
        .select([
          ...defaultUserSelect,
          "jobFunctions",
          "designation",
          "detailsConfirmedAt",
        ])
        .where("id", "=", ctx.user.id)
        .executeTakeFirstOrThrow()
    )
  }),
})
