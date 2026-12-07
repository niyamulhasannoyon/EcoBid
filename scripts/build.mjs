import { execSync } from "node:child_process";

function run(command, input) {
  execSync(command, {
    stdio: input ? ["pipe", "inherit", "inherit"] : "inherit",
    ...(input ? { input } : {}),
  });
}

run("prisma generate");

if (process.env.VERCEL === "1") {
  if (!process.env.DATABASE_URL) {
    console.warn("[build] Skipping prisma db push: DATABASE_URL is not set.");
  } else {
    console.log("[build] Preparing enum values before schema push...");
    try {
      run(
        "npx prisma db execute --stdin --schema prisma/schema.prisma",
        `ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'COLLECTOR';`,
      );
    } catch {
      // Ignore if enum already updated or fresh DB
    }

    try {
      run(
        "npx prisma db execute --stdin --schema prisma/schema.prisma",
        `DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'Notification') THEN
            DELETE FROM "Notification" WHERE "type"::text IN ('NEW_BID', 'BID_ACCEPTED', 'POST_SOLD', 'NEW_BID_MESSAGE');
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'WastePost') THEN
            UPDATE "WastePost" SET "status" = 'OPEN' WHERE "status"::text = 'BID_ACCEPTED';
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'User') THEN
            UPDATE "User" SET "role" = 'COLLECTOR' WHERE "role"::text = 'RECYCLER';
          END IF;
        END $$;`,
      );
    } catch {
      // Ignore if fresh DB
    }

    console.log("[build] Syncing database schema on Vercel (prisma db push)...");
    run("prisma db push --skip-generate --accept-data-loss");
    console.log("[build] Seeding default Hub, RewardConfig, and Benefits...");
    run("npx tsx prisma/seed.ts");
  }
}

run("next build");
