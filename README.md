# College Park Weather Planner

Ayush Kadigari

INST377

[Open the website](https://inst377-weather-planner.vercel.app)

This site shows the next seven days of weather in College Park. You can check the daily highs and rain or snow chances, then save a date and activity. Plans stay in a shared list using Supabase.

I'm an Information Science and Economics double major. I like playing spikeball, building Legos and listening to house music. You could use this site to pick a day for spikeball.

There are three pages: Home, About and Planner. The Planner has the forecast, chart and saved plans.

## Browsers

The site is meant for desktop Chrome, Safari, Firefox and Edge. Chrome and Safari were checked on December 15, 2026. Firefox and Edge have not been tested. The layout also adjusts to smaller windows.

## Documentation

[Developer Manual](docs/developer-manual.md)

The manual is also below because the rubric asks for it in the README.

# Developer Manual

## Setup

The project uses the class [Week 13 example](https://github.com/anmoldash98/inst377-week13-sampleapp-fa26). The server is in `index.js`, and the website files are in `public`.

Install Node.js 22. In the project folder, run:

```sh
npm ci
```

`npm ci` installs the packages listed in `package-lock.json`. These include Express, body-parser, dotenv, Supabase and express-rate-limit. Chart.js makes the chart, and SweetAlert2 shows save messages. The page loads those two libraries online.

## Connect the database

1. Create a Supabase project.
2. Run [database.sql](docs/database.sql) in its SQL Editor once. This makes the `plans` table.
3. Create a file named `.env` in the project folder.
4. Add `SUPABASE_URL=your_project_url` and `SUPABASE_KEY=your_server_key` on separate lines. Replace those example values with your Supabase project URL and secret key or legacy `service_role` key. Use the server key, not the database password or public key.

Keep `.env` out of GitHub. Only the server uses the key. The SQL file keeps direct browser access to the table turned off.

## Run the website

```sh
npm start
```

Open `http://localhost:3000`. If port 3000 is busy, change `PORT` in `.env`. Restart the server after changing `.env`. Open the site through the server, not by double-clicking the HTML file.

## Main files

- `public/index.html`: Home page.
- `public/about.html`: About page.
- `public/planner.html`: Form, tables and chart space.
- `public/planner.js`: Loads weather, draws the chart and saves plans.
- `public/style.css`: Styles for all pages.
- `index.js`: Server and database requests.
- `vercel.json`: Deployment settings from the class example, with the public files included.

## Server routes

The page makes all three fetch calls to our server.

- `GET /weather`: Gets seven days of College Park weather from Open-Meteo. Returns `daily` with dates, high temperatures and rain or snow chances.
- `GET /plans`: Reads the latest 100 plans from Supabase, newest saved first.
- `POST /plans`: Checks the date and activity, then saves them in Supabase. Returns the saved plan with its `id`, `date` and `activity`.

The weather route uses the same Open-Meteo API as the API Testing deliverable. Temperatures are in Fahrenheit. A missing weather value appears as "Not available."

To save a plan, send JSON with `Content-Type: application/json`:

```json
{ "date": "YYYY-MM-DD", "activity": "Play spikeball" }
```

Use today or one of the next six days in College Park. The activity must have 1 to 80 characters after extra spaces at the ends are removed.

Successful reads return 200, and a save returns 201. Errors include a `message`. Bad input returns 400, a request from another site returns 403, a large request returns 413, and a request that is not JSON returns 415. Too many requests return 429. A weather or database error returns 502, missing database settings return 503, and an unexpected server error returns 500.

## Testing

There are no automated tests included. To check the website:

1. Open Home, About and Planner and check the navigation.
2. Refresh the forecast and check for seven days in the table and chart.
3. Save a date and activity, then reload the page and check that the plan stays.
4. Try an empty form. It should not save.
5. Check the page in another desktop browser.

## Deploy

1. Upload the project to your public GitHub repository. Leave out `.env` and `node_modules`.
2. Import the repository into Vercel. Use the project root with `package.json`.
3. Add `SUPABASE_URL` and `SUPABASE_KEY` as server environment variables in Vercel.
4. Deploy and check the pages. Save a plan, reload, and check that it stays.

## Known limits and next steps

The site only covers College Park. Plans are public, and users cannot edit or delete them yet. The list shows the newest 100 plans. Weather and the libraries need an internet connection. If Supabase is paused, plans will not load or save.

If a save fails partway through, reload the list before trying again. It may have saved already. The server allows 60 API requests per visitor per minute. This limit resets when the server restarts and is separate on each Vercel server.

Future changes could add other cities and buttons to edit or delete a plan.
