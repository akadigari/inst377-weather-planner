# Testing notes

Initial browser checks: December 10, 2026. Successful live database check: December 11, 2026. Latest checks: December 14, 2026.

## Database recovery

On December 14, the Supabase dashboard reported the project as Unhealthy. Its API returned HTTP 526, so the local `/plans` route returned a clear 502 error. The forecast still loaded. After an approved project restart, `/plans` returned 200 with the earlier record. Saving `Take a walk (test plan)` for December 15 succeeded in Chrome, and the new record remained after a page reload.

## Verified so far

- All 19 automated checks passed on December 14, 2026, including three tests for overlapping saved-plan refreshes. They use simulated Open-Meteo and Supabase responses, not real saved records. Earlier server line coverage was 94.51%; coverage was not measured again for this run and does not measure browser or deployment coverage.
- The live Open-Meteo request returned seven matching dates, temperatures and precipitation probabilities through the local `/weather` route.
- Chrome displayed the forecast table and Chart.js chart using that live response. Refreshing left seven rows and one chart. All four navigation links worked.
- With no database settings, `/plans` returned 503 and the page displayed a clear unavailable message. A browser save attempt showed the SweetAlert2 error message and did not claim a successful save.
- The installed server dependencies passed `npm audit` with zero reported vulnerabilities.
- The public GitHub repository was uploaded and its main branch was readable without signing in on December 14.

- The real Supabase project is connected using a server key stored only in the ignored local `.env` file. The `plans` table has row level security enabled and browser roles have no table access.
- In Chrome, saving `Play spikeball (test plan)` for December 12 returned the SweetAlert2 success message and displayed the activity. After a page reload and local server restart, `GET /plans` returned the same saved row (id 1). This test used the real Supabase database.

## Still required before submission

- Compare the site in a second desktop browser. The attempted Safari launch timed out, so no Safari verification is claimed.
- Deploy to Vercel and test all four pages, both libraries and all three routes there.
- Add the live URL to the README.

## Manual check steps

1. Navigate through Home, Planner, About and Help.
2. Refresh the forecast. Check that there are seven rows and one chart, not duplicate charts.
3. Submit an empty form and a blank-space activity. Neither should save.
4. Choose a date in the next seven days and save an activity.
5. Confirm the message, then reload saved plans and refresh the page.
6. Enter text containing angle brackets. It should display as text, not HTML.
7. Check a narrow window for readable tables and reachable buttons.
8. Test the deployed site separately. Local success alone does not verify Vercel.
