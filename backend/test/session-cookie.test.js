const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const bcrypt = require("bcrypt");

process.env.SESSION_COOKIE_NAME = "gas_3011_session";
process.env.COOKIE_SECURE = "false";
const prisma = require("../lib/prisma");
const redis = require("../src/config/redis");
const auth = require("../middlewares/auth");

test("dedicated app login, authentication and logout use an isolated cookie", async t => {
  const sessions = new Map();
  t.mock.method(redis, "get", async key => sessions.get(key));
  t.mock.method(redis, "set", async (key, value) => sessions.set(key, value));
  t.mock.method(redis, "del", async key => sessions.delete(key));
  const originalFind = prisma.users.findFirst;
  t.after(() => { prisma.users.findFirst = originalFind; });
  prisma.users.findFirst = async () => ({
    id: "test-user", username: "test-user", roleuser: "superuser", depart: "IT",
    hash: await bcrypt.hash("fixture-password", 4),
  });
  const app = express();
  app.use(express.json());
  app.use("/auth", require("../src/routes/login"));
  app.use("/users", auth, (req, res) => res.json({ id: req.user.id }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  const login = await fetch(url + "/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-user", password: "fixture-password" }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie");
  assert.match(cookie, /^gas_3011_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.doesNotMatch(cookie, /; Secure/);
  const pair = cookie.split(";")[0];
  const withOtherApp = `session_id=other-app-session; ${pair}`;
  assert.equal((await fetch(url + "/users", { headers: { cookie: withOtherApp } })).status, 200);
  const sessionId = pair.split("=")[1];
  assert.equal((await fetch(url + "/users", { headers: { cookie: `session_id=${sessionId}` } })).status, 401);
  const publicRoute = auth.authExceptPublicGet("/dashboard");
  let publicAccess = false;
  await publicRoute({ method: "GET", path: "/dashboard", headers: { cookie: "session_id=other-app-session" } }, {}, () => { publicAccess = true; });
  assert.equal(publicAccess, true, "another app's cookie does not block public monitoring");
  const logout = await fetch(url + "/auth/logout", { method: "POST", headers: { cookie: withOtherApp } });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie"), /^gas_3011_session=;/);
  assert.equal(sessions.has(`session:${sessionId}`), false);
  assert.equal((await fetch(url + "/users", { headers: { cookie: pair } })).status, 401);
});
