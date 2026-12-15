const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function element() {
  return {
    children: [],
    text: "",
    set textContent(value) {
      this.text = value;
      this.children = [];
    },
    get textContent() { return this.text; },
    appendChild(child) { this.children.push(child); },
    replaceChildren() { this.children = []; }
  };
}

async function planner() {
  const elements = {};
  const requests = [];
  const context = vm.createContext({
    document: {
      getElementById(id) {
        if (!elements[id]) elements[id] = element();
        return elements[id];
      },
      createElement: element
    },
    fetch(url) {
      return new Promise((resolve, reject) => {
        if (url === "/plans") requests.push({ resolve, reject });
      });
    }
  });
  const source = fs.readFileSync(path.join(__dirname, "../public/planner.js"), "utf8");
  vm.runInContext(source, context);
  // Finish the page's initial list load before testing overlapping refreshes.
  requests.shift().resolve(response([]));
  await new Promise(setImmediate);
  return { context, elements, requests };
}

function response(plans) {
  return { ok: true, json: async () => plans };
}

const oldPlans = [{ date: "2026-12-14", activity: "Walk" }];
const newPlans = [
  { date: "2026-12-15", activity: "Spikeball" },
  ...oldPlans
];

test("an older refresh cannot duplicate the latest saved plan list", async () => {
  const { context, elements, requests } = await planner();
  const first = context.loadPlans();
  const second = context.loadPlans();
  requests[1].resolve(response(newPlans));
  await second;
  requests[0].resolve(response(oldPlans));
  await first;
  assert.equal(elements.planRows.children.length, 2);
  assert.equal(elements.planRows.children[0].children[1].textContent, "Spikeball");
  assert.equal(elements.plansStatus.textContent, "Saved plans are up to date.");
  assert.equal(elements.plansButton.disabled, false);
});

test("an older failed refresh leaves the latest loading status and button alone", async () => {
  const { context, elements, requests } = await planner();
  const first = context.loadPlans();
  const second = context.loadPlans();
  requests[0].reject(new Error("Old request failed"));
  await first;
  assert.equal(elements.plansStatus.textContent, "Loading saved plans...");
  assert.equal(elements.plansButton.disabled, true);
  requests[1].resolve(response(newPlans));
  await second;
  assert.equal(elements.planRows.children.length, 2);
  assert.equal(elements.plansButton.disabled, false);
});

test("an older successful refresh cannot overwrite the latest error", async () => {
  const { context, elements, requests } = await planner();
  const first = context.loadPlans();
  const second = context.loadPlans();
  requests[1].reject(new Error("Latest request failed"));
  await second;
  requests[0].resolve(response(oldPlans));
  await first;
  assert.equal(elements.planRows.children.length, 0);
  assert.equal(elements.plansStatus.textContent, "Latest request failed");
  assert.equal(elements.plansButton.disabled, false);
});
