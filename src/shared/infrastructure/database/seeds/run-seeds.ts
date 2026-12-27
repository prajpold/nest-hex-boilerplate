import fg from "fast-glob";
import * as path from "path";
import "reflect-metadata";

import dataSource from "@shared/infrastructure/database/data-source";

import { Seeder } from "./seeder.interface";

type SeederConstructor = new () => Seeder;

const compareStrings = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The NN- prefix of the file name sets the order across modules. The path only breaks ties. */
const compareSeederFiles = (a: string, b: string): number =>
  compareStrings(path.basename(a), path.basename(b)) || compareStrings(a, b);

async function discoverSeeders(): Promise<SeederConstructor[]> {
  const pattern = path
    .join(__dirname, "../../../../modules/**/*.seeder.{ts,js}")
    .replace(/\\/g, "/");
  const files = (await fg(pattern, { absolute: true })).sort(compareSeederFiles);

  const seederClasses: SeederConstructor[] = [];

  for (const file of files) {
    // `tsconfig-paths/register` resolves project aliases for CommonJS imports.
    // Native dynamic `import()` bypasses that hook, so seeders using aliases fail.
    const seederModule: Record<string, unknown> = require(file);

    for (const exported of Object.values(seederModule)) {
      const isSeederClass =
        typeof exported === "function" && typeof exported.prototype?.run === "function";

      if (isSeederClass) {
        seederClasses.push(exported as SeederConstructor);
      }
    }
  }

  return seederClasses;
}

async function runSeeds() {
  await dataSource.initialize();
  const seeders = await discoverSeeders();

  console.log(`Discovered ${seeders.length} seeder(s).`);

  for (const SeederClass of seeders) {
    console.log(`  → ${SeederClass.name}`);
    await new SeederClass().run(dataSource);
  }

  console.log("Seeding complete.");
  await dataSource.destroy();
}

runSeeds().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});
