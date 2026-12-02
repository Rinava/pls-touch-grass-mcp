# Tool-use eval

The unit tests in `test/` check what each tool returns. This checks the other
half: given only the tool descriptions, does a model call the right tool, with
the right arguments, at the right moment, and leave the tools alone the rest of
the time?

Most of this server's behaviour lives in those descriptions. "Call it every time
the user seems frustrated", "call grass_conditions and where_to_touch_grass in
parallel in the same turn", "pass the place if the conversation has ever
mentioned one": none of that is code, so no unit test can break when a
description is reworded. This eval can.

## What a run does

For each case in [`cases.mjs`](cases.mjs) (readable version: [`CASES.md`](CASES.md)):

1. Start the built server in `--demo` mode with a fresh state file. Demo mode
   cans the weather and the parks, the geocoder is a local stand-in, and nothing
   leaves the machine except the model call.
2. Send the conversation and the server's five tool definitions to a Claude
   model through the Messages API. Run every tool call it makes against the
   server and send the results back, until it answers.
3. Grade what happened with plain code: which tools were called, with which
   arguments, in which model turn, and what the final answer says. There is no
   model judge.

Each case lists its checks, and every check counts toward one metric:

| Metric | What it reads |
|---|---|
| `pass` | Every check of the case passed. This is the headline. |
| `selection` | The right tools were called, and the wrong ones were not. |
| `arguments` | The place, the threshold, the quoted message. |
| `parallel` | Calls the descriptions ask for together came in one model turn. |
| `answer` | The final answer carries what the tools returned. |

The 32 cases split into six groups: `frustration`, `restraint` (nothing should
be called), `touched-grass`, `gotta-go`, `conditions` and `where`. Nine of them
want a tool left alone, so a model that fires on everything cannot score well.

## Running it

It needs an Anthropic API key in `ANTHROPIC_API_KEY` and it spends real tokens.
A case is two or three model calls when the model does what the descriptions
ask, and at most six.

```bash
npm run eval -- --approve-harness --reps 3
```

`--approve-harness` is needed the first time, and again after any change to the
runner, the cases, the files in `lib/`, or `package-lock.json`. Without it the
runner prints what changed and stops before making a call. It is there so that
an edit to the harness is looked at by a person before it runs.

```bash
npm run eval -- --reps 3                                           # baseline: the default model
npm run eval -- --variant v1 --model claude-haiku-5-5 --reps 3     # the same cases on another model
npm run eval -- --variant v2 --reps 3                              # or again after changing a description
npm run eval:summary                                               # the numbers for evals/tool-use/baseline
npm run eval:summary -- evals/tool-use/v1
```

A variant is any run you want to set beside the baseline: another model, or the
same model after a change to a description. Its folder must be named `v1`,
`v2` and so on. Put one line in `<variant>/change.md` saying what differs, so
the runs can be told apart later.

A run can be stopped and started again: it skips the case and rep pairs that
already have a row.

What lands in `evals/tool-use/<variant>/`:

- `results.jsonl`: one row per case and rep, with the grade, the checks that
  failed and why, the model that answered, and the token usage.
- `traces/<case>_rep<n>.json`: the whole exchange, every tool call and result.
  Read these before believing a surprising number.
- `errors.jsonl`: attempts that never produced anything to grade (an API error
  after retries, a timeout). They are not counted as wrong answers.

To change a description and see whether it helped: run the baseline, edit the
description in `src/tools/`, run again as a new variant on the same model, and
compare the two summaries. Three reps of 32 cases cannot resolve a difference of
a few points, so read the interval before the mean. A model that already passes
every case leaves nothing to improve against; compare on one that does not.

Results of past runs, with dates, are in [`RESULTS.md`](RESULTS.md).

## Checking the eval itself

`npm test` runs the harness for free with scripted stand-ins for the model,
against the real server:

- every case's reference solution must pass every check;
- a model that never calls a tool must pass only the cases that want none;
- a model that treats every message as an outburst must fail every case outside
  the `frustration` group.

If a new case breaks one of those, the case or its checks are wrong.

## Adding a case

Add an object to `cases.mjs`: the conversation, the checks, one sentence on why
the case exists, and a reference solution. Run `npm test`, then
`npm run eval:cases` to refresh `CASES.md`. A check on a tool's arguments needs
a `called` check for the same tool beside it.

## What it does not tell you

- The cases were written by hand from the tool descriptions. They are not a
  sample of real conversations, so a pass rate here is not a pass rate in use.
- Every host puts its own system prompt around MCP tools, and this eval uses a
  two-sentence one. Use the numbers to compare one version of the descriptions
  with another, or one model with another, not as a promise about a given app.
- Demo mode means the model always sees good weather and the same fifteen
  parks. Rain, heat, a failed lookup and an unknown city are not covered.
- Only the stdio server is exercised. The hosted server has slightly different
  descriptions (`frustration_detector` takes no argument there).
- `answer` is a pattern match on the final text. It can tell that the weather
  and a park are in the answer, not whether the answer is any good.
