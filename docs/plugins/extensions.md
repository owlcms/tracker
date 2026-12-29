# Extending a Plugin

An extension is a plugin that has only a `config.js`. It uses the code and the page of another plugin, and changes its options or its scores. It has
its own card and address.

Only `teams/team-scoreboard` can be extended this way. To change the name or the options of another standard plugin, see
[Changing or extending a plugin](config.md#changing-or-extending-a-plugin).

## Example: the scores of a federation

This is `plugins/federation-scores/config.js`. Its page is at `/federation-scores?fop=A`.

```javascript
import { parseFormattedNumber } from '@owlcms/tracker-core/utils';
import { calculateSinclair2024 } from '@owlcms/tracker-core/scoring';

export default {
  name: 'Federation Scores',
  description: 'Team competition with totals divided by body weight, or modified Sinclair totals',
  category: 'team',
  delegateTo: 'teams/team-scoreboard',
  requires: ['flags_zip'],
  options: [
    {
      key: 'scoringSystem',
      label: 'Scoring System',
      type: 'select',
      options: ['BW', 'SinclairM', 'Sinclair', 'QPoints'],
      default: 'BW',
      description: 'BW = total / body weight. SinclairM = Sinclair, multiplied by 1.5 for women'
    }
  ]
};

export function calculateScore(total, bw, gender, age, system, { athlete } = {}) {
  const best = parseFormattedNumber(athlete?.bestSnatch) + parseFormattedNumber(athlete?.bestCleanJerk);
  if (system === 'BW') return bw > 0 ? best / bw : 0;
  if (system === 'SinclairM') return calculateSinclair2024(best, bw, gender) * (gender === 'F' ? 1.5 : 1);
  return null; // the standard calculation, for the other systems
}
```

- **`delegateTo`** is the plugin that this one extends.
- **`options`** are the only options of the extension: those of the team scoreboard are not added. Copy the ones that your users need from the
  [`config.js` of the team scoreboard](https://github.com/owlcms/tracker/blob/main/src/plugins/teams/team-scoreboard/config.js). Your scoring systems must be choices of
  `scoringSystem`.
- **`calculateScore`** gives the score of an athlete.

## `calculateScore`

| Parameter | |
|---|---|
| `total` | the total of the athlete, actual or predicted |
| `bw` | the body weight |
| `gender` | `'M'` or `'F'` |
| `age` | the age |
| `system` | the choice made in `scoringSystem` |
| `context.athlete` | the athlete, with all the fields |

It returns the score, or `null` to use the calculation of the team scoreboard.

`@owlcms/tracker-core/scoring` has the usual formulas, such as `calculateSinclair2024`, `calculateQPoints` and `calculateGamx`.

## Changing the standard team scoreboard instead

To change the scores of the standard card, without a second one, name the folder `plugins/team-scoreboard` and leave `delegateTo` out. The options are then
added to the standard ones, and `calculateScore` works in the same way.

## If your extension was made for Tracker 3

Move its folder from `extensions/` to `plugins/`. The folders can stay grouped: `plugins/france/équipes/config.js` is at `/équipes`.
