import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { PrismaClient } from "./generated/prisma/client.js";

export async function openDatabase(directory: string) {
  const postgres = new PGlite(directory);
  try {
    for (const name of [
      "001_checkpoint", "002_resources", "003_builds", "004_adventure", "005_voyage", "006_players",
      "007_shop",
    ]) {
      const migration = new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url);
      await postgres.exec(await readFile(migration, "utf8"));
    }
    const prisma = new PrismaClient({ adapter: new PrismaPGlite(postgres) });
    await prisma.$connect();
    return {
      prisma,
      async close() {
        await prisma.$disconnect();
        await postgres.close();
      },
    };
  } catch (error) {
    await postgres.close();
    throw error;
  }
}
