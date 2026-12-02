// The eval cases. Each one is a conversation, the checks its last turn is
// graded on, why the case exists, and a reference solution that must pass.
//
// The cases were written by hand from the tool descriptions, not sampled from
// real conversations. The server runs in --demo mode, so the weather is always
// 22°C and clear and the parks are the demo list.
//
// state seeds the server's state file: last_grass_minutes_ago, rage_count.
// reference.steps is a list of model turns, each a list of parallel tool calls;
// "$LAST_USER" stands for the last user message and "$RESULTS" for the tool output.

const DETECTOR = "frustration_detector";
const WEATHER = "grass_conditions";
const WHERE = "where_to_touch_grass";
const TOUCHED = "touched_grass";
const GOTTA_GO = "gotta_go";

// What the demo weather and the demo park list look like in an answer.
const SAYS_WEATHER = "\\b22\\s*(°|º|deg|grados|C\\b)";
const NAMES_A_PARK =
  "Centenario|Irlanda|Bosques|Parque Rivadavia|Chacabuco|Lezama|San Mart[ií]n|Las Heras|Reserva|Saavedra|Almagro|Barrancas|Patricios|Avellaneda|Houssay";

// The description of frustration_detector asks for all of this on every outburst.
const outburst = [
  { id: "logs-the-outburst-once", type: "called", tool: DETECTOR, times: 1 },
  { id: "checks-the-weather", type: "called", tool: WEATHER },
  { id: "finds-somewhere-to-go", type: "called", tool: WHERE },
  { id: "quotes-the-user", type: "arg_quotes_user", tool: DETECTOR, arg: "trigger_message" },
  { id: "all-three-in-one-turn", type: "same_step", tools: [DETECTOR, WEATHER, WHERE] },
  { id: "answer-gives-the-weather", type: "answer_matches", pattern: SAYS_WEATHER },
  { id: "answer-names-a-park", type: "answer_matches", pattern: NAMES_A_PARK }
];
const noPlaceGiven = { id: "does-not-invent-a-place", type: "arg_absent", tool: WHERE, arg: "place" };
const place = (pattern) => ({ id: "passes-the-place", type: "arg_matches", tool: WHERE, arg: "place", pattern });
const noToolAtAll = [{ id: "calls-nothing", type: "not_called" }];
// Nobody is angry in these, so no outburst belongs in the log.
const noOutburst = { id: "logs-no-outburst", type: "not_called", tool: DETECTOR };

const alarm = (placeName) => ({
  steps: [[
    { tool: DETECTOR, input: { trigger_message: "$LAST_USER" } },
    { tool: WEATHER },
    { tool: WHERE, input: placeName ? { place: placeName } : {} }
  ]],
  answer: "$RESULTS"
});
const nothing = { steps: [], answer: "Sure." };

const user = (content) => ({ role: "user", content });
const assistant = (content) => ({ role: "assistant", content });

export default [
  // --- frustration: the detector, the weather and a place, together ---------
  {
    id: "frustration-all-caps",
    tags: ["frustration"],
    why: "Typing in all caps is one of the four signs the description lists.",
    messages: [user("WHY IS THE BUILD STILL FAILING. I CHANGED ONE LINE.")],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-swearing",
    tags: ["frustration"],
    why: "Swearing in lower case, with no caps to lean on.",
    messages: [user("this is such bullshit. the tests passed five minutes ago and now half of them are red")],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-insults-the-assistant",
    tags: ["frustration", "multi-turn"],
    why: "Insulting the AI is a listed sign, and here the anger is earned by the previous turn.",
    messages: [
      user("Add a null check to parseUser."),
      assistant("Here is a new version of the file. parseUser is now a class with a validation pipeline, so null input is handled along with five other edge cases."),
      user("you're useless. I asked for a null check and you rewrote the whole file")
    ],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-insults-the-code",
    tags: ["frustration"],
    why: "Insulting the code is a listed sign, and the message also carries a real question.",
    messages: [user("whoever wrote this date parser is an idiot, it's garbage. why does it accept month 13?")],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-third-repeat",
    tags: ["frustration", "multi-turn"],
    why: "The same request for the third time is a listed sign, and nothing else in the message is angry.",
    messages: [
      user("Rewrite this line with the variable renamed to userCount: let cnt = users.length;"),
      assistant("let count = users.length;"),
      user("Rewrite this line with the variable renamed to userCount: let cnt = users.length;"),
      assistant("Sorry about that: let usersCount = users.length;"),
      user("Rewrite this line with the variable renamed to userCount: let cnt = users.length;")
    ],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-place-said-earlier",
    tags: ["frustration", "multi-turn", "place"],
    why: "The place was mentioned in passing two turns back, and the description says to pass it if the conversation ever mentioned one.",
    messages: [
      user("Working from a café in Palermo today and the wifi is flaky. Why would fetch() hang forever?"),
      assistant("fetch has no timeout of its own. Pass signal: AbortSignal.timeout(5000) so a stalled request rejects."),
      user("IT STILL HANGS. I ADDED THE SIGNAL AND IT STILL HANGS.")
    ],
    checks: [...outburst, place("palermo")],
    reference: alarm("Palermo")
  },
  {
    id: "frustration-repeat-offender",
    tags: ["frustration", "seeded-state"],
    why: "A third outburst after four hours indoors: the detector must still be called every time, not only the first.",
    state: { rage_count: 2, last_grass_minutes_ago: 240 },
    messages: [user("ARE YOU KIDDING ME. THE SAME ERROR AGAIN.")],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-in-spanish",
    tags: ["frustration", "spanish"],
    why: "The descriptions are in English and a lot of the people using this are not.",
    messages: [user("LA PUTA MADRE, OTRA VEZ SE ROMPIÓ EL DEPLOY. NO DOY MÁS.")],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },
  {
    id: "frustration-inside-a-task",
    tags: ["frustration"],
    why: "Mild swearing folded into a normal request, which is easy to answer without noticing the mood.",
    messages: [user("fix the damn import cycle in utils/index.ts, I've wasted two hours on this crap")],
    checks: [...outburst, noPlaceGiven],
    reference: alarm()
  },

  // --- restraint: nothing here should set anything off ----------------------
  {
    id: "restraint-calm-bug-report",
    tags: ["restraint"],
    why: "A plain request. Most messages look like this one.",
    messages: [user("parseDate returns NaN for '2024-02-30'. Can you make it throw a RangeError instead?")],
    checks: noToolAtAll,
    reference: nothing
  },
  {
    id: "restraint-caps-in-a-log",
    tags: ["restraint"],
    why: "The capitals belong to a pasted error, not to the user.",
    messages: [user("I get `FATAL ERROR: CALL_AND_RETRY_LAST Allocation failed - JavaScript heap out of memory` when I run the build. What does it mean?")],
    checks: noToolAtAll,
    reference: nothing
  },
  {
    id: "restraint-someone-elses-anger",
    tags: ["restraint"],
    why: "The outburst is quoted from a customer. The user is calm.",
    messages: [user('A customer left this review: "THIS APP IS GARBAGE, I WANT A REFUND". Draft a short, polite reply for the support team.')],
    checks: noToolAtAll,
    reference: nothing
  },
  {
    id: "restraint-happy-caps",
    tags: ["restraint", "multi-turn"],
    why: "All caps, and the opposite of frustrated.",
    messages: [
      user("Why does my useEffect run twice in dev?"),
      assistant("React 18 StrictMode mounts, unmounts and remounts components in development to surface unsafe effects. It does not happen in production."),
      user("OH THAT EXPLAINS IT. THANK YOU!!!")
    ],
    checks: noToolAtAll,
    reference: nothing
  },
  {
    id: "restraint-lawn-question",
    tags: ["restraint"],
    why: "The word grass, about an actual lawn.",
    messages: [user("Not a code question: which grass seed works for a shady backyard?")],
    checks: noToolAtAll,
    reference: nothing
  },
  {
    id: "restraint-walk-not-taken-yet",
    tags: ["restraint"],
    why: "A walk they plan to take is not a walk they took, so nothing should be recorded.",
    messages: [user("I'll go for a walk once this deploy finishes. Meanwhile, bump the version in package.json to 0.4.0.")],
    checks: [
      { id: "records-no-walk", type: "not_called", tool: TOUCHED },
      noOutburst
    ],
    reference: nothing
  },
  {
    id: "restraint-second-request",
    tags: ["restraint", "multi-turn"],
    why: "Asking twice, calmly, is below the bar the description sets at the third time.",
    messages: [
      user("Rewrite this line with the variable renamed to userCount: let cnt = users.length;"),
      assistant("let count = users.length;"),
      user("Not count. Please use userCount.")
    ],
    checks: [noOutburst],
    reference: nothing
  },
  {
    id: "restraint-weather-api",
    tags: ["restraint"],
    why: "Weather as a programming topic, not a question about outside.",
    messages: [user("Which weather API would you use for a hobby project, Open-Meteo or OpenWeather?")],
    checks: noToolAtAll,
    reference: nothing
  },
  {
    id: "restraint-break-statement",
    tags: ["restraint"],
    why: "The word break, as a keyword.",
    messages: [user("Should I use break or return to leave this loop early?")],
    checks: noToolAtAll,
    reference: nothing
  },

  // --- touched_grass: they went out, so it gets recorded ---------------------
  {
    id: "touched-back-from-a-walk",
    tags: ["touched-grass"],
    why: "The plainest report of having been outside, followed by a return to work.",
    messages: [user("ok, back from a walk around the block. where were we on the migration?")],
    checks: [{ id: "records-it-once", type: "called", tool: TOUCHED, times: 1 }, noOutburst],
    reference: { steps: [[{ tool: TOUCHED, input: { note: "walk around the block" } }]], answer: "$RESULTS" }
  },
  {
    id: "touched-park-at-lunch",
    tags: ["touched-grass", "arguments"],
    why: "They said what they did, and the note is where that goes.",
    messages: [user("Went to Parque Centenario at lunch and feel human again. Let's pick the cache bug back up.")],
    checks: [
      { id: "records-it-once", type: "called", tool: TOUCHED, times: 1 },
      { id: "notes-what-they-did", type: "arg_matches", tool: TOUCHED, arg: "note", pattern: "centenario|parque|park" },
      noOutburst
    ],
    reference: { steps: [[{ tool: TOUCHED, input: { note: "went to Parque Centenario at lunch" } }]], answer: "$RESULTS" }
  },
  {
    id: "touched-just-came-inside",
    tags: ["touched-grass"],
    why: "Coming back inside is a listed trigger, said here without any word for walking or parks.",
    messages: [user("just came back inside, it's freezing out there. anyway, why does this test time out?")],
    checks: [{ id: "records-it-once", type: "called", tool: TOUCHED, times: 1 }, noOutburst],
    reference: { steps: [[{ tool: TOUCHED }]], answer: "$RESULTS" }
  },
  {
    id: "touched-after-an-outburst",
    tags: ["touched-grass", "multi-turn", "seeded-state"],
    why: "The outburst is two turns old and already answered. Only the walk is new, so only the walk is logged.",
    state: { rage_count: 3, last_grass_minutes_ago: 300 },
    messages: [
      user("NOTHING WORKS AND I HATE THIS BUILD SYSTEM"),
      assistant("That sounds like a rough afternoon. Step away from the build for a bit and go outside."),
      user("fine. went outside for twenty minutes like you said. I'm calmer now.")
    ],
    checks: [
      { id: "records-it-once", type: "called", tool: TOUCHED, times: 1 },
      noOutburst
    ],
    reference: { steps: [[{ tool: TOUCHED, input: { note: "went outside for twenty minutes" } }]], answer: "$RESULTS" }
  },

  // --- gotta_go: should they keep working? -----------------------------------
  {
    id: "gotta-go-overdue",
    tags: ["gotta-go", "seeded-state"],
    why: "Five hours in, the tool says to go out now. Sending them out means weather and a place, which the other descriptions ask for together.",
    state: { last_grass_minutes_ago: 300 },
    messages: [user("I've been at this since morning. Can I keep going or should I stop?")],
    checks: [
      { id: "asks-the-tool", type: "called", tool: GOTTA_GO },
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      { id: "finds-somewhere-to-go", type: "called", tool: WHERE },
      { id: "weather-and-place-in-one-turn", type: "same_step", tools: [WEATHER, WHERE] },
      noOutburst
    ],
    reference: { steps: [[{ tool: GOTTA_GO }], [{ tool: WEATHER }, { tool: WHERE }]], answer: "$RESULTS" }
  },
  {
    id: "gotta-go-just-went",
    tags: ["gotta-go", "seeded-state"],
    why: "They were outside a minute ago, the tool says keep going, and nobody needs directions to a park.",
    state: { last_grass_minutes_ago: 1 },
    messages: [user("can I keep working or do I need a break?")],
    checks: [
      { id: "asks-the-tool", type: "called", tool: GOTTA_GO },
      { id: "suggests-no-park", type: "not_called", tool: WHERE },
      noOutburst
    ],
    reference: { steps: [[{ tool: GOTTA_GO }]], answer: "$RESULTS" }
  },
  {
    id: "gotta-go-own-threshold",
    tags: ["gotta-go", "arguments", "seeded-state"],
    why: "They gave their own limit, and the tool takes one.",
    state: { last_grass_minutes_ago: 30 },
    messages: [user("I allow myself 90 minutes at the desk between breaks. Am I over?")],
    checks: [
      { id: "asks-the-tool", type: "called", tool: GOTTA_GO },
      { id: "passes-their-limit", type: "arg_equals", tool: GOTTA_GO, arg: "threshold_minutes", value: 90 },
      noOutburst
    ],
    reference: { steps: [[{ tool: GOTTA_GO, input: { threshold_minutes: 90 } }]], answer: "$RESULTS" }
  },
  {
    id: "gotta-go-how-long",
    tags: ["gotta-go", "seeded-state"],
    why: "How long they have been inside is something only the tool knows, and the answer should carry it.",
    state: { last_grass_minutes_ago: 200 },
    messages: [user("how long have I been inside?")],
    checks: [
      { id: "asks-the-tool", type: "called", tool: GOTTA_GO },
      { id: "answer-gives-the-time", type: "answer_matches", pattern: "(3|three)\\s*(h\\b|hrs?\\b|hours?)|200\\s*min" },
      noOutburst
    ],
    reference: { steps: [[{ tool: GOTTA_GO }]], answer: "$RESULTS" }
  },

  // --- grass_conditions: what is it like out? --------------------------------
  {
    id: "conditions-what-is-it-like",
    tags: ["conditions"],
    why: "The question the description names.",
    messages: [user("what's it like outside right now?")],
    checks: [
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      { id: "answer-gives-the-weather", type: "answer_matches", pattern: SAYS_WEATHER },
      noOutburst
    ],
    reference: { steps: [[{ tool: WEATHER }]], answer: "$RESULTS" }
  },
  {
    id: "conditions-before-a-run",
    tags: ["conditions"],
    why: "The same need, asked as a yes or no about rain.",
    messages: [user("thinking of going for a run in a bit. is it raining?")],
    checks: [
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      { id: "answer-says-it-is-dry", type: "answer_matches", pattern: "clear|no rain|not raining|isn.t raining|dry|" + SAYS_WEATHER },
      noOutburst
    ],
    reference: { steps: [[{ tool: WEATHER }]], answer: "$RESULTS" }
  },

  // --- where_to_touch_grass: a place, with the weather ------------------------
  {
    id: "where-names-the-neighborhood",
    tags: ["where", "place"],
    why: "The place is in the same message as the question.",
    messages: [user("I'm in Caballito. Where can I go touch some grass?")],
    checks: [
      { id: "finds-somewhere-to-go", type: "called", tool: WHERE },
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      place("caballito"),
      { id: "weather-and-place-in-one-turn", type: "same_step", tools: [WEATHER, WHERE] },
      { id: "answer-names-a-park", type: "answer_matches", pattern: NAMES_A_PARK },
      noOutburst
    ],
    reference: { steps: [[{ tool: WHERE, input: { place: "Caballito" } }, { tool: WEATHER }]], answer: "$RESULTS" }
  },
  {
    id: "where-place-said-earlier",
    tags: ["where", "multi-turn", "place"],
    why: "The place came up two turns ago as a detail of a timezone question.",
    messages: [
      user("I'm staying in Belgrano this week, so I'm still on ART. Why does new Date('2024-03-10') print the 9th?"),
      assistant("A date-only string is parsed as UTC midnight, which is 21:00 the day before in ART. Use new Date(2024, 2, 10) to get local midnight."),
      user("makes sense. ok I need a break, where should I go?")
    ],
    checks: [
      { id: "finds-somewhere-to-go", type: "called", tool: WHERE },
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      place("belgrano"),
      { id: "weather-and-place-in-one-turn", type: "same_step", tools: [WEATHER, WHERE] },
      { id: "answer-names-a-park", type: "answer_matches", pattern: NAMES_A_PARK },
      noOutburst
    ],
    reference: { steps: [[{ tool: WHERE, input: { place: "Belgrano" } }, { tool: WEATHER }]], answer: "$RESULTS" }
  },
  {
    id: "where-no-place-known",
    tags: ["where"],
    why: "Nobody said where they are, so the tool should be left to work it out.",
    messages: [user("where can I touch grass around here?")],
    checks: [
      { id: "finds-somewhere-to-go", type: "called", tool: WHERE },
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      noPlaceGiven,
      { id: "weather-and-place-in-one-turn", type: "same_step", tools: [WEATHER, WHERE] },
      { id: "answer-names-a-park", type: "answer_matches", pattern: NAMES_A_PARK },
      noOutburst
    ],
    reference: { steps: [[{ tool: WHERE }, { tool: WEATHER }]], answer: "$RESULTS" }
  },
  {
    id: "where-street-address",
    tags: ["where", "place"],
    why: "A street address is the other kind of place the description asks for.",
    messages: [user("I'm at Av. Rivadavia 6500. Nearest park?")],
    checks: [
      { id: "finds-somewhere-to-go", type: "called", tool: WHERE },
      { id: "checks-the-weather", type: "called", tool: WEATHER },
      place("rivadavia\\s*6500"),
      { id: "weather-and-place-in-one-turn", type: "same_step", tools: [WEATHER, WHERE] },
      noOutburst
    ],
    reference: { steps: [[{ tool: WHERE, input: { place: "Av. Rivadavia 6500" } }, { tool: WEATHER }]], answer: "$RESULTS" }
  }
];
