# Twelveye — GEO Visibility Platform

Monitor your brand's visibility across AI language models — and know when you're losing ground to competitors.

---

## Dev

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Go-To-Market Plan

### Phase 1 — Waitlist + Cold Outreach (Week 1)

**Goal:** First 50-100 waitlist signups before opening access.

**1. Waitlist landing page**
- Headline: *"Monitor your brand's visibility across every major AI — and know when you're losing ground to competitors."*
- 3-bullet value prop
- Email capture with hook: *"Get early access + 30 days free"*

**2. Cold email to B2B prospects**
- Use Apollo.io (free tier: 50 exports/month) to find: VP Marketing / Head of SEO / Marketing Manager at SaaS companies (10-500 employees)
- Send 20-30/day from your personal domain (`you@twelveye.com`)
- Keep volume under 50/day on a new domain (warm-up period)

Cold email template:

> Subject: your brand in ChatGPT
>
> Hi [Name],
>
> Quick question — do you know if [Company] gets mentioned when someone asks ChatGPT or Perplexity for the best [their category]?
>
> Most teams don't. And a growing slice of B2B buyers are skipping Google entirely and just asking AI directly.
>
> I'm building Twelveye — it tracks how your brand appears in ChatGPT, Claude, Gemini, and Perplexity daily. Visibility score, share of voice vs. competitors, alerts when something changes.
>
> Early access is free for the first month. Would you want in?
>
> [Your name]

**3. Twitter/X daily posting** — 2 weeks of content already planned, post every day.

**4. Publish blog post 1** — GEO explainer. Share on Twitter + LinkedIn + relevant newsletters.

---

### Phase 2 — Warm the List (Week 2)

Send 2 emails to waitlist:

**Email 1 (Day 8):**
> Subject: what we're building
>
> [1 paragraph on what the product does + why you're building it]
>
> We're opening early access to the first 50 people on this list next week. First month is free.
>
> One ask: reply and tell me what question you'd want to track first. Takes 10 seconds and helps us set you up right.

**Email 2 (Day 12):**
> Subject: early access opens [date]
>
> We're opening Twelveye to the first 50 people on [date].
>
> [3 bullets on the product + free month]
>
> Reply "yes" and I'll personally send you the invite link.

Replies = high-intent users = first real customers.

---

### Phase 3 — Early Access (Week 3)

- Invite everyone who replied "yes" to email 2
- Onboard each person manually — Loom walkthrough if needed
- Ask 3 questions after day 3: What did you track first? Was setup clear? What's missing?
- Fix the top 1-2 issues immediately
- Continue cold email outreach (20-30/day)
- Twitter: share early results anonymously to build social proof

---

### Phase 4 — Product Hunt (Week 4)

By week 4 you'll have 50-100 users, 200-500 person list, and a growing Twitter presence. That's a launchable position.

**PH listing:**
- Tagline options:
  - *"Like rank tracking — but for ChatGPT, Claude, and Gemini"*
  - *"See how your brand appears in AI answers. Daily."*
  - *"Track your brand's AI visibility before your competitors do"*
- Assets needed: screenshots, 60-second demo GIF or video, polished description

**Launch day:**
- Email full list the morning of: *"We're live on Product Hunt today — if you've found Twelveye useful, an upvote takes 10 seconds: [link]"*
- Tweet about the launch + ask Twitter audience
- Engage with every PH comment all day
- Direct PH traffic to trial signup

---

## Launch Checklist

### Week 1
- [ ] Waitlist landing page live
- [ ] Email capture connected (Resend / Loops / Mailchimp)
- [ ] Apollo.io set up, first 100 contacts exported
- [ ] First cold email batch sent (20-30)
- [ ] Blog post 1 published + shared on Twitter
- [ ] Twitter posting starts

### Week 2
- [ ] Email 1 sent to waitlist
- [ ] Email 2 sent (early access announcement)
- [ ] Cold email ongoing (20-30/day)
- [ ] Blog post 2 published

### Week 3
- [ ] Early access invites sent to "yes" replies
- [ ] Manual onboarding of first 20-50 users
- [ ] Feedback collected + top issues fixed
- [ ] Blog post 3 published

### Week 4
- [ ] PH listing created and reviewed
- [ ] Early users briefed on launch day
- [ ] Launch email drafted for full list
- [ ] PH live — engage all day
- [ ] Follow-up email to PH traffic with trial CTA

---

## Content

### Blog (`src/content/blog/`)

Add new posts as `.mdx` files with this frontmatter:

```yaml
---
title: "Post Title"
description: "One-sentence description for SEO and index page."
date: "2026-03-16"
category: "GEO"
readingTime: "6 min read"
---
```

Published posts:
- `what-is-generative-engine-optimization.mdx`
- `what-is-answer-engine-optimization.mdx`
- `how-llms-decide-which-brands-to-recommend.mdx`

### Twitter/X Content Pillars

| Pillar | Frequency | Purpose |
|--------|-----------|---------|
| GEO/AEO education | 3x/week | Authority + discoverability |
| LLM observations & data | 2x/week | Shareable, builds credibility |
| Building in public | 1x/week | Community + waitlist converts |
| Hot takes | 1x/week | Reach + follower growth |

---

## ICP

**Target companies:** B2B SaaS (Series A-C), digital agencies (5+ clients), mid-market brands in AI-researched categories.

**Decision-makers:** VP Marketing, Head of SEO/Growth, Marketing Manager, Content Strategist.

**Anti-persona:** Solopreneurs, pre-product startups with no brand presence, teams with no one owning GEO.

---

## Pricing

| Tier | Price | Questions | Brands | LLMs |
|------|-------|-----------|--------|------|
| Starter | $49/mo | 25 | 1 | 4 |
| Pro | $99/mo | 100 | 3 | 7 |
| Agency | $199/mo | 500 | 10 | 7 |

---

## Key Objection Responses

| Objection | Response |
|-----------|----------|
| "I can just check ChatGPT myself" | One model, one question, once. We track 7 models × your question library × daily. No trend data from manual checks. |
| "I don't know if GEO is real yet" | LLMs already drive B2B discovery. Brands that appear in those answers compound their advantage. |
| "We don't have budget" | $49/mo — below most SEO tools. Only signal for whether GEO efforts are translating to AI visibility. |
| "We're already doing GEO content" | Content helps. But GEO is about what the internet says about you across forums, reviews, and third-party coverage. Only tracking tells you if it's working. |
