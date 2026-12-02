# Second rewording: keep the three calls together

Same two descriptions as v3, measured on claude-haiku-5-5 against v2 (old wording) and v3 (first rewording).

v3 made the detector fire on every outburst, but its sentence "call it first, then help" was read as an order: in 37 of 45 runs the detector was called alone and the weather and the place came a turn later. It also fired on a thankful message in capitals in 2 of 5 runs.

- `frustration_detector`: drops "call it first, then help". Says the tool is for anger and not excitement, and that help the message asked for goes in the same answer, after the three results.
- `where_to_touch_grass` (stdio copy only): unchanged from v3.
