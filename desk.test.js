import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, change, view } from "./desk.js";
function setup() {
  const db = seed();
  const act = (action, options = {}) =>
    change(db, {
      version: db.version,
      issue: 101,
      request: db.requests.at(-1).id,
      action,
      ...options,
    });
  return { db, act };
}
test("only a pending approval starts a call", () => {
  const { db, act } = setup();
  assert.throws(() => act("approve", { request: "wrong" }));
  act("approve");
  assert.throws(() => act("approve", { version: 0 }));
  assert.throws(() => act("approve"));
  assert.equal(db.calls.length, 13);
  assert.equal(view(db).issues[0].last, "No answer");
});
test("history outage and recovery preserve results", () => {
  const { db, act } = setup();
  act("approve");
  act("finish", { result: "Resolved" });
  assert.ok(view(db, true).issues.every((t) => t.last === "Unknown"));
  db.calls.reverse();
  assert.equal(view(db).issues[0].last, "Resolved");
});
test("enquiry and reopen affect only selected issue", () => {
  const { db, act } = setup();
  act("contact", { issue: 106 });
  assert.equal(db.issues[5].status, "Resolved");
  act("reopen", { issue: 106 });
  assert.equal(db.issues[5].status, "Reopened");
  assert.equal(db.issues[0].status, "Open");
});
for (const action of ["reject", "cancel", "approve"])
  test(action + " with failed provider creates no call", () => {
    const { db, act } = setup();
    act(action, { mode: "fail" });
    assert.equal(db.calls.length, 12);
    act("request");
    act("approve", { mode: "timeout" });
    assert.throws(() => act("request"));
    act("finish", { result: "No answer" });
    act("request");
    act("approve");
    assert.equal(db.calls.length, 14);
  });
