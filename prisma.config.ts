import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma Migrate needs a stable session for its PostgreSQL advisory lock.
function cliDatabaseUrl() {
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED;
  if (direct) return direct;

  const url = process.env.DATABASE_URL;
  if (!url || !/^postgres(ql)?:\/\//i.test(url)) return url;

  const parsed = new URL(url);
  if (!/^ep-[a-z0-9-]+-pooler\..+\.neon\.tech$/i.test(parsed.hostname)) return url;

  parsed.hostname = parsed.hostname.replace(/-pooler\./i, ".");
  return parsed.href;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: cliDatabaseUrl(),
  },
});
