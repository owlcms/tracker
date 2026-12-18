# Lower Third - Minimal Status Overlay

A transparent overlay scoreboard designed for live video streaming. Shows minimal information in the lower corner of the screen.

## Features

- **Transparent Background** - Semi-transparent cards with blur effect for professional overlay look
- **Current Athlete** - Name, team, requested weight, and lift type
- **Clock** - On the second line of the card
- **Decision Lights** - Added to the athlete card when decisions are visible, and held long enough to be read
- **Session-Aware** - Automatically hides when session is complete
- **Click-Through** - Overlay doesn't block mouse clicks on underlying content

## Usage

### Basic URL
```
http://localhost:8096/lower-third?fop=Platform_A
```

### URL Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `fop` | string | `A` | Field of play name (required) |
| `position` | string | `bottom-right` | Overlay position: `bottom-right`, `bottom-left`, `top-right`, `top-left` |
| `fontSize` | string | `medium` | Text size: `small`, `medium`, `large` |
| `holdSeconds` | number | `8` | How long the final call stays: `5`, `8`, `10`, `15` |

### Examples

**Bottom right corner (default):**
```
http://localhost:8096/lower-third?fop=Platform_A
```

**Bottom left corner:**
```
http://localhost:8096/lower-third?fop=Platform_A&position=bottom-left
```

**Large text for 4K displays:**
```
http://localhost:8096/lower-third?fop=Platform_A&fontSize=large
```

**Top right corner with small text:**
```
http://localhost:8096/lower-third?fop=Platform_A&position=top-right&fontSize=small
```

## Display States

There is a single card, on the left. Its bottom edge does not move (top edge for the `top-` positions): it grows as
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

## OBS Studio Integration

### Adding as Browser Source

1. **Add Browser Source**
   - Right-click in Sources → Add → Browser
   - Name: "OWLCMS Lower Third"

2. **Configure**
   - URL: `http://localhost:8096/lower-third?fop=Platform_A`
   - Width: `1920` (match your canvas)
   - Height: `1080` (match your canvas)
   - FPS: `30`
   - ✅ Check "Shutdown source when not visible"
   - ✅ Check "Refresh browser when scene becomes active"

3. **Position**
   - The overlay positions itself based on `position` parameter
   - You can also manually position in OBS if needed

### Multiple FOPs

Add separate browser sources for each platform:
```
Platform A: http://localhost:8096/lower-third?fop=Platform_A
Platform B: http://localhost:8096/lower-third?fop=Platform_B
Platform C: http://localhost:8096/lower-third?fop=Platform_C
```

## Styling

The overlay uses semi-transparent black cards with white text:
- **Background**: `rgba(0, 0, 0, 0.85)` with blur effect; the clock and weight colours are the OWLCMS "no grid" ones
- **Text**: White with shadow for readability
- **Border**: Subtle white border for definition
- **Weight**: blue `#2597f1`; **clock**: yellow `#fde047`, break clock sky blue
- **Interruption**: red card

## Data Sources

All data comes from OWLCMS via WebSocket:
- **Athlete Info**: From `type="update"` messages (fullName, teamName, weight, attemptNumber)
- **Timer**: From `type="timer"` messages (athleteTimerEventType, athleteMillisRemaining, timeAllowed, athleteInitialWarningMillis, athleteFinalWarningMillis)
- **Decisions**: From `type="decision"` messages (d1, d2, d3, decisionsVisible)

## Architecture

```
OWLCMS → WebSocket → Competition Hub
                          ↓
                    helpers.data.js (server-side processing)
                          ↓
                    page.svelte (display only)
                          ↓
                    Browser/OBS overlay
```

### Server-Side (helpers.data.js)
- Extracts current athlete info
- Cleans HTML entities (– and — for proper display)
- Detects timer running state
- Detects decision visibility
- Returns minimal data structure

### Client-Side (page.svelte)
- Autonomous timer countdown using shared timer-logic
- Conditional rendering based on state
- Position and font size styling
- Decision light colors

## Troubleshooting

### Overlay not showing
1. Check FOP parameter matches OWLCMS platform name
2. Verify competition hub has data: Check other scoreboards
3. Check browser console for errors

### Timer not counting down
1. Verify OWLCMS is sending timer events
2. Check timer state in browser console: `timerState`
3. Ensure timer-logic.js is working (check other scoreboards)

### Decision lights not showing
1. OWLCMS must have `decisionsVisible=true` in decision message
2. Check decision state: Should have `visible: true`
3. Verify all three referee decisions are being received

### Overlay blocks clicks in OBS
1. This shouldn't happen (CSS has `pointer-events: none`)
2. If it does, check OBS browser source interaction settings

## Performance

- **Lightweight**: Only renders visible components
- **No SSE polling**: Uses shared timer-logic for autonomous countdown
- **Minimal DOM**: Maximum 3 cards on screen at once
- **Efficient**: Hidden cards are completely removed from DOM

## Future Enhancements

- [ ] Custom color themes
- [ ] Team logo display
- [ ] Athlete photo overlay
- [ ] Record attempt indicator (national/world record)
- [ ] Competition name display option
- [ ] Custom CSS via URL parameter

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
