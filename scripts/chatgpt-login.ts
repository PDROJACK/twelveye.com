/**
 * Saves your existing ChatGPT session from your real Chrome profile.
 * Close Chrome before running, then re-open it after.
 *
 *   npm run chatgpt:login
 *
 * Saves auth state to scripts/.chatgpt-auth.json (gitignored).
 */
import { chromium } from "playwright";
import * as path from "path";
import * as os from "os";

const AUTH_FILE = path.join(__dirname, ".chatgpt-auth.json");

// macOS Chrome profile path — already has your session
const CHROME_USER_DATA = path.join(os.homedir(), "Library/Application Support/Google/Chrome");

async function main() {
  console.log("Opening your real Chrome profile (close Chrome first if it's open)...\n");

  const context = await chromium.launchPersistentContext(CHROME_USER_DATA, {
    channel: "chrome",
    headless: false,
    args: ["--profile-directory=Default"],
  });

  const page = await context.newPage();
  await page.goto("https://chat.openai.com/", { waitUntil: "domcontentloaded" });

  // Wait for the chat input — confirms we're logged in
  await page.locator("#prompt-textarea").waitFor({ state: "visible", timeout: 15_000 });
  console.log("Logged in. Saving session...");

  await context.storageState({ path: AUTH_FILE });
  console.log(`Session saved to ${AUTH_FILE}`);

  await context.close();
}

main().catch(console.error);
