// bun run seed — DemoSetup (BR2.1, BR2.2). Password comes from SEED_STAFF_PASSWORD in .env; never printed.
// bun run seed -- --sample-orders  also loads the opt-in demo sample (open session, cart, invite code, cancel request).
import { runKitchenSample } from "@app/core/demo-setup/kitchen-sample";
import {
  RecommendationsSampleError,
  runRecommendationsSample,
} from "@app/core/demo-setup/recommendations-sample";
import { runSampleOrders } from "@app/core/demo-setup/sample-orders";
import { runSeed, SeedError } from "@app/core/demo-setup/seed";
import { openDatabase } from "@app/db";
import { databasePath, fail } from "./lib/env.ts";

const password = process.env.SEED_STAFF_PASSWORD;
if (!password || password.trim() === "") fail("SEED_STAFF_PASSWORD is not set");
const withSample = process.argv.includes("--sample-orders");

const database = openDatabase(databasePath(), { migrate: true });
try {
  const report = await runSeed(database, password);
  console.log(`seed: done ${JSON.stringify(report)}`);
  if (withSample) {
    const sample = runSampleOrders(database);
    console.log(
      sample.created
        ? `seed: sample orders created ${JSON.stringify(sample)}`
        : "seed: sample orders skipped (table 1 already has an open session)",
    );
    // U5 (NFR8.15): a second session with every item status, a remade item, a Take away item and every cancel outcome.
    const kitchenSample = runKitchenSample(database);
    console.log(
      kitchenSample.created
        ? `seed: kitchen sample created ${JSON.stringify(kitchenSample)}`
        : "seed: kitchen sample skipped (table 2 already has an open session)",
    );
    // U7 (NFR8.17): 44 days of synthetic orders in a closed session, for Most Ordered and Often ordered together.
    const history = runRecommendationsSample(database);
    console.log(
      history.created
        ? `seed: recommendations history created ${JSON.stringify(history)}`
        : "seed: recommendations history skipped (already loaded, or no free table)",
    );
  }
} catch (error) {
  fail(
    error instanceof Error &&
      (error instanceof SeedError ||
        error.name === "SampleOrdersError" ||
        error instanceof RecommendationsSampleError)
      ? error.message
      : `seed failed: ${error instanceof Error ? error.message : String(error)}`,
  );
} finally {
  database.close();
}
