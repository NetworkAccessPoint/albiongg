import { existsSync } from "node:fs";

// The Prisma CLI and Next.js read .env on their own; plain tsx/vitest runs do
// not. Variables already set in the shell win over the file.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}
