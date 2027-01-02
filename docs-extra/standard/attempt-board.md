# Attempt Board

Full-screen display of the current athlete, with the weight, the plates, the clock and the decisions of the referees. It is the attempt board of OWLCMS, with its style sheets.

## Styles

| Style | Address |
|---|---|
| **No Grid** | `/attempt-board?fop=A` |
| **Grid** | `/attempt-board?fop=A&grid=true` |
| **Public** | `/attempt-board?fop=A&public=true` |
| **Transparent** | `/attempt-board?fop=A&video=true` |

They are the styles of OWLCMS with these names. They have the same layout, with different colors. As in OWLCMS, the **Transparent** attempt board has a dark blue background: it is the scoreboards that are transparent.

The style is the one selected for all the scoreboards on the home page, or the one in the settings of the attempt board. You can also have a theme of your own, with the same four styles: see [Changing the Theme of a Scoreboard](../../docs/plugins/scoreboard-themes.md).

## On a phone or a small tablet

With the theme **Mobile-Responsive**, it is the same board, in the colors of the other Mobile-Responsive scoreboards: a black background, and the weight and the clock in green. `/attempt-board` has this theme on a phone or a small tablet,
and the theme for all the scoreboards on the other screens. `/attempt-board?theme=mobile` has it on any screen. See
[Which theme and style a page has](../../docs/plugins/scoreboard-themes.md#which-theme-and-style-a-page-has).

## Layout

```
┌─────────────────────────────────────────────────────────────────┐
│ HOLME                                                           │
│ Ragnar G.                                                       │
│ Tambarskjelvar IL                                               │
├────────┬──────────────┬─────────────────────────┬───────────────┤
│  [3]   │  SM >109     │                         │  C. & J. #2   │
├────────┴──────────────┤   ══╦════════════╦══    ├───────────────┤
│ 208 kg                │     ║▓▓▓▓▓▓▓▓▓▓▓▓║      │    2:00       │
└───────────────────────┴─────────────────────────┴───────────────┘
```

- **Top section**: last name, first name, team, and the flag and picture when there are some
- **Middle left**: Start number in red box, category
- **Middle center**: Barbell with plates visualization
- **Middle right**: Attempt label (e.g., "C. & J. #2")
- **Bottom left**: Weight in kg (large, cyan)
- **Bottom right**: Timer (yellow when running)

## Records

A banner moves across the board, in place of the team and the flag, when the athlete attempts or breaks a record. It names the records. This needs OWLCMS 70: with an earlier version, the banner only says that there is a record.

The `disableRecordHighlight` feature switch of OWLCMS turns the banner off here too. Personal bests are not announced.

## Decision Display

When referees give decisions, the plates/timer area is replaced with:

1. **Down signal**: Large green down arrow (▼)
2. **Referee lights**: Three rectangles (white = good, red = no lift), or a circle for a single referee

With OWLCMS 69 the cells are drawn from `decisionState`, as computed by OWLCMS (nothing is re-derived):

- **Referee cells**: `empty`, `voted` (gray), `white`, `red`.
- **Jury circles**: one per juror below the referee cells, same states, when `showJuryVotes` is on.
- **Review break** (jury deliberation, adjudication panel review, challenge): the board shows the athlete under review, with the attempted lift and weight; the decision area is shown when a review vote is open or cells are shown. The team row becomes the review label (`PublicMsg.JuryDeliberation`, `PublicMsg.AdjudicationPanelReview` or `PublicMsg.CHALLENGE`).
- **Jury card**: after a jury Good Lift / No Lift (`adjudicationDecision`, not for Speaker-only notifications) a card shows Reversal / Confirmed, the decision ("New Record!" instead of Good Lift when the decision makes a record), athlete, judged attempt and, for a No Lift, the rule (`<code> - Jury.incorrect.<code>`). It stays for `juryCardSeconds`, counted from the arrival of the decision.

With an older OWLCMS (no `decisionState`) only the referee decision is shown, as before.

## Introductions and countdowns

Ceremonies can overlay `FIRST_SNATCH`; they do not require `breakType: CEREMONY`.
The board shows the athletes' or officials' introduction title while the ceremony mode is active.
Athletes' introduction has no countdown, weight or barbell. Officials' introduction keeps the running
break countdown visible but hides the weight and barbell. Ending the ceremony restores the before-snatch
title and loading display without restarting the countdown. A timer with no valid countdown is hidden,
not shown as `0:00`.

## Plate Visualization

Plates are calculated from the platform configuration stored in the OWLCMS database:

- **Large plates (bumper)**: 25kg (red), 20kg (blue), 15kg (yellow), 10kg (green), 5kg (white), 2.5kg (red)
- **Collar**: 2.5kg (black with white border)
- **Small plates (change)**: 5kg, 2.5kg, 2kg, 1.5kg, 1kg, 0.5kg

Bar weight is automatically determined by gender (20kg men, 15kg women) or platform configuration.

## Settings

| Setting | In the address | Default | |
|---|---|---|---|
| Language | `lang` | `en` | the language of the texts |
| Show Plates | `showPlates` | yes | the plates on the bar |
| 3D Plates | `threeDPlates` | yes | |
| Plates Gallery | `platesGallery` | no | the loading for any weight, to check the plates and the colors of the bars |
| Show Timer | `showTimer` | yes | |
| Show Decisions | `showDecisions` | yes | the lights of the referees |
| Show Jury Votes | `showJuryVotes` | `auto` | `auto` follows the OWLCMS setting "jury decisions on attempt board" |
| Jury Card Duration (seconds) | `juryCardSeconds` | 5 | 0: the decision of the jury is not shown |
