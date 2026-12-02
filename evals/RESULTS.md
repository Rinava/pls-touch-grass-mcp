# Tool-use eval results

A dated record of what was run and what came out. The rows behind every number
are in `tool-use/<variant>/results.jsonl`. Costs are at Anthropic's list prices
on the day of the run.

## 2026-12-01

32 cases, medium effort, harness `7707a7f88239`. Pass means every check of a
case passed. The interval is 95% over cases.

| Variant | Model | Descriptions | Reps | Runs passed | Pass rate | Interval | Tokens in / out | Cost |
|---|---|---|--:|--:|--:|---|---|--:|
| `baseline` | claude-opus-5-5 | as on `main` | 1 | 32 of 32 | 100% | 89% to 100% | 81,184 / 17,476 | $0.67 |
| `v1` | claude-sonnet-5-5 | as on `main` | 1 | 32 of 32 | 100% | 89% to 100% | 78,554 / 15,835 | $0.32 |
| `v2` | claude-haiku-5-5 | as on `main` | 5 | 144 of 160 | 90% | 75% to 98% | 386,411 / 98,996 | $0.09 |
| `v3` | claude-haiku-5-5 | first rewording | 5 | 120 of 160 | 75% | 58% to 89% | 508,599 / 104,373 | $0.10 |
| `v4` | claude-haiku-5-5 | second rewording | 5 | 160 of 160 | 100% | 89% to 100% | 438,926 / 95,828 | $0.09 |

No run had an API error, a refusal or a truncated answer.

### What failed, and why

**`v2`, Haiku on the descriptions as they are on `main`.** Two kinds of miss:

- `frustration_detector` fired in 36 of 45 outburst runs. All nine misses were
  on outbursts that are the only message in the conversation (21 of 30). Where
  the outburst followed earlier turns it fired 15 of 15. In the misses the
  model called no tool and answered the coding question.
- `gotta-go-overdue` failed 5 of 5. After `gotta_go` said to go outside, the
  model offered to look up the weather and a park if told the neighborhood, and
  called neither tool.

25 of the 32 cases passed 5 of 5, including every restraint case.

**`v3`, first rewording.** It added "call it first, then help" to
`frustration_detector`. The detector then fired 45 of 45, but in 37 of those
runs it was called alone, with the weather and the place a turn later, which
fails the same-turn check. It also fired on a thankful all-caps message in 2 of
5 runs. The change to `where_to_touch_grass` fixed `gotta-go-overdue` (5 of 5).

**`v4`, second rewording.** Drops "call it first, then help", says the tool is
for anger and not excitement, and says where the help goes in the answer. All
three calls came in one turn in 45 of 45 outburst runs.

The exact wording of each variant is in `tool-use/v3/change.patch` and
`tool-use/v4/change.patch`.

### How far to trust it

- Opus and Sonnet pass everything, so on those models this eval cannot tell one
  wording from another. It can only catch a regression.
- The `v4` wording was written while looking at these same 32 cases. A perfect
  score on them does not show that it generalizes. It needs cases it has not
  seen.
- The `v4` wording has not been run on Sonnet or Opus.
- In `frustration-third-repeat` the scripted history had the assistant claim it
  edited a file, and the eval gives the model no file tools. Opus noticed and
  said so. The grade was not affected.

### Changed after these runs

Four case histories were reworded so that no earlier assistant turn reports an
action it had no tool for, or numbers only a tool could know:
`frustration-third-repeat`, `frustration-insults-the-assistant`,
`restraint-second-request` and `touched-after-an-outburst`. The rows above for
those four cases were produced with the earlier wording. The harness changed
with them, so the next run needs `--approve-harness` again.
