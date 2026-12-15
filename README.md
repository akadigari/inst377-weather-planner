# College Park Weather Planner

Project owner: Ayush Kadigari

Live website: [College Park Weather Planner](https://inst377-weather-planner.vercel.app)

This INST377 project helps students compare the next seven days of weather in College Park before planning an outdoor activity. The Planner shows daily high temperatures, precipitation chances and a bar chart. Visitors can save a date and activity to a shared list stored in Supabase.

## Pages

- Home explains the site.
- Planner shows the forecast and saved activities.
- About explains the purpose and data source.
- Help explains how to use the planner.

## Target browsers

Current desktop Chrome, Firefox, Edge and Safari. The layout also adjusts to smaller screens. The current tested browsers and outstanding checks are listed in [testing notes](docs/testing.md).

## Developer documentation

[Developer Manual](docs/developer-manual.md) and [database setup](docs/database.sql).

The manual is also included below, as requested in the final deliverable instructions.

## Project status

Deployed on Vercel and checked on December 15, 2026. All four pages and the three API routes work on the public site. A plan saved through the deployed site stayed in the list after a page reload. Chrome and Safari displayed the forecast, chart and shared plans. All 19 automated tests passed on December 14. See the testing notes for details.

---

# Developer Manual

## Project setup

This project starts with Anmol Dash's [Week 13 Express example](https://github.com/anmoldash98/inst377-week13-sampleapp-fa26). It keeps `index.js`, the `public` folder, CommonJS imports and the Vercel configuration. The customer example has been changed into a weather and activity planner.

Use Node.js 22. From the project folder, run:

```sh
npm ci
cp .env.example .env
npm start
```

Open `http://localhost:3000`. Open the site through the server rather than double-clicking an HTML file. If that port is busy, change `PORT` in `.env`.

The server uses Express, body-parser, dotenv, the Supabase JavaScript client and express-rate-limit. The Planner page loads Chart.js 4.6.3 and SweetAlert2 11.26.26 from jsDelivr. These are the two libraries that provide visible front-end features. There is no front-end build step.

## Connect Supabase

1. Create a free Supabase project. Choose and save your database password yourself.
2. Open its SQL Editor. Run [database.sql](docs/database.sql) once to create the `plans` table and its permissions.
3. Get the project URL from the Connect panel and a secret key from Settings > API Keys. A legacy `service_role` key also works. A publishable or `anon` key cannot use the restricted table.
4. Put the values in your local `.env` as `SUPABASE_URL` and `SUPABASE_KEY`. Do not put the database password in either field.
5. Restart the server. Save a plan, reload the page and check that it is still there.

The table has `id`, `date` and `activity`. Row Level Security stays on. Browser roles do not have table access; the server's secret key handles reads and writes. Keep `.env` out of GitHub. The site intentionally has a shared list without user accounts, so any visitor can submit an activity through the server.

When the database settings are absent, the forecast still works, but the plan routes return 503. The site does not use fake saved data or browser storage as a replacement for Supabase.

## Files

| File                  | Purpose                                             |
| --------------------- | --------------------------------------------------- |
| `index.js`            | Express server, validation and the three API routes |
| `public/index.html`   | Home page                                           |
| `public/planner.html` | Forecast, form and shared list                      |
| `public/planner.js`   | Fetch calls, table updates, chart and messages      |
| `public/about.html`   | Project purpose and data source                     |
| `public/help.html`    | User instructions                                   |
| `public/style.css`    | Styles shared by all four pages                     |
| `docs/database.sql`   | Database table and permissions                      |
| `tests`               | Automated server checks                             |
| `vercel.json`         | Routes and build settings for Vercel                |

## Server API

All three browser data requests go to this Express server. The browser does not call Open-Meteo or Supabase directly.

| Method and route | What it does                                                  | Success                   |
| ---------------- | ------------------------------------------------------------- | ------------------------- |
| `GET /weather`   | Requests the next seven days from Open-Meteo for College Park | 200 with a `daily` object |
| `GET /plans`     | Reads up to 100 plans from Supabase, newest saved first       | 200 with an array of rows |
| `POST /plans`    | Validates and saves a date and activity in Supabase           | 201 with the saved row    |

A weather response has matching `daily.time`, `daily.temperature_2m_max` and `daily.precipitation_probability_max` arrays. Temperatures use Fahrenheit. Dates use America/New_York time. A missing reading stays `null`, and the table displays "Not available." The API uses College Park coordinates 38.99, -76.94, as in the API Testing deliverable.

A POST request uses `Content-Type: application/json` and this shape:

```json
{ "date": "YYYY-MM-DD", "activity": "Play spikeball" }
```

Replace the date with today or one of the next six dates in College Park. The server trims the activity and accepts 1 to 80 characters. It returns only the saved row's `id`, `date` and `activity`.

Errors contain a `message` string. Invalid input or JSON returns 400; cross-site writes return 403; a body over 4 KB returns 413; non-JSON writes return 415; too many requests return 429; unavailable upstream services return 502; missing database settings return 503. The page keeps save failures separate from confirmed saves.

The server limits each visitor to 60 API requests per minute. The in-memory limit resets when a server instance restarts and is not shared between Vercel instances. It is basic protection for a class demo, not a complete public abuse-control system.

## Tests

Run:

```sh
npm test
```

Tests use Node's built-in test runner. They start local servers and replace external responses. They test pages, forecast handling, date/activity validation, saved rows, errors, request limits and missing database configuration. They do not write to a real Supabase project. See [testing.md](docs/testing.md) for the current manual checks and remaining checks.

Before submission, test saving and reloading against the actual database. Also compare Chrome and Safari or Firefox, then repeat the main flow on the deployed site.

## Deploy to Vercel

1. Put this folder in your public GitHub project repository. Do not upload `.env`, `node_modules` or `.vercel`.
2. Import that repository into Vercel. Use the root containing `package.json` and `index.js`; there is no separate front-end build command.
3. Add `SUPABASE_URL` and `SUPABASE_KEY` as server environment variables in Vercel. Do not use a public/browser variable prefix.
4. Deploy, then open all four pages and test all three API routes through the Planner.
5. Put the live Vercel URL in the README and submit the GitHub URL to Canvas.

The instructor's Node builder is retained. The config also includes `public/**` as static output, so HTML, CSS and browser JavaScript are deployed. Only `/weather` and `/plans` go to the server. The server exports the Express app for Vercel and also supports `npm start` locally.

## Limitations and next steps

- Forecasts and the two front-end libraries need an internet connection.
- This version supports College Park only.
- Plans are public and cannot be edited or deleted through the site.
- The shared list displays the 100 newest entries.
- An interrupted save may have reached the database. Reload the list before retrying.
- Free Supabase projects may pause after inactivity. Check project status if database requests fail.
- Future changes could add plan editing, deletion, other locations and stronger abuse controls.

## Sources

- [Open-Meteo API](https://open-meteo.com/en/docs)
- [Supabase JavaScript API](https://supabase.com/docs/reference/javascript/introduction)
- [Supabase keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Chart.js](https://www.chartjs.org/docs/latest/)
- [SweetAlert2](https://sweetalert2.github.io/)
- [Express on Vercel](https://vercel.com/docs/frameworks/backend/express)
