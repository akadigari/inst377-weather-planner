const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
// Empty settings ensure this test never connects to the user's project.
process.env.SUPABASE_URL = "";
process.env.SUPABASE_KEY = "";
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

test("missing database settings give an honest 503 on reads and writes", async () => {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/New_York"
  });
  const read = await fetch(address + "/plans");
  const write = await fetch(address + "/plans", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ date: today, activity: "Walk" })
  });
  assert.equal(read.status, 503);
  assert.equal(write.status, 503);
  assert.match((await write.json()).message, /not saved/);
});
test("requests larger than the JSON limit are rejected", async () => {
  const response = await fetch(address + "/plans", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ activity: "x".repeat(5000) })
  });
  assert.equal(response.status, 413);
});
test("same-origin requests are allowed but malformed and different origins are not", async () => {
  const body = JSON.stringify({
    date: new Date().toLocaleDateString("en-CA", {
      timeZone: "America/New_York"
    }),
    activity: "Walk"
  });
  for (const origin of ["null", "https://elsewhere.example"]) {
    const response = await fetch(address + "/plans", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body
    });
    assert.equal(response.status, 403);
  }
  const response = await fetch(address + "/plans", {
    method: "POST",
    headers: { origin: address, "content-type": "application/json" },
    body
  });
  assert.equal(response.status, 503);
});
test("excess requests are limited", async () => {
  let response;
  for (let i = 0; i < 61; i++) response = await fetch(address + "/plans");
  assert.equal(response.status, 429);
  assert.match((await response.json()).message, /wait a minute/);
});
