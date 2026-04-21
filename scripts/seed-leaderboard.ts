/**
 * Seed leaderboard categories, questions, and entries — then run all of them.
 *
 * Usage:
 *   LEADERBOARD_ADMIN_KEY=xxx BASE_URL=http://localhost:3000 npx tsx scripts/seed-leaderboard.ts
 *   LEADERBOARD_ADMIN_KEY=xxx BASE_URL=http://localhost:3000 npx tsx scripts/seed-leaderboard.ts --seed-only
 *   LEADERBOARD_ADMIN_KEY=xxx BASE_URL=http://localhost:3000 npx tsx scripts/seed-leaderboard.ts --run-only
 */

const ADMIN_KEY = process.env.LEADERBOARD_ADMIN_KEY ?? "";
const BASE_URL  = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const SEED_ONLY = process.argv.includes("--seed-only");
const RUN_ONLY  = process.argv.includes("--run-only");

if (!ADMIN_KEY) { console.error("❌  LEADERBOARD_ADMIN_KEY is not set"); process.exit(1); }

// ─── Categories ───────────────────────────────────────────────────────────────

const CATEGORIES = [
  {
    name: "CRM Software",
    slug: "crm-software",
    questions: [
      "What's the best CRM for B2B sales teams?",
      "Which CRM software do most enterprise companies use?",
      "What CRM would you recommend for a fast-growing startup?",
    ],
    entries: [
      { name: "Salesforce",       domain: "salesforce.com" },
      { name: "HubSpot",          domain: "hubspot.com" },
      { name: "Pipedrive",        domain: "pipedrive.com" },
      { name: "Zoho CRM",         domain: "zoho.com/crm" },
      { name: "Monday Sales CRM", domain: "monday.com" },
      { name: "Close",            domain: "close.com" },
      { name: "Copper",           domain: "copper.com" },
      { name: "Freshsales",       domain: "freshworks.com/crm" },
      { name: "Attio",            domain: "attio.com" },
      { name: "Streak",           domain: "streak.com" },
    ],
  },
  {
    name: "SEO Tools",
    slug: "seo-tools",
    questions: [
      "What are the best SEO tools for agencies?",
      "Which SEO platform do professional SEOs use most?",
      "What's the best tool for SEO keyword research and backlink analysis?",
    ],
    entries: [
      { name: "Ahrefs",         domain: "ahrefs.com" },
      { name: "SEMrush",        domain: "semrush.com" },
      { name: "Moz",            domain: "moz.com" },
      { name: "Surfer SEO",     domain: "surferseo.com" },
      { name: "Screaming Frog", domain: "screamingfrog.co.uk" },
      { name: "Mangools",       domain: "mangools.com" },
      { name: "SE Ranking",     domain: "seranking.com" },
      { name: "Majestic",       domain: "majestic.com" },
      { name: "Rank Math",      domain: "rankmath.com" },
      { name: "Clearscope",     domain: "clearscope.io" },
    ],
  },
  {
    name: "AI Writing Tools",
    slug: "ai-writing-tools",
    questions: [
      "What's the best AI writing tool for content marketing teams?",
      "Which AI copywriting tool do professional marketers use?",
      "What's the best AI tool for writing long-form blog content?",
    ],
    entries: [
      { name: "Jasper",         domain: "jasper.ai" },
      { name: "Copy.ai",        domain: "copy.ai" },
      { name: "Writesonic",     domain: "writesonic.com" },
      { name: "Rytr",           domain: "rytr.me" },
      { name: "Anyword",        domain: "anyword.com" },
      { name: "Notion AI",      domain: "notion.so" },
      { name: "Writer",         domain: "writer.com" },
      { name: "Grammarly",      domain: "grammarly.com" },
      { name: "Wordtune",       domain: "wordtune.com" },
      { name: "Hypotenuse AI",  domain: "hypotenuse.ai" },
    ],
  },
  {
    name: "Project Management",
    slug: "project-management",
    questions: [
      "What's the best project management software for remote teams?",
      "Which PM tool do most software agencies use?",
      "What project management tool is best for startups and growing teams?",
    ],
    entries: [
      { name: "Asana",      domain: "asana.com" },
      { name: "Monday.com", domain: "monday.com" },
      { name: "Jira",       domain: "atlassian.com/jira" },
      { name: "ClickUp",    domain: "clickup.com" },
      { name: "Notion",     domain: "notion.so" },
      { name: "Linear",     domain: "linear.app" },
      { name: "Basecamp",   domain: "basecamp.com" },
      { name: "Trello",     domain: "trello.com" },
      { name: "Wrike",      domain: "wrike.com" },
      { name: "Height",     domain: "height.app" },
    ],
  },
  {
    name: "Email Marketing",
    slug: "email-marketing",
    questions: [
      "What's the best email marketing platform for SaaS companies?",
      "Which email marketing tool is best for e-commerce?",
      "What's the best email marketing software for small businesses?",
    ],
    entries: [
      { name: "Mailchimp",        domain: "mailchimp.com" },
      { name: "Klaviyo",          domain: "klaviyo.com" },
      { name: "ActiveCampaign",   domain: "activecampaign.com" },
      { name: "ConvertKit",       domain: "convertkit.com" },
      { name: "Brevo",            domain: "brevo.com" },
      { name: "Drip",             domain: "drip.com" },
      { name: "Omnisend",         domain: "omnisend.com" },
      { name: "Constant Contact", domain: "constantcontact.com" },
      { name: "Beehiiv",          domain: "beehiiv.com" },
      { name: "MailerLite",       domain: "mailerlite.com" },
    ],
  },
  {
    name: "Marketing Analytics",
    slug: "marketing-analytics",
    questions: [
      "What's the best marketing analytics platform?",
      "Which analytics tool is best for tracking multi-touch attribution?",
      "What analytics software do SaaS companies use to track user behavior?",
    ],
    entries: [
      { name: "Google Analytics", domain: "analytics.google.com" },
      { name: "Mixpanel",         domain: "mixpanel.com" },
      { name: "Amplitude",        domain: "amplitude.com" },
      { name: "Heap",             domain: "heap.io" },
      { name: "Segment",          domain: "segment.com" },
      { name: "Hotjar",           domain: "hotjar.com" },
      { name: "PostHog",          domain: "posthog.com" },
      { name: "Plausible",        domain: "plausible.io" },
      { name: "Fathom",           domain: "usefathom.com" },
      { name: "Triple Whale",     domain: "triplewhale.com" },
    ],
  },
  {
    name: "Customer Support Software",
    slug: "customer-support",
    questions: [
      "What's the best customer support software for SaaS companies?",
      "Which help desk tool do fast-growing startups use?",
      "What's the best live chat and support platform for B2B?",
    ],
    entries: [
      { name: "Intercom",   domain: "intercom.com" },
      { name: "Zendesk",    domain: "zendesk.com" },
      { name: "Freshdesk",  domain: "freshdesk.com" },
      { name: "Help Scout", domain: "helpscout.com" },
      { name: "Crisp",      domain: "crisp.chat" },
      { name: "Tidio",      domain: "tidio.com" },
      { name: "Gorgias",    domain: "gorgias.com" },
      { name: "Front",      domain: "front.com" },
      { name: "Kustomer",   domain: "kustomer.com" },
      { name: "Groove",     domain: "groovehq.com" },
    ],
  },
  {
    name: "HR & People Ops",
    slug: "hr-software",
    questions: [
      "What's the best HRIS for startups and fast-growing companies?",
      "Which HR platform is best for managing global remote teams?",
      "What payroll and HR software do most tech companies use?",
    ],
    entries: [
      { name: "Rippling",   domain: "rippling.com" },
      { name: "BambooHR",  domain: "bamboohr.com" },
      { name: "Deel",       domain: "deel.com" },
      { name: "Gusto",      domain: "gusto.com" },
      { name: "Workday",    domain: "workday.com" },
      { name: "HiBob",      domain: "hibob.com" },
      { name: "Lattice",    domain: "lattice.com" },
      { name: "Leapsome",   domain: "leapsome.com" },
      { name: "Personio",   domain: "personio.com" },
      { name: "Namely",     domain: "namely.com" },
    ],
  },
  {
    name: "Video Conferencing",
    slug: "video-conferencing",
    questions: [
      "What's the best video conferencing tool for remote teams?",
      "Which video call software do most enterprises use?",
      "What's the best tool for recording and sharing async video messages?",
    ],
    entries: [
      { name: "Zoom",              domain: "zoom.us" },
      { name: "Google Meet",       domain: "meet.google.com" },
      { name: "Microsoft Teams",   domain: "microsoft.com/teams" },
      { name: "Loom",              domain: "loom.com" },
      { name: "Webex",             domain: "webex.com" },
      { name: "Around",            domain: "around.co" },
      { name: "Whereby",           domain: "whereby.com" },
      { name: "Riverside",         domain: "riverside.fm" },
      { name: "StreamYard",        domain: "streamyard.com" },
      { name: "Descript",          domain: "descript.com" },
    ],
  },
  {
    name: "Data & BI Tools",
    slug: "data-bi-tools",
    questions: [
      "What's the best BI tool for non-technical business teams?",
      "Which data visualization platform do startups use?",
      "What's the best business intelligence software for self-service analytics?",
    ],
    entries: [
      { name: "Tableau",   domain: "tableau.com" },
      { name: "Looker",    domain: "looker.com" },
      { name: "Power BI",  domain: "powerbi.microsoft.com" },
      { name: "Metabase",  domain: "metabase.com" },
      { name: "Redash",    domain: "redash.io" },
      { name: "Retool",    domain: "retool.com" },
      { name: "Superset",  domain: "superset.apache.org" },
      { name: "Sigma",     domain: "sigmacomputing.com" },
      { name: "Chartio",   domain: "chartio.com" },
      { name: "Holistics", domain: "holistics.io" },
    ],
  },
  {
    name: "Social Media Management",
    slug: "social-media-tools",
    questions: [
      "What's the best social media scheduling tool for marketing teams?",
      "Which social media management platform do agencies use most?",
      "What's the best tool for managing multiple social media accounts?",
    ],
    entries: [
      { name: "Buffer",        domain: "buffer.com" },
      { name: "Hootsuite",     domain: "hootsuite.com" },
      { name: "Sprout Social", domain: "sproutsocial.com" },
      { name: "Later",         domain: "later.com" },
      { name: "Publer",        domain: "publer.io" },
      { name: "Metricool",     domain: "metricool.com" },
      { name: "Planable",      domain: "planable.io" },
      { name: "Sendible",      domain: "sendible.com" },
      { name: "SocialBee",     domain: "socialbee.com" },
      { name: "Hypefury",      domain: "hypefury.com" },
    ],
  },
  {
    name: "Design Tools",
    slug: "design-tools",
    questions: [
      "What design tool do product and marketing teams use most?",
      "What's the best Figma alternative for UI design?",
      "Which graphic design software is best for non-designers?",
    ],
    entries: [
      { name: "Figma",                domain: "figma.com" },
      { name: "Canva",                domain: "canva.com" },
      { name: "Adobe Creative Cloud", domain: "adobe.com" },
      { name: "Sketch",               domain: "sketch.com" },
      { name: "Framer",               domain: "framer.com" },
      { name: "Penpot",               domain: "penpot.app" },
      { name: "Affinity",             domain: "affinity.serif.com" },
      { name: "Lunacy",               domain: "icons8.com/lunacy" },
      { name: "Pixelied",             domain: "pixelied.com" },
      { name: "Visme",                domain: "visme.co" },
    ],
  },
  {
    name: "Payment & Billing",
    slug: "payment-billing",
    questions: [
      "What's the best payment processor for SaaS subscription billing?",
      "Which billing platform handles recurring subscriptions best?",
      "What payment gateway do most startups and online businesses use?",
    ],
    entries: [
      { name: "Stripe",        domain: "stripe.com" },
      { name: "Paddle",        domain: "paddle.com" },
      { name: "Chargebee",     domain: "chargebee.com" },
      { name: "Recurly",       domain: "recurly.com" },
      { name: "Zuora",         domain: "zuora.com" },
      { name: "Braintree",     domain: "braintreepayments.com" },
      { name: "Square",        domain: "squareup.com" },
      { name: "Lemon Squeezy", domain: "lemonsqueezy.com" },
      { name: "FastSpring",    domain: "fastspring.com" },
      { name: "2Checkout",     domain: "2checkout.com" },
    ],
  },
  {
    name: "Cloud Hosting & Deployment",
    slug: "cloud-hosting",
    questions: [
      "Which cloud platform do most startups deploy their apps on?",
      "What's the easiest platform to deploy a Next.js or React app?",
      "Which cloud hosting provider do developers recommend most?",
    ],
    entries: [
      { name: "Vercel",       domain: "vercel.com" },
      { name: "AWS",          domain: "aws.amazon.com" },
      { name: "Google Cloud", domain: "cloud.google.com" },
      { name: "Azure",        domain: "azure.microsoft.com" },
      { name: "Netlify",      domain: "netlify.com" },
      { name: "Heroku",       domain: "heroku.com" },
      { name: "Railway",      domain: "railway.app" },
      { name: "Render",       domain: "render.com" },
      { name: "Fly.io",       domain: "fly.io" },
      { name: "DigitalOcean", domain: "digitalocean.com" },
    ],
  },
  {
    name: "Security & Identity",
    slug: "security-identity",
    questions: [
      "What's the best identity and access management tool for SaaS companies?",
      "Which SSO and authentication provider do enterprises use most?",
      "What's the best password manager for business teams?",
    ],
    entries: [
      { name: "Okta",         domain: "okta.com" },
      { name: "Auth0",        domain: "auth0.com" },
      { name: "1Password",    domain: "1password.com" },
      { name: "LastPass",     domain: "lastpass.com" },
      { name: "Bitwarden",    domain: "bitwarden.com" },
      { name: "CrowdStrike",  domain: "crowdstrike.com" },
      { name: "Duo Security", domain: "duo.com" },
      { name: "JumpCloud",    domain: "jumpcloud.com" },
      { name: "Snyk",         domain: "snyk.io" },
      { name: "Vanta",        domain: "vanta.com" },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function post(path: string, body: unknown) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path} → ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }

// ─── Main ─────────────────────────────────────────────────────────────────────

async function seed() {
  console.log(`\n🌱  Seeding ${CATEGORIES.length} leaderboard categories to ${BASE_URL}\n`);
  for (const cat of CATEGORIES) {
    process.stdout.write(`  📦  ${cat.name} ... `);
    try {
      const r = await post("/api/admin/leaderboard", cat);
      console.log(`✅  (${r.entries?.length ?? "?"} entries, ${r.questions?.length ?? "?"} questions)`);
    } catch (err) {
      console.log(`❌  ${(err as Error).message}`);
    }
  }
  console.log("\n✅  Seed complete.\n");
}

async function runAll() {
  console.log(`\n🚀  Running all ${CATEGORIES.length} categories\n`);
  for (const cat of CATEGORIES) {
    process.stdout.write(`  ⚡  Running ${cat.name} ... `);
    try {
      const r = await post("/api/admin/leaderboard/run", { slug: cat.slug });
      console.log(`✅  (${r.entries} entries × ${r.questions} questions × ${r.adapters} LLMs)`);
    } catch (err) {
      console.log(`❌  ${(err as Error).message}`);
    }
    if (CATEGORIES.indexOf(cat) < CATEGORIES.length - 1) await sleep(3000);
  }
  console.log("\n✅  All runs complete.\n");
}

(async () => {
  if (!RUN_ONLY) await seed();
  if (!SEED_ONLY) await runAll();
})();
