# Team Scoreboard

The athletes of the session grouped by team, with the current and predicted scores of the teams. **Export Results**, in the settings,
produces an Excel file.

The file has the whole competition: all the sessions and all the platforms. It has the women's teams and the men's teams, whichever the scoreboard
shows, or the mixed teams if the gender is `MF`. The first sheet has the teams in winning order, the second has the athletes
grouped by team, and the third has one row for each athlete. The other settings, such as the scoring system, are used as they are on the screen.

## Rules for Gendered Team Competitions

Normal team competitions are gendered, with separate men and women scores.

1. **Sessions contain athletes of a single gender.**
   - The scoreboard has 3 modes: M, F or MF. For gendered competitions, M or F is used, and the scoreboard will switch to the current gender of the current session.
2. **Any kg lifted scores points.**
   - If an athlete bombs out in snatch, they can still score points in clean-and-jerk.
   - Same for a bomb-out in clean-and-jerk - the kilos lifted in snatch score points.
3. **Scores are computed using the competition Sinclair coefficients, without age factors.**
   - Standard Sinclair always follows the competition's configured Sinclair year.
   - SMHF defaults to 2020 coefficients before the masters age factor is applied, but the tracker can override that year.
   - SMHF age factors default to the 2020 Standard table, with an optional 2025 alternate published age-factor variant.
   - The predicted score assumes the next declared lift is successful.
4. **Team scores are the sum of the scores for the top athletes of the same gender**
   - Team members contributing to the score are highlighted.
   - The number of top athletes counted is configurable.
5. **Number of members in the team is not enforced by the scoreboard.**
   - The scoreboard will show all athletes. OWLCMS can give warnings on team sizes.

## Rules for Mixed Team Competitions

Mixed competitions are selected with the **Gender** setting `MF`.

1. **Sessions include a single gender, to avoid barbell loading issues**
2. **In a mixed competition, the scoreboard is opened in "MF" mode, and will not change according to the gender of the current session**
3. **Team scores are computed by adding the best men's scores with the best women's scores.**
   - Highlights show which athletes of each gender have been selected.
   - The number of top athletes per gender is configurable.

## Settings

| Setting | In the address | Default | |
|---|---|---|---|
| Scoring System | `scoringSystem` | `Sinclair` | `Sinclair`, `SMHF`, `Q-Points`, `Q-Masters`, `GAMX`, `GAMX-M`, `GAMX-A`, `GAMX-U`, `TeamPoints` |
| Gender | `gender` | `Current` | `M`, `F`, `MF`, or `Current` to follow the current athlete |
| Show Current Attempt Info | `currentAttemptInfo` | yes | the current athlete at the top |
| Keep Teams in Fixed Order | `fixedTeamOrder` | yes | alphabetical order, instead of by score |
| Show Predicted Totals | `showPredicted` | no | see [Predicted totals](predicted-totals.md) |
| Include Clean & Jerk Declaration | `cjDecl` | yes | |
| No Total After Three Failed Attempts | `enforceBombout` | no | |
| Include All Athletes | `allAthletes` | yes | all the athletes count, instead of the best ones |
| Best Scores, Men's Team / Women's Team | `topM`, `topF` | 4 | |
| Best Men's / Women's Scores, Mixed Team | `topMFm`, `topMFf` | 2 | |
| Sinclair Year, Age Factor Year for SMHF | `smhfOverrideSinclairYear`, `smhfAgeFactorYear` | `2020` | |
| Export Only the Athletes Included in the Team Score | `exportOnlyScoringAthletes` | yes | |

The page is at `/team-scoreboard?fop=A`. A setting can be given in the address, such as `&gender=MF`. See
[Extending a plugin](../../docs/plugins/extensions.md) to make a variant with other scoring rules.
