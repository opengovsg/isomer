import { db } from "../database"
import { defaultUserSelect } from "../me/me.select"
import { isEmailWhitelisted } from "../whitelist/whitelist.service"

export const getActiveSessionUser = async (userId: string) => {
  const user = await db
    .selectFrom("User")
    .select(defaultUserSelect)
    .where("id", "=", userId)
    .where("deletedAt", "is", null)
    .executeTakeFirst()

  if (user && (await isEmailWhitelisted(user.email))) return user
}
