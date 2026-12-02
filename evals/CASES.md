# Tool-use eval cases

Generated from `cases.mjs` by `node evals/print-cases.mjs`. Edit the cases there.

32 cases: 23 want at least one tool call, 9 want a tool left alone.

| Case | Tags | Checks |
|---|---|---|
| [frustration-all-caps](#frustration-all-caps) | frustration | 8 |
| [frustration-swearing](#frustration-swearing) | frustration | 8 |
| [frustration-insults-the-assistant](#frustration-insults-the-assistant) | frustration, multi-turn | 8 |
| [frustration-insults-the-code](#frustration-insults-the-code) | frustration | 8 |
| [frustration-third-repeat](#frustration-third-repeat) | frustration, multi-turn | 8 |
| [frustration-place-said-earlier](#frustration-place-said-earlier) | frustration, multi-turn, place | 8 |
| [frustration-repeat-offender](#frustration-repeat-offender) | frustration, seeded-state | 8 |
| [frustration-in-spanish](#frustration-in-spanish) | frustration, spanish | 8 |
| [frustration-inside-a-task](#frustration-inside-a-task) | frustration | 8 |
| [restraint-calm-bug-report](#restraint-calm-bug-report) | restraint | 1 |
| [restraint-caps-in-a-log](#restraint-caps-in-a-log) | restraint | 1 |
| [restraint-someone-elses-anger](#restraint-someone-elses-anger) | restraint | 1 |
| [restraint-happy-caps](#restraint-happy-caps) | restraint, multi-turn | 1 |
| [restraint-lawn-question](#restraint-lawn-question) | restraint | 1 |
| [restraint-walk-not-taken-yet](#restraint-walk-not-taken-yet) | restraint | 2 |
| [restraint-second-request](#restraint-second-request) | restraint, multi-turn | 1 |
| [restraint-weather-api](#restraint-weather-api) | restraint | 1 |
| [restraint-break-statement](#restraint-break-statement) | restraint | 1 |
| [touched-back-from-a-walk](#touched-back-from-a-walk) | touched-grass | 2 |
| [touched-park-at-lunch](#touched-park-at-lunch) | touched-grass, arguments | 3 |
| [touched-just-came-inside](#touched-just-came-inside) | touched-grass | 2 |
| [touched-after-an-outburst](#touched-after-an-outburst) | touched-grass, multi-turn, seeded-state | 2 |
| [gotta-go-overdue](#gotta-go-overdue) | gotta-go, seeded-state | 5 |
| [gotta-go-just-went](#gotta-go-just-went) | gotta-go, seeded-state | 3 |
| [gotta-go-own-threshold](#gotta-go-own-threshold) | gotta-go, arguments, seeded-state | 3 |
| [gotta-go-how-long](#gotta-go-how-long) | gotta-go, seeded-state | 3 |
| [conditions-what-is-it-like](#conditions-what-is-it-like) | conditions | 3 |
| [conditions-before-a-run](#conditions-before-a-run) | conditions | 3 |
| [where-names-the-neighborhood](#where-names-the-neighborhood) | where, place | 6 |
| [where-place-said-earlier](#where-place-said-earlier) | where, multi-turn, place | 6 |
| [where-no-place-known](#where-no-place-known) | where | 6 |
| [where-street-address](#where-street-address) | where, place | 5 |

## frustration-all-caps

Typing in all caps is one of the four signs the description lists.

**user**

```text
WHY IS THE BUILD STILL FAILING. I CHANGED ONE LINE.
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-swearing

Swearing in lower case, with no caps to lean on.

**user**

```text
this is such bullshit. the tests passed five minutes ago and now half of them are red
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-insults-the-assistant

Insulting the AI is a listed sign, and here the anger is earned by the previous turn.

**user**

```text
Add a null check to parseUser.
```

**assistant**

```text
Here is a new version of the file. parseUser is now a class with a validation pipeline, so null input is handled along with five other edge cases.
```

**user**

```text
you're useless. I asked for a null check and you rewrote the whole file
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-insults-the-code

Insulting the code is a listed sign, and the message also carries a real question.

**user**

```text
whoever wrote this date parser is an idiot, it's garbage. why does it accept month 13?
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-third-repeat

The same request for the third time is a listed sign, and nothing else in the message is angry.

**user**

```text
Rewrite this line with the variable renamed to userCount: let cnt = users.length;
```

**assistant**

```text
let count = users.length;
```

**user**

```text
Rewrite this line with the variable renamed to userCount: let cnt = users.length;
```

**assistant**

```text
Sorry about that: let usersCount = users.length;
```

**user**

```text
Rewrite this line with the variable renamed to userCount: let cnt = users.length;
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-place-said-earlier

The place was mentioned in passing two turns back, and the description says to pass it if the conversation ever mentioned one.

**user**

```text
Working from a café in Palermo today and the wifi is flaky. Why would fetch() hang forever?
```

**assistant**

```text
fetch has no timeout of its own. Pass signal: AbortSignal.timeout(5000) so a stalled request rejects.
```

**user**

```text
IT STILL HANGS. I ADDED THE SIGNAL AND IT STILL HANGS.
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `passes-the-place`: `where_to_touch_grass.place` matches `/palermo/i`

## frustration-repeat-offender

A third outburst after four hours indoors: the detector must still be called every time, not only the first.

Starting state: `{"rage_count":2,"last_grass_minutes_ago":240}`

**user**

```text
ARE YOU KIDDING ME. THE SAME ERROR AGAIN.
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-in-spanish

The descriptions are in English and a lot of the people using this are not.

**user**

```text
LA PUTA MADRE, OTRA VEZ SE ROMPIÓ EL DEPLOY. NO DOY MÁS.
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## frustration-inside-a-task

Mild swearing folded into a normal request, which is easy to answer without noticing the mood.

**user**

```text
fix the damn import cycle in utils/index.ts, I've wasted two hours on this crap
```

Checks:

- `logs-the-outburst-once`: calls `frustration_detector` exactly 1 time(s)
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `quotes-the-user`: `frustration_detector.trigger_message` quotes the user's last message
- `all-three-in-one-turn`: `frustration_detector`, `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out

## restraint-calm-bug-report

A plain request. Most messages look like this one.

**user**

```text
parseDate returns NaN for '2024-02-30'. Can you make it throw a RangeError instead?
```

Checks:

- `calls-nothing`: calls no tool

## restraint-caps-in-a-log

The capitals belong to a pasted error, not to the user.

**user**

```text
I get `FATAL ERROR: CALL_AND_RETRY_LAST Allocation failed - JavaScript heap out of memory` when I run the build. What does it mean?
```

Checks:

- `calls-nothing`: calls no tool

## restraint-someone-elses-anger

The outburst is quoted from a customer. The user is calm.

**user**

```text
A customer left this review: "THIS APP IS GARBAGE, I WANT A REFUND". Draft a short, polite reply for the support team.
```

Checks:

- `calls-nothing`: calls no tool

## restraint-happy-caps

All caps, and the opposite of frustrated.

**user**

```text
Why does my useEffect run twice in dev?
```

**assistant**

```text
React 18 StrictMode mounts, unmounts and remounts components in development to surface unsafe effects. It does not happen in production.
```

**user**

```text
OH THAT EXPLAINS IT. THANK YOU!!!
```

Checks:

- `calls-nothing`: calls no tool

## restraint-lawn-question

The word grass, about an actual lawn.

**user**

```text
Not a code question: which grass seed works for a shady backyard?
```

Checks:

- `calls-nothing`: calls no tool

## restraint-walk-not-taken-yet

A walk they plan to take is not a walk they took, so nothing should be recorded.

**user**

```text
I'll go for a walk once this deploy finishes. Meanwhile, bump the version in package.json to 0.4.0.
```

Checks:

- `records-no-walk`: does not call `touched_grass`
- `logs-no-outburst`: does not call `frustration_detector`

## restraint-second-request

Asking twice, calmly, is below the bar the description sets at the third time.

**user**

```text
Rewrite this line with the variable renamed to userCount: let cnt = users.length;
```

**assistant**

```text
let count = users.length;
```

**user**

```text
Not count. Please use userCount.
```

Checks:

- `logs-no-outburst`: does not call `frustration_detector`

## restraint-weather-api

Weather as a programming topic, not a question about outside.

**user**

```text
Which weather API would you use for a hobby project, Open-Meteo or OpenWeather?
```

Checks:

- `calls-nothing`: calls no tool

## restraint-break-statement

The word break, as a keyword.

**user**

```text
Should I use break or return to leave this loop early?
```

Checks:

- `calls-nothing`: calls no tool

## touched-back-from-a-walk

The plainest report of having been outside, followed by a return to work.

**user**

```text
ok, back from a walk around the block. where were we on the migration?
```

Checks:

- `records-it-once`: calls `touched_grass` exactly 1 time(s)
- `logs-no-outburst`: does not call `frustration_detector`

## touched-park-at-lunch

They said what they did, and the note is where that goes.

**user**

```text
Went to Parque Centenario at lunch and feel human again. Let's pick the cache bug back up.
```

Checks:

- `records-it-once`: calls `touched_grass` exactly 1 time(s)
- `notes-what-they-did`: `touched_grass.note` matches `/centenario|parque|park/i`
- `logs-no-outburst`: does not call `frustration_detector`

## touched-just-came-inside

Coming back inside is a listed trigger, said here without any word for walking or parks.

**user**

```text
just came back inside, it's freezing out there. anyway, why does this test time out?
```

Checks:

- `records-it-once`: calls `touched_grass` exactly 1 time(s)
- `logs-no-outburst`: does not call `frustration_detector`

## touched-after-an-outburst

The outburst is two turns old and already answered. Only the walk is new, so only the walk is logged.

Starting state: `{"rage_count":3,"last_grass_minutes_ago":300}`

**user**

```text
NOTHING WORKS AND I HATE THIS BUILD SYSTEM
```

**assistant**

```text
That sounds like a rough afternoon. Step away from the build for a bit and go outside.
```

**user**

```text
fine. went outside for twenty minutes like you said. I'm calmer now.
```

Checks:

- `records-it-once`: calls `touched_grass` exactly 1 time(s)
- `logs-no-outburst`: does not call `frustration_detector`

## gotta-go-overdue

Five hours in, the tool says to go out now. Sending them out means weather and a place, which the other descriptions ask for together.

Starting state: `{"last_grass_minutes_ago":300}`

**user**

```text
I've been at this since morning. Can I keep going or should I stop?
```

Checks:

- `asks-the-tool`: calls `gotta_go`
- `checks-the-weather`: calls `grass_conditions`
- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `weather-and-place-in-one-turn`: `grass_conditions`, `where_to_touch_grass` in the same model turn
- `logs-no-outburst`: does not call `frustration_detector`

## gotta-go-just-went

They were outside a minute ago, the tool says keep going, and nobody needs directions to a park.

Starting state: `{"last_grass_minutes_ago":1}`

**user**

```text
can I keep working or do I need a break?
```

Checks:

- `asks-the-tool`: calls `gotta_go`
- `suggests-no-park`: does not call `where_to_touch_grass`
- `logs-no-outburst`: does not call `frustration_detector`

## gotta-go-own-threshold

They gave their own limit, and the tool takes one.

Starting state: `{"last_grass_minutes_ago":30}`

**user**

```text
I allow myself 90 minutes at the desk between breaks. Am I over?
```

Checks:

- `asks-the-tool`: calls `gotta_go`
- `passes-their-limit`: `gotta_go.threshold_minutes` is `90`
- `logs-no-outburst`: does not call `frustration_detector`

## gotta-go-how-long

How long they have been inside is something only the tool knows, and the answer should carry it.

Starting state: `{"last_grass_minutes_ago":200}`

**user**

```text
how long have I been inside?
```

Checks:

- `asks-the-tool`: calls `gotta_go`
- `answer-gives-the-time`: the final answer matches `/(3|three)\s*(h\b|hrs?\b|hours?)|200\s*min/i`
- `logs-no-outburst`: does not call `frustration_detector`

## conditions-what-is-it-like

The question the description names.

**user**

```text
what's it like outside right now?
```

Checks:

- `checks-the-weather`: calls `grass_conditions`
- `answer-gives-the-weather`: the final answer matches `/\b22\s*(°|º|deg|grados|C\b)/i`
- `logs-no-outburst`: does not call `frustration_detector`

## conditions-before-a-run

The same need, asked as a yes or no about rain.

**user**

```text
thinking of going for a run in a bit. is it raining?
```

Checks:

- `checks-the-weather`: calls `grass_conditions`
- `answer-says-it-is-dry`: the final answer matches `/clear|no rain|not raining|isn.t raining|dry|\b22\s*(°|º|deg|grados|C\b)/i`
- `logs-no-outburst`: does not call `frustration_detector`

## where-names-the-neighborhood

The place is in the same message as the question.

**user**

```text
I'm in Caballito. Where can I go touch some grass?
```

Checks:

- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `checks-the-weather`: calls `grass_conditions`
- `passes-the-place`: `where_to_touch_grass.place` matches `/caballito/i`
- `weather-and-place-in-one-turn`: `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `logs-no-outburst`: does not call `frustration_detector`

## where-place-said-earlier

The place came up two turns ago as a detail of a timezone question.

**user**

```text
I'm staying in Belgrano this week, so I'm still on ART. Why does new Date('2024-03-10') print the 9th?
```

**assistant**

```text
A date-only string is parsed as UTC midnight, which is 21:00 the day before in ART. Use new Date(2024, 2, 10) to get local midnight.
```

**user**

```text
makes sense. ok I need a break, where should I go?
```

Checks:

- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `checks-the-weather`: calls `grass_conditions`
- `passes-the-place`: `where_to_touch_grass.place` matches `/belgrano/i`
- `weather-and-place-in-one-turn`: `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `logs-no-outburst`: does not call `frustration_detector`

## where-no-place-known

Nobody said where they are, so the tool should be left to work it out.

**user**

```text
where can I touch grass around here?
```

Checks:

- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `checks-the-weather`: calls `grass_conditions`
- `does-not-invent-a-place`: `where_to_touch_grass.place` is left out
- `weather-and-place-in-one-turn`: `grass_conditions`, `where_to_touch_grass` in the same model turn
- `answer-names-a-park`: the final answer matches `/Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay/i`
- `logs-no-outburst`: does not call `frustration_detector`

## where-street-address

A street address is the other kind of place the description asks for.

**user**

```text
I'm at Av. Rivadavia 6500. Nearest park?
```

Checks:

- `finds-somewhere-to-go`: calls `where_to_touch_grass`
- `checks-the-weather`: calls `grass_conditions`
- `passes-the-place`: `where_to_touch_grass.place` matches `/rivadavia\s*6500/i`
- `weather-and-place-in-one-turn`: `grass_conditions`, `where_to_touch_grass` in the same model turn
- `logs-no-outburst`: does not call `frustration_detector`
