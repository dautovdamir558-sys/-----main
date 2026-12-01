"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createApp } = require("../server");

test("local API supports registration, sessions, and protected admin content", async () => {
  const dbPath = `.data/smoke-${process.pid}.sqlite`;
  const fullDbPath = path.resolve(__dirname, "..", dbPath);
  const app = createApp({
    dbPath,
    sessionSecret: "test-session-secret-that-is-long-enough",
    adminEmail: "admin-smoke@example.com",
    adminPassword: "Smoke-test-admin-password-2026"
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function request(url, options = {}) {
    const response = await fetch(`${baseUrl}${url}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const payload = await response.json();
    return { response, payload };
  }
  function cookieFrom(response) {
    return response.headers.get("set-cookie").split(";")[0];
  }

  try {
    const health = await request("/api/health");
    assert.equal(health.response.status, 200);
    assert.equal(health.payload.status, "ok");
    const chat = await request("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: "Маған IT қызық" })
    });
    assert.equal(chat.response.status, 200);
    assert.match(chat.payload.reply, /IT/u);
    const protectedProfile = await request("/api/profile");
    assert.equal(protectedProfile.response.status, 401);
    const adminSelfRegistration = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Fake Admin",
        email: "fake-admin@example.com",
        role: "admin",
        password: "Student-smoke-password-2026"
      })
    });
    assert.equal(adminSelfRegistration.response.status, 400);

    const registration = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Smoke Student",
        email: "student-smoke@example.com",
        role: "student",
        password: "Student-smoke-password-2026"
      })
    });
    assert.equal(registration.response.status, 201);
    assert.equal(registration.payload.user.role, "student");
    const studentCookie = cookieFrom(registration.response);

    const me = await request("/api/auth/me", { headers: { Cookie: studentCookie } });
    assert.equal(me.payload.user.email, "student-smoke@example.com");
    const forbidden = await request("/api/admin/stats", { headers: { Cookie: studentCookie } });
    assert.equal(forbidden.response.status, 403);

    const adminLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "admin-smoke@example.com", password: "Smoke-test-admin-password-2026" })
    });
    assert.equal(adminLogin.response.status, 200);
    const adminCookie = cookieFrom(adminLogin.response);
    const stats = await request("/api/admin/stats", { headers: { Cookie: adminCookie } });
    assert.equal(stats.response.status, 200);
    assert.equal(stats.payload.stats.users, 2);

    const created = await request("/api/admin/content/lesson", {
      method: "POST",
      headers: { Cookie: adminCookie },
      body: JSON.stringify({ title: "Smoke lesson", text: "A test content item" })
    });
    assert.equal(created.response.status, 201);
    const items = await request("/api/admin/content/lesson", { headers: { Cookie: adminCookie } });
    assert.equal(items.payload.items[0].title, "Smoke lesson");
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    app.locals.close();
    for (const suffix of ["", "-shm", "-wal"]) {
      try { fs.unlinkSync(fullDbPath + suffix); } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
});
