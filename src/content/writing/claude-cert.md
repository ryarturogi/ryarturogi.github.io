---
published: 2026-10-09
note:
  written: 2026-12-25
  text: "I hold the Claude Certified Developer, Foundations certificate, dated September 2026."
  link:
    label: "Claude Certified Developer, Foundations"
    url: "https://www.credly.com/badges/be1f13ba-0b63-4787-8125-069a89e19d91/public_url"
---

## The PR that started this

Last week a PR of mine sat in review for two days because the agent panel I'd built kept losing the plot halfway through long sessions.

Not a CSS bug. Not a race condition. The context window was stuffed with tool results nobody needed, and the model was quietly dropping the stuff that mattered.

The fix took an afternoon. Figuring out _why_ took three days — and that gap is what got me looking at Anthropic's new certification track. I haven't sat a cert exam in years. Last one, the proctor made me show my ceiling on webcam.

So: is a Claude cert worth $125 and two hours of your life? Here's where I landed.

## Frontend isn't just components anymore

A big chunk of my week used to be: get the Figma, build the component, wire the props, ship.

Now it's streaming partial responses into the UI without layout jank. Rendering tool calls as they happen. Showing the user what the agent is _doing_ — not a spinner — so they trust it enough to let it keep going. Plugging MCP servers into the product so the agent touches real data instead of making it up.

That's still frontend work. It's just frontend work where half your state comes from a model.

For a lot of product teams, the Claude stack quietly became the default for this. Sonnet and Opus doing the heavy lifting, Claude Code in the terminal, a `CLAUDE.md` at the repo root so every agent session starts with the same ground rules, the Agent SDK when you need your own loop. MCP being an open protocol helps too — you're not betting the codebase on one vendor's plugin format.

## Three exams make up the Foundations track:

| Exam | Code | Price | Questions | Time |
| --- | --- | --- | --- | --- |
| Developer – Foundations | CCDV-F | $125 | 53 | 120 min |
| Architect – Foundations | CCAR-F | $125 | 60 | 120 min |
| Associate – Foundations | CCAO-F | $99 | 60 | 120 min |

Prices in USD.

There's also an Architect – Professional tier at $175 if you want to keep climbing.

The logistics:

- Proctored by Pearson VUE — OnVUE from home, or a local test center.
- Pass mark: 720 out of 1000.
- Valid for 12 months. Renewal is a free, non-proctored assessment on what's changed, not another paid exam.
- Up to 4 attempts per exam in a rolling 12 months, with 14, 30, then 90 days of cooldown between fails.
- Badge arrives via Credly — usually within minutes if you tested online.

Now the part most posts bury: **you can't register with a Gmail.** Booking runs through the Anthropic Partner Academy and needs a work email on the domain of a Claude Partner Network (CPN) org. Your company joins CPN, you use that email, you pay by card, then Pearson handles scheduling.

Not at a partner? Some third-party programs — Amotion AI with its Timo platform is one — let independent consultants sign a consulting agreement and register with an Amotion email. Read that agreement properly. You're joining a firm, not buying a voucher.

One thing worth knowing before you study: in the Developer guide, Applications and Integration is about a third of the weight. Claude Code? Roughly 3%. "I use Claude Code every day" is not a prep plan.

## "Certs are for sysadmins"

I rolled my eyes too. Certs used to mean memorizing port numbers for a job you'd never actually do.

This one lands differently for a boring reason: the field is so new there's no shared baseline yet. Everyone's an "AI engineer" now. Plenty of them have pasted prompts into a chat window and shipped whatever came back.

The exam goes after what separates that from prod work — structured outputs that don't break your parser, tool design, evaluating prompts instead of vibing on them, MCP integration, model selection and cost, security. The stuff you usually learn by getting burned.

Does a badge replace a portfolio? No. But when a recruiter is staring at 400 "AI-native" resumes, a proctored credential with a public verification link is a real filter.

Also: if your employer's a partner, certified headcount counts toward their CPN standing. Ask if they'll cover the fee before you pay it yourself.

## How I'd study

**Free stuff first.** Anthropic's Skilljar courses — Claude 101, Building with the Claude API, Introduction to MCP, Claude Code in Action. Partners also get exam-specific prep in the Partner Academy, and every exam has a published guide with domain weights. Read the guide before anything else. It tells you where the points are.

**Then mock exams.** FlashGenius, [CertificationPractice.com](https://CertificationPractice.com), a handful of Udemy practice tests. Use them to find gaps under a timer — not as gospel. They're third-party guesses at an exam none of them wrote.

**Then build.** This is what actually sticks:

- Write a tiny local MCP server — even a dumb one that reads your repo's design tokens — and hook it into Claude Code.
- Write a real `CLAUDE.md` for a repo you work in. Notice what changes when you're specific vs. vague.
- Use the Agent SDK to build a small loop with function calling, force JSON output, then try to break it.
- Blow up your context window on purpose. Then fix it. (Ask me how I know.)

**Then lurk.** Anthropic's cookbook and the MCP repos on GitHub, r/ClaudeAI, the Claude Discord. Somebody posted in July about passing all four exams — threads like that tell you more about how the exam _feels_ than any course.

## After you pass

- **Claim the Credly badge,** then use Credly's share button to push it into LinkedIn's Licenses & Certifications section. That way the verification link travels with it.
- **Pin it in Featured** — with a short post about what you built to prep. Skip the "thrilled to announce." Your MCP server is more interesting than the badge.
- **On the resume, pair it with proof.** Something like: "Claude Certified Developer – Foundations (2026). Built an agent UI with streaming tool states and MCP-backed data." Recruiters hiring for AI frontend and full-stack roles want both halves.
- **Calendar the renewal now.** Twelve months goes fast.

## That's it for this one

I'm leaning toward the Developer exam first. If I book it, I'll report back on whether the domain weights match what actually shows up.

Over to you: do you think AI certs like this will start replacing technical interviews — or just become one more checkbox before the take-home? Drop it in the comments. I read all of them.

Catch you next edition 🤓

## Sources

- [Anthropic Partner Academy – Certification FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications)
- [Pearson VUE – Claude Certification Program](https://www.pearsonvue.com/anthropic)
- [Cloud Authority – Claude certification specs](https://cloud-authority.com/the-complete-prep-guide-to-anthropic-s-claude-certifications-2026)
- [Claude Certification Guide – CCDV-F domain weights](https://claudecertificationguide.com/blog/claude-certified-developer-foundations-exam-guide)
- [Timo Labs – Amotion AI route](https://www.timolabs.dev/certifications/developer-foundations)
- [CloudThat – retake policy](https://www.cloudthat.com/resources/?p=79937)
