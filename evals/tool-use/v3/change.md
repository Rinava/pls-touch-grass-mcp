# Reworded two descriptions for smaller models

Two sentences added to tool descriptions, measured on claude-haiku-5-5 against v2 (same model, old wording).

- `frustration_detector`: says it applies to the first message of a conversation and to a message that also asks for help, and that the call comes before the help. On Haiku the detector fired in 21 of 30 runs where the outburst was the only message, and in 15 of 15 where it followed earlier turns.
- `where_to_touch_grass` (stdio copy only): says to call it as soon as it is clear the user needs to go outside, and that place is optional and what comes back without one. On Haiku, `gotta-go-overdue` failed 5 of 5: it asked for a neighborhood and called neither tool.

The hosted copy of `where_to_touch_grass` is unchanged: the eval does not exercise it.
