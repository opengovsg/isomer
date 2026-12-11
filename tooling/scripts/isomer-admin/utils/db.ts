import path from "path";
import { Client } from "pg";
import { confirm } from "@inquirer/prompts";

try {
  process.loadEnvFile(path.join(__dirname, "..", ".env"));
} catch (error: unknown) {
  if ((error as { code?: string }).code !== "ENOENT") throw error;
}

export const createDbClient = () => {
  return new Client({
    connectionString: process.env.DATABASE_URL,
  });
};

export const withDbClient = async <T>(
  fn: (client: Client) => Promise<T>
): Promise<T> => {
  const hasConnected = await confirm({
    message: "Have you ran `pnpm run db:connect`?",
    default: true,
  });

  if (!hasConnected) {
    console.log("Please run `pnpm run db:connect` first, then try again.");
    process.exit(1);
  }

  const client = createDbClient();

  try {
    await client.connect();
    console.log("Connected to the database");
    return await fn(client);
  } catch (e) {
    console.error("An error occurred while using the database client:", e);
    throw e;
  } finally {
    await client.end();
  }
};
