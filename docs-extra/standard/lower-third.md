# Lower Third

A transparent overlay for a video stream, with the current athlete in a corner of the screen: name, team, requested weight, clock,
attempts and decisions. It is hidden when the session is over.

## Adding it to OBS

1. Add a **Browser** source with the address `http://localhost:8096/lower-third?fop=A`, with the name of your platform.
2. Set its size to that of your canvas, such as 1920 by 1080.

The page is transparent around the card. Add one source for each platform.

## Settings

| Setting | In the address | Default | |
|---|---|---|---|
| Position | `position` | `bottom-left` | `bottom-left`, `bottom-right`, `top-left`, `top-right` |
| Font Size | `fontSize` | `medium` | `small`, `medium`, `large` |
| Result Hold (seconds) | `holdSeconds` | 8 | how long the decision stays: 5, 8, 10 or 15 |
| Background, and its opacity | `backgroundColor`, `backgroundOpacity` | black, 85 % | **colors** tab |
| Athlete Timer, Break Timer | `timerColor`, `breakTimerColor` | yellow, sky blue | **colors** tab |
| Requested Weight | `weightColor` | blue | **colors** tab |

## Display States

There is a single card. Its bottom edge does not move (top edge for the `top-` positions): it grows as
lines are added.

People watching wait for the result, so the card does not go back to the current athlete as fast as the boards on the
platform:

- while jury votes are missing, the lift stays without time limit and the jury circles fill in;
- the final call (all the jury votes, the verdict, or the referees' decision without a jury) stays `holdSeconds`, 8 by
  default. When the next clock starts, it still stays 5 seconds.

A clock start ends the wait for missing votes. A review or an interruption replaces the card at once.

### 1. Athlete Announced
Name and team; category, attempt, weight and clock; then the six attempts. The weight and clock colours are those of the OWLCMS "no grid"
style.

### 2. Decision Visible
The referee rectangles, then the jury circles, are added as a line of the card. The clock stays where it was stopped, also while waiting for the jury.

### 3. Review
The jury or panel vote and the result are added to the same card (see "Jury review and verdict").

### 4. Breaks
The break message, then the countdown; the card turns red during an interruption.

## Jury review and verdict (OWLCMS 69)

During a jury deliberation, an adjudication panel review or a challenge, the review lines are added to the
athlete card. The clock stays where it was stopped.

1. Athlete and team
2. Category, attempt and weight
3. The six attempts
4. The original decision: referees, then jury
5. The review: its label on the left (deliberation, panel review, challenge, vote...), the lights of its vote on the right, empty until people vote. Every review has this look, only the label changes
6. The verdict (Good Lift / No Lift / New Record) with its reason

The verdict stays for `holdSeconds`, as any final call. Jury circles and review votes follow the OWLCMS
"jury decisions on scoreboard" setting.
