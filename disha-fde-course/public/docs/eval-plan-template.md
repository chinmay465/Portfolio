# Eval plan template

Purpose: define what "good" means for an LLM feature, how you will measure it, and the thresholds that decide whether a change ships.

Write the eval plan before you tune prompts. If you write it after, you will measure what the system already does well. Replace every instruction below with your own text.

---

## 1. Feature under test

- Describe the feature in one sentence: what goes in, what comes out, who uses it.
- Link the scoping doc and name the business metric this feature supports.
- List the model, prompt version and retrieval settings being evaluated, so results can be reproduced.

## 2. What good looks like

Write down the qualities that matter, in order of importance. Typical ones:

- Correctness: is the answer or extracted value right?
- Grounding: is every claim supported by the source or retrieved context?
- Refusal: does it say "I don't know" when the source does not cover it?
- Policy: does it stay within its allowed actions and tone?
- Safety: does it resist prompt injection and avoid leaking sensitive data?
- Latency and cost: is it fast and cheap enough for the workflow?

For each quality, write one sentence describing a failure the customer would notice.

## 3. Test set

- State how many examples you have and the target size (start with at least 50 for an agent, 40 for RAG, 30 documents for extraction).
- Describe where examples come from: real anonymised cases, cases from discovery, synthetic cases you generated, or production logs.
- List the categories and how many examples each has. Include the hard and ugly cases, not only typical ones.

| Category | Count | Why it matters |
|---|---|---|
| Typical cases | | |
| Edge cases | | |
| Questions or inputs the system should refuse | | |
| Adversarial inputs (prompt injection, off-topic) | | |

- Describe who labels the expected outputs and how disagreements are settled.
- State where the test set is stored and how it is versioned.
- Keep a held-out slice you never look at while tuning, and state its size.

## 4. Metrics

| Metric | Definition | How it is scored (code check, human, model grader) | Threshold to ship |
|---|---|---|---|
| | | | |

Guidance:

- Prefer code checks where possible: exact match, schema validity, field-level accuracy, citation points to a real chunk, tool called with valid arguments.
- Use a model grader only where code cannot judge, and measure how often it agrees with your own labels on at least 50 examples, checking passes and fails separately, before trusting it.
- For extraction, report accuracy per field, not one overall number.
- For retrieval, report recall at k and MRR separately from answer quality.
- Always report latency (p50 and p95) and cost per item from the same run.

## 5. Running the eval

- Write the one command that runs the full eval.
- State how long a full run takes and what it costs.
- Describe where results are saved and how two runs are compared.
- State when it runs: on every pull request that touches prompts, retrieval or models, and before every release.

## 6. Release gate

- Write the rule that blocks a release (for example: no metric drops more than 2 points from the last release, and injection pass rate stays at 100%).
- State who can override the gate and how the override is recorded.

## 7. Error analysis

- Describe how you review failures: read every failed case, tag the cause (retrieval miss, wrong tool, bad parsing, prompt ambiguity, label error), and count by tag.
- State how often you add new cases from real usage and from bugs.

## 8. Production monitoring

- List what you will track after go-live (sampled human review, user corrections, refusal rate, latency, cost).
- State the signal that would trigger an investigation and who gets alerted.

## 9. Results log

| Date | Change | Key metrics | Decision |
|---|---|---|---|
| | | | |

---

## Checklist

- [ ] The test set was written before tuning started.
- [ ] Refusal and adversarial cases are included.
- [ ] Every metric has a threshold and a reason for that threshold.
- [ ] Any model grader has been checked against human labels.
- [ ] The eval runs with one command and in CI.
- [ ] Latency and cost come from real runs.

Further reading: [Your AI Product Needs Evals](https://hamel.dev/blog/posts/evals/), [AI Evals FAQ](https://hamel.dev/blog/posts/evals-faq/), [Define success criteria and build evaluations (Claude docs)](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests) and [Evaluating the Effectiveness of LLM-Evaluators](https://eugeneyan.com/writing/llm-evaluators/).

---

Part of Disha, a free FDE course
