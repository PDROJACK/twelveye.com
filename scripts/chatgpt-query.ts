/**
 * Query consumer-facing ChatGPT and capture the response.
 * Exports queryChatGPT() for use in runners.
 *
 * CLI usage:
 *   npx tsx scripts/chatgpt-query.ts "What is the best project management tool?"
 *
 * Requires scripts/.chatgpt-auth.json — run chatgpt-login.ts first.
 */
import { chromium, type BrowserContext } from "playwright";
import * as path from "path";
import * as fs from "fs";

const AUTH_FILE = path.join(__dirname, ".chatgpt-auth.json");
const RESPONSE_DONE_TIMEOUT_MS = 60_000;

export async function queryChatGPT(
  question: string,
  context?: BrowserContext
): Promise<string> {
  if (!fs.existsSync(AUTH_FILE)) {
    throw new Error("No auth file found. Run: npx tsx scripts/chatgpt-login.ts");
  }

  const ownBrowser = !context;
  const browser = ownBrowser ? await chromium.launch({ headless: false, channel: "chrome" }) : null;
  const ctx = context ?? await browser!.newContext({ storageState: AUTH_FILE });
  const page = await ctx.newPage();

  try {
    await page.goto("https://chat.openai.com/", { waitUntil: "domcontentloaded" });

    const input = page.locator("#prompt-textarea");
    await input.waitFor({ state: "visible", timeout: 15_000 });
    await input.click();
    await input.fill(question);
    await page.keyboard.press("Enter");

    // Wait for send button to re-enable (streaming complete)
    const sendButton = page.locator('button[data-testid="send-button"]');
    await sendButton.waitFor({ state: "visible", timeout: 5_000 }).catch(() => {});
    await page.waitForFunction(
      (btn) => btn && !btn.hasAttribute("disabled") && !(btn as HTMLButtonElement).disabled,
      await sendButton.elementHandle(),
      { timeout: RESPONSE_DONE_TIMEOUT_MS }
    );

    // Small buffer for final tokens to render
    await page.waitForTimeout(1_000);

    const messages = page.locator('[data-testid^="conversation-turn-"]');
    const count = await messages.count();
    const responseText = await messages.nth(count - 1).innerText();
    return responseText.trim();
  } finally {
    await page.close();
    if (ownBrowser) await browser!.close();
  }
}

// CLI entrypoint
if (require.main === module) {
  const question = process.argv[2];
  if (!question) {
    console.error('Usage: npx tsx scripts/chatgpt-query.ts "your question here"');
    process.exit(1);
  }
  console.log(`Asking ChatGPT: "${question}"\n`);
  queryChatGPT(question)
    .then((r) => { console.log("=== ChatGPT Response ===\n"); console.log(r); })
    .catch((err) => { console.error("Error:", err.message); process.exit(1); });
}
