/**
 * Schedules the ChatGPT consumer runner on a cron schedule.
 * Default: every day at 9:00 AM.
 *
 *   npx tsx scripts/chatgpt-cron.ts
 *
 * Override schedule via CHATGPT_CRON env var (cron syntax):
 */
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import cron from "node-cron";
import { runAll } from "./chatgpt-runner";

const SCHEDULE = process.env.CHATGPT_CRON ?? "0 9 * * *"; // daily at 9:00 AM

console.log(`[cron] ChatGPT runner scheduled: "${SCHEDULE}"`);
console.log("[cron] Running once immediately on startup...\n");

// Run immediately on start, then on schedule
runAll().catch(console.error);

cron.schedule(SCHEDULE, () => {
  console.log(`[cron] Triggered at ${new Date().toISOString()}`);
  runAll().catch(console.error);
});
