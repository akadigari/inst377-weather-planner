// This follows the Express and Supabase setup from the Week 13 example.
const express = require("express");
const bodyParser = require("body-parser");
const supabaseClient = require("@supabase/supabase-js");
const dotenv = require("dotenv");
const { rateLimit } = require("express-rate-limit");

dotenv.config({ quiet: true });
const app = express();
const port = process.env.PORT || 3000;
// Read the visitor's address passed along by Vercel.
if (process.env.VERCEL) app.set("trust proxy", 1);

app.use(bodyParser.json({ limit: "4kb" }));
app.use(express.static(__dirname + "/public"));

// Keep the database key on the server.
let supabase = null;
if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
  supabase = supabaseClient.createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY,
    { auth: { persistSession: false } }
  );
} else {
  console.log("Supabase is not connected yet. The forecast can still load.");
}

// Limit each visitor to 60 requests per minute.
app.use(
  ["/weather", "/plans"],
  rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      message: "Too many requests. Please wait a minute and try again."
    }
  })
);

app.get("/", (req, res) => {
  res.sendFile("public/index.html", { root: __dirname });
});

// Check that the date is today or one of the next six days.
function checkDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }
  const day = new Date(date + "T12:00:00Z");
  if (isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    return false;
  }
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/New_York"
  });
  const lastDay = new Date(today + "T12:00:00Z");
  lastDay.setUTCDate(lastDay.getUTCDate() + 6);
  return date >= today && date <= lastDay.toISOString().slice(0, 10);
}

// Check that the weather has seven days of usable data.
function checkWeather(daily) {
  if (
    !daily ||
    !Array.isArray(daily.time) ||
    !Array.isArray(daily.temperature_2m_max) ||
    !Array.isArray(daily.precipitation_probability_max)
  ) {
    return false;
  }
  if (
    daily.time.length !== 7 ||
    daily.temperature_2m_max.length !== 7 ||
    daily.precipitation_probability_max.length !== 7
  ) {
    return false;
  }
  for (let i = 0; i < 7; i++) {
    const high = daily.temperature_2m_max[i];
    const rain = daily.precipitation_probability_max[i];
    if (
      !checkDate(daily.time[i]) ||
      (i > 0 && daily.time[i] <= daily.time[i - 1])
    ) {
      return false;
    }
    if (high !== null && !Number.isFinite(high)) return false;
    if (rain !== null && (!Number.isFinite(rain) || rain < 0 || rain > 100)) {
      return false;
    }
  }
  return true;
}

// Get the forecast from Open-Meteo and send it back to the page.
app.get("/weather", async (req, res) => {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    "?latitude=38.99&longitude=-76.94" +
    "&daily=temperature_2m_max,precipitation_probability_max" +
    "&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=7";
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok)
      throw new Error("Weather service returned " + response.status);
    const data = await response.json();
    if (!checkWeather(data.daily))
      throw new Error("Weather response was incomplete");
    res.json({ daily: data.daily });
  } catch (error) {
    console.error("Weather request failed:", error.message);
    res
      .status(502)
      .json({ message: "The forecast could not load. Please try again." });
  }
});

// Read the saved plans from Supabase, starting with the newest ones.
app.get("/plans", async (req, res) => {
  if (!supabase) {
    return res
      .status(503)
      .json({
        message: "Saved plans are unavailable until the database is connected."
      });
  }
  try {
    const { data, error } = await supabase
      .from("plans")
      .select("id,date,activity")
      .order("id", { ascending: false })
      .limit(100);
    if (error) throw error;
    res.set("Cache-Control", "no-store");
    res.json(data);
  } catch (error) {
    console.error(
      "Could not load plans:",
      error.code || "database connection error"
    );
    res
      .status(502)
      .json({ message: "Saved plans could not load. Please try again." });
  }
});

// Check the form values before saving a new plan in Supabase.
app.post("/plans", async (req, res) => {
  // Other websites should not be able to submit this page's form.
  const origin = req.get("origin");
  if (req.get("sec-fetch-site") === "cross-site") {
    return res
      .status(403)
      .json({ message: "Please save plans from this website." });
  }
  if (origin) {
    try {
      if (new URL(origin).host !== req.get("host")) {
        return res
          .status(403)
          .json({ message: "Please save plans from this website." });
      }
    } catch {
      return res
        .status(403)
        .json({ message: "The request origin is not valid." });
    }
  }
  if (!req.is("application/json")) {
    return res.status(415).json({ message: "Please send the plan as JSON." });
  }
  const date = req.body && req.body.date;
  const activity = req.body && req.body.activity;
  if (!checkDate(date)) {
    return res
      .status(400)
      .json({ message: "Choose a date from today through the next six days." });
  }
  if (
    typeof activity !== "string" ||
    activity.trim().length === 0 ||
    activity.trim().length > 80
  ) {
    return res
      .status(400)
      .json({ message: "Enter an activity between 1 and 80 characters." });
  }
  if (!supabase) {
    return res
      .status(503)
      .json({
        message: "Your plan was not saved. The database is not connected yet."
      });
  }
  try {
    const { data, error } = await supabase
      .from("plans")
      .insert([{ date: date, activity: activity.trim() }])
      .select("id,date,activity");
    if (error || !data || data.length === 0)
      throw error || new Error("No saved row");
    res.status(201).json(data[0]);
  } catch (error) {
    console.error(
      "Could not save plan:",
      error.code || "database connection error"
    );
    res
      .status(502)
      .json({
        message:
          "The save could not be confirmed. Reload saved plans before trying again."
      });
  }
});

// Send a message if the request is too big or has broken JSON.
app.use((error, req, res, next) => {
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "That request is too large." });
  }
  if (error.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ message: "The request must contain valid JSON." });
  }
  console.error("Server request failed.");
  res.status(500).json({ message: "Something went wrong. Please try again." });
});

// Vercel uses this app. npm start runs it on this computer.
module.exports = app;
if (require.main === module) {
  app.listen(port, () => {
    console.log("Weather Planner: http://localhost:" + port);
  });
}
