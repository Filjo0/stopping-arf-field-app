# StreapAhead | Two-minute pitch

**One line**

StreapAhead helps remote health services distinguish a busier clinic from a possible change in Strep A, plan supplies and decide what to share.

**Set up**

Open the [demo](https://filjo0.github.io/stopping-arf-field-app/), choose **Reset view**, then **Start guided demo**. One presenter can speak while another advances the six steps. The text in italics is a stage direction. Allow a minute afterwards for questions.

## 0:00–0:23 · 1 · The decision

*Expand See monthly demand and climate limits.*

Imagine you run a remote clinic. Twice as many Strep A tests come back positive. Do you order more cartridges, ask the public health team to investigate, or both?

StreapAhead starts with a second question. How many tests did we run?

Across 24 tropical communities in this synthetic dataset, estimated testing volume in February was 2.3 times August’s. Across the network, we found no clear seasonal change in positivity.

## 0:23–0:38 · 2 · Prepare

*Next. Change Supply buffer from 20 to 30.*

Here a clinic manager can change the supply buffer and see how many cartridges to plan for. This is a historical exercise. We can see a calendar pattern. We don’t have weather measurements to explain it.

## 0:38–0:58 · 3 · Test the alarm

*Next. Point to the regional simulation.*

We simulated a surge in testing while infection stayed flat. A count-based alarm fired in 84% of those regional simulations. Tracking test volume and positivity separately brought that down to 2.4%. Staff can still inspect the evidence behind a signal.

## 0:58–1:18 · 4 · Follow care

*Next. Point to the same-day tile.*

Now look at NT Region A. From September to November, 70 visits had a positive result. Treatment was recorded for 63, including 44 on the day of the visit. That’s 63% of all positive visits. Seven positive visits have no treatment recorded. We cannot tell from a blank field what care someone received.

## 1:18–1:39 · 5 · Test the intervention

*Next. Highlight the September 2023 cohort.*

Did rapid testing help? In the largest rollout group, the same-day treatment rate improved by 38.3 percentage points more than in communities still waiting. We checked every eligible rollout month. Twelve of thirteen pointed the same way, but the groups overlap and some are tiny. We can’t claim causation.

## 1:39–2:00 · 6 · Return the decision to the service

*Next. Show the draft and the disabled community download. Leave the decision to the reviewer.*

A clinic team can edit this summary, check small counts and approve the exact wording. Change a word and the release locks again.

Our next step is to design that process with Aboriginal Health Practitioners and an Aboriginal Community Controlled Health Organisation. The service decides what needs investigation, what to prepare and what leaves the clinic.

---

## If you only have 30 seconds

When positive tests double, a clinic needs to know whether testing doubled too. StreapAhead separates the two signals. In synthetic regional testing surges, that reduced false alarms from 84% to 2.4%. A manager can then plan supplies, review treatment records and approve a plain-language summary. We want the people closest to the community to decide what happens next.

## Questions worth rehearsing

**Can you show fewer cases of acute rheumatic fever (ARF)?**

No. Only 49 of 7,702 synthetic episodes link back to a Strep A visit. We need governed linkage and follow-up before investigating that outcome.

**Why use a comparison group if you avoid ranking communities?**

We pool groups by rollout date and compare changes across the same months. We never publish a league table. Matching months helps with seasonal timing. It cannot remove all differences between groups.

**What could the warning system miss?**

A low-testing clinic can have too little evidence to detect a change. The regional simulation describes one scenario. Check sensitivity, delays and coverage before applying any threshold in practice.

**Is this safe for real records?**

This is a synthetic prototype. The browser stores approvals locally. Real use would require service-controlled infrastructure, authenticated roles, community governance, disclosure review and an independently verifiable audit trail.

**Where does AI fit?**

The public version drafts text from a template. The local version can ask a locally running model to rephrase aggregate figures. The calculations are deterministic. A person checks the wording and numbers.

**If connectivity fails**

Open the saved clinic HTML. Show Clinic view, Did rapid testing help? and How well it works. The standalone report includes analysis tabs that the integrated app places under Early warning.
