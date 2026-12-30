const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const bcrypt = require("bcrypt");
const prisma = require("../lib/prisma");
const redis = require("../src/config/redis");

test("repeated failed logins do not block a subsequent valid login", async t => {
  const hash = await bcrypt.hash("correct-password", 4);
  const originalFind = prisma.users.findFirst;
  t.after(() => { prisma.users.findFirst = originalFind; });
  prisma.users.findFirst = async ({ where }) => where.username === "operator"
    ? { id: "test-user", username: "operator", hash, roleuser: "user" }
    : null;
  // A stale lockout must have no effect, and login must not write counters.
  const reads = t.mock.method(redis, "get", async () => "5");
  const increments = t.mock.method(redis, "incr", async () => 6);
  const expires = t.mock.method(redis, "expire", async () => 1);
  const deletes = t.mock.method(redis, "del", async () => 1);
  let session;
  t.mock.method(redis, "set", async (key, value) => { session = { key, value }; });
  const app = express();
  app.use(express.json());
  app.use("/auth", require("../src/routes/login"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const login = body => fetch(`http://127.0.0.1:${server.address().port}/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  assert.equal((await login({})).status, 400);
  for (const username of ["missing-user", "operator"]) {
    for (let i = 0; i < 6; i++) {
      assert.equal((await login({ username, password: "wrong-password" })).status, 401);
    }
  }
  const response = await login({ username: "operator", password: "correct-password" });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("set-cookie"), /HttpOnly/);
  assert.match(session.key, /^session:/);
  assert.equal(JSON.parse(session.value).id, "test-user");
  for (const mock of [reads, increments, expires, deletes]) assert.equal(mock.mock.callCount(), 0);
});
