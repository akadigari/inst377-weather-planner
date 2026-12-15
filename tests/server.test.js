// These tests replace external responses. They do not write to a real database.
const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const httpFetch = global.fetch;
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_KEY = "test-only-not-a-real-key";
const app = require("../index");
let server;
let address;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  address = "http://127.0.0.1:" + server.address().port;
});
after(() => {
  server.closeAllConnections();
  server.close();
});

function dates() {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/New_York"
  });
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today + "T12:00:00Z");
    day.setUTCDate(day.getUTCDate() + i);
    return day.toISOString().slice(0, 10);
  });
}
function forecast() {
  return {
    daily: {
      time: dates(),
      temperature_2m_max: [40, 42, 43, 44, 45, 46, 47],
      precipitation_probability_max: [0, 10, 20, 30, 40, 50, 60]
    }
  };
}
function stub(data, status = 200) {
  return mock.method(
    global,
    "fetch",
    async () =>
      new Response(JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json" }
      })
  );
}
async function post(body, extra = {}) {
  return httpFetch(address + "/plans", {
    method: "POST",
    headers: { "content-type": "application/json", ...extra },
    body: JSON.stringify(body)
  });
}

test("serves all four pages and the stylesheet", async () => {
  for (const path of [
    "/",
    "/planner.html",
    "/about.html",
    "/help.html",
    "/style.css"
  ]) {
    const response = await httpFetch(address + path);
    assert.equal(response.status, 200, path);
  }
});
test("returns seven real-shaped forecast entries and uses the specified API query", async () => {
  const call = stub(forecast());
  try {
    const response = await httpFetch(address + "/weather");
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).daily.time, dates());
    const url = new URL(call.mock.calls[0].arguments[0]);
    assert.equal(url.hostname, "api.open-meteo.com");
    assert.equal(url.searchParams.get("temperature_unit"), "fahrenheit");
    assert.equal(url.searchParams.get("timezone"), "America/New_York");
    assert.equal(url.searchParams.get("forecast_days"), "7");
  } finally {
    call.mock.restore();
  }
});
test("weather upstream HTTP failure returns 502 without leaking its response", async () => {
  const call = stub({ error: "private debug details" }, 500);
  try {
    const response = await httpFetch(address + "/weather");
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /private debug/);
  } finally {
    call.mock.restore();
  }
});
test("malformed forecast is rejected", async () => {
  const call = stub({ daily: { time: ["wrong"] } });
  try {
    assert.equal((await httpFetch(address + "/weather")).status, 502);
  } finally {
    call.mock.restore();
  }
});
test("missing weather readings remain null instead of becoming zero", async () => {
  const data = forecast();
  data.daily.temperature_2m_max[2] = null;
  data.daily.precipitation_probability_max[2] = null;
  const call = stub(data);
  try {
    const response = await httpFetch(address + "/weather");
    assert.equal(response.status, 200);
    assert.equal((await response.json()).daily.temperature_2m_max[2], null);
  } finally {
    call.mock.restore();
  }
});
test("loads plans through the Supabase REST request", async () => {
  const rows = [{ id: 1, date: dates()[0], activity: "Spikeball" }];
  const call = stub(rows);
  try {
    const response = await httpFetch(address + "/plans");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), rows);
    assert.match(
      String(call.mock.calls[0].arguments[0]),
      /example.supabase.co\/rest\/v1\/plans/
    );
    const query = new URL(call.mock.calls[0].arguments[0]);
    assert.equal(query.searchParams.get("order"), "id.desc");
    assert.equal(query.searchParams.get("limit"), "100");
  } finally {
    call.mock.restore();
  }
});
test("saves a plan and trims spaces", async () => {
  const rows = [{ id: 2, date: dates()[1], activity: "Spikeball" }];
  const call = stub(rows, 201);
  try {
    const response = await post({
      date: dates()[1],
      activity: "  Spikeball  "
    });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), rows[0]);
    const sent = JSON.parse(call.mock.calls[0].arguments[1].body);
    assert.equal(sent[0].activity, "Spikeball");
  } finally {
    call.mock.restore();
  }
});
test("rejects blank, long and non-text activities before contacting the database", async () => {
  const call = stub([]);
  try {
    for (const activity of ["", "   ", "x".repeat(81), 12, null, {}]) {
      assert.equal((await post({ date: dates()[0], activity })).status, 400);
    }
    assert.equal(call.mock.callCount(), 0);
  } finally {
    call.mock.restore();
  }
});
test("rejects dates outside the next seven days and invalid dates", async () => {
  for (const date of [
    "2026-02-30",
    "yesterday",
    "2000-01-01",
    "2099-01-01",
    null
  ]) {
    assert.equal((await post({ date, activity: "Walk" })).status, 400);
  }
});
test("database errors return a readable message for reads and writes", async () => {
  const call = stub({ message: "private database information" }, 500);
  try {
    for (const response of [
      await httpFetch(address + "/plans"),
      await post({ date: dates()[0], activity: "Walk" })
    ]) {
      assert.equal(response.status, 502);
      assert.doesNotMatch(await response.text(), /private database/);
    }
  } finally {
    call.mock.restore();
  }
});
test("rejects non-JSON, malformed JSON and cross-site writes", async () => {
  assert.equal(
    (
      await httpFetch(address + "/plans", {
        method: "POST",
        body: "activity=Walk"
      })
    ).status,
    415
  );
  assert.equal(
    (
      await httpFetch(address + "/plans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{"
      })
    ).status,
    400
  );
  assert.equal(
    (
      await post(
        { date: dates()[0], activity: "Walk" },
        { origin: "https://unrelated.example", "sec-fetch-site": "cross-site" }
      )
    ).status,
    403
  );
});
test("does not serve environment files or server source", async () => {
  assert.equal((await httpFetch(address + "/.env")).status, 404);
  assert.equal((await httpFetch(address + "/index.js")).status, 404);
});
