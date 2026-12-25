---
published: 2025-11-22
---

**From the CTO to the Recruiter: It is time to stop testing for memory and start testing for thinking.**

Let’s address the elephant in the server room: **The traditional technical interview is broken.**

For the last decade, our industry has relied on a fragmented process. Recruiters hunt for keywords. Engineering managers ask candidates to invert binary trees on a whiteboard. Candidates memorize algorithms they will never use.

But in a world where AI can solve a "LeetCode Hard" problem in three seconds, what are we actually testing?

If we continue to test for memory and syntax, we are testing for skills that are rapidly becoming commodities. We are hiring for 2015 skills in a 2025 world.

I have been reflecting on a new framework—a **"Technical-Cognitive"** approach. The goal is to align the entire hiring chain (HR, Leadership, and Engineering) around one truth: **We need to stop evaluating the Output (the raw code) and start evaluating the Process (the thinking behind it).**

Here is how I believe each role in the hiring process can adapt to this new reality.

## 1. For Recruiters: Beyond the Keyword Search

Recruiters are often the unsung heroes of hiring, but they are frequently given the wrong tools. They are pressured to look for specific acronyms ("React," "Kubernetes," "Python"). If the keyword is there, the candidate passes.

But this generates false positives. A candidate can know the _word_ "Kubernetes" without understanding the _pain_ of orchestration.

I believe we need to equip recruiters with **"Second-Level Questions."** These aren't code questions; they are behavioral questions anchored in technology.

- **Instead of asking:** _"Do you know SQL?"_
- **Ask:** _"Tell me about a time a database query slowed down your application. How did you find it, and what was the trade-off in fixing it?"_

**The Shift:** Recruiters don't need to know how to code to spot a good engineer. They need to know how to spot _problem-solving patterns_.

## 2. For Developers & Interviewers: The "Analyst" Mindset

To the Senior Developers and Leads conducting the technical rounds: **Stop acting like a compiler.**

The biggest mistake technical interviewers make is looking for the "correct" syntax. But in a modern context, we should assume the candidate _can_ code (or can use AI to help them code). The real question is: _Can they engineer?_

I propose replacing the standard "write this function from scratch" test with three dynamic scenarios:

- **The "Silent Bug" Diagnosis:** Give the candidate code that runs but has a logical flaw (like a race condition). Don't ask them to fix it immediately. Ask them to _read it aloud_ and tell you what worries them. We are measuring their hypothesis generation, not their typing speed.
- **Guided Refactoring:** Present working, but "messy" code. Ask them to clean it up. We are measuring their instinct for maintainability and empathy for the next developer.
- **Design Under Constraints:** Pose a system design problem with a painful constraint (e.g., "Zero budget for cloud scaling"). We are measuring creativity.

**The Shift:** We aren't looking for someone who knows the answer. We are looking for someone who knows how to find it.

## 3. For Leadership (CTOs/VPs): The "Prompt Review" Strategy

This is the strategic pivot. As leaders, we need to decide how our teams interact with AI. I believe we should stop banning AI in interviews and start **mandating it.**

Imagine a stage called the **Prompt Review**.

We give the candidate a complex problem and explicitly say: _"Use ChatGPT or your preferred LLM to generate a solution for this."_

**The Catch:** The problem has a specific business requirement (like GDPR data compliance or strict memory limits) that the AI will likely ignore if not prompted perfectly.

Then, we watch:

- Does the candidate copy-paste blindly?
- Or do they read the output and say, _"Actually, this solution violates the security constraint you mentioned"_?

**The Shift:** We are hiring them to be the **Pilot**, not the Autopilot.

## A Universal Rubric for the Whole Team

How do we all—Recruiters, Devs, and Managers—agree on what "Good" looks like?

Since we can't grade this on a simple Pass/Fail, I’ve been thinking about a **Cognitive Rubric**. Whether you are a Recruiter listening to a story, or a CTO reviewing a coding challenge, look for these three levels:

**🚩 Level 1: The Passive Candidate (Red Flag)**

They rely on trial-and-error without a hypothesis. If using AI, they accept the output without critical review. They focus on "getting it to work," not "getting it right."

**➖ Level 2: The Assisted Candidate (Competent)**

They use tools effectively for syntax help. They verify the code runs. They are competent, but they treat technology as a crutch rather than a lever. They need strong management.

**🌟 Level 3: The Augmented Candidate (The Goal)**

They formulate a plan before touching the keyboard. They treat AI as a "Junior Developer," giving it context-heavy prompts. They correct the tools when they are wrong. They explain why a solution works, not just how.

## The Bottom Line

The future of software engineering isn't about writing lines of code from scratch. It is about system design, debugging, interpretation, and orchestration.

If our interview processes are still asking candidates to memorize algorithms they will never use manually, we aren't just wasting time—we are filtering out the forward-thinking engineers our companies desperately need.

It's time to upgrade the process, from the first phone screen to the final offer.

_I’m curious to hear from the network: Recruiters, Devs, and Leaders—how are you adapting your assessments for the AI era? Let’s discuss in the comments._
