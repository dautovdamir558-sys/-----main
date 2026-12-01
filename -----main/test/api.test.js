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
    const profileUpdate = await request("/api/profile", {
      method: "PUT",
      headers: { Cookie: studentCookie },
      body: JSON.stringify({ name: "Smoke Student", phone: "+7 700 000 00 00", avatarUrl: "https://example.com/avatar.png", grade: "11", interests: "IT" })
    });
    assert.equal(profileUpdate.response.status, 200);
    assert.equal(profileUpdate.payload.user.phone, "+7 700 000 00 00");
    const passwordChange = await request("/api/auth/password", {
      method: "POST",
      headers: { Cookie: studentCookie },
      body: JSON.stringify({ currentPassword: "Student-smoke-password-2026", newPassword: "Updated-smoke-password-2026" })
    });
    assert.equal(passwordChange.response.status, 200);
    const resetRequest = await request("/api/auth/password-reset", {
      method: "POST",
      body: JSON.stringify({ email: "student-smoke@example.com" })
    });
    assert.equal(resetRequest.response.status, 200);
    assert.ok(resetRequest.payload.testResetToken);
    const resetConfirm = await request("/api/auth/password-reset/confirm", {
      method: "POST",
      body: JSON.stringify({
        token: resetRequest.payload.testResetToken,
        newPassword: "Reset-smoke-password-2026"
      })
    });
    assert.equal(resetConfirm.response.status, 200);
    const books = await request("/api/books");
    assert.equal(books.response.status, 200);
    assert.ok(Array.isArray(books.payload.books));
    if (books.payload.books.length) {
      const firstBook = books.payload.books[0];
      const cart = await request("/api/cart", {
        method: "PUT",
        headers: { Cookie: studentCookie },
        body: JSON.stringify({ items: [{ bookId: firstBook.id, quantity: 1 }] })
      });
      assert.equal(cart.response.status, 200);
      const order = await request("/api/orders", {
        method: "POST",
        headers: { Cookie: studentCookie },
        body: JSON.stringify({
          customerName: "Smoke Student",
          phone: "+7 700 000 00 00",
          email: "student-smoke@example.com",
          address: "Алматы қ., Тест мекенжайы",
          items: [{ bookId: firstBook.id, quantity: 1 }],
          idempotencyKey: "shop-smoke-order-123456"
        })
      });
      assert.equal(order.response.status, 201);
      assert.equal(order.payload.order.status, "pending");
    }
    const plans = await request("/api/plans");
    assert.equal(plans.response.status, 200);
    assert.ok(plans.payload.plans.some((plan) => plan.key === "monthly"));
    const checkout = await request("/api/subscriptions/checkout", {
      method: "POST",
      headers: { Cookie: studentCookie },
      body: JSON.stringify({ plan: "monthly", idempotencyKey: "checkout-smoke-123456" })
    });
    assert.equal(checkout.response.status, 201);
    assert.equal(checkout.payload.testMode, true);
    assert.equal(checkout.payload.checkoutUrl, null);
    const duplicateCheckout = await request("/api/subscriptions/checkout", {
      method: "POST",
      headers: { Cookie: studentCookie },
      body: JSON.stringify({ plan: "monthly", idempotencyKey: "checkout-smoke-123456" })
    });
    assert.equal(duplicateCheckout.payload.testMode, true);
    const noPremium = await request("/api/subscriptions", { headers: { Cookie: studentCookie } });
    assert.equal(noPremium.payload.premium, false);
    const paymentHistory = await request("/api/payments", { headers: { Cookie: studentCookie } });
    assert.equal(paymentHistory.response.status, 200);
    assert.equal(paymentHistory.payload.payments[0].status, "pending");
    const testResult = await request("/api/tests", {
      method: "POST",
      headers: { Cookie: studentCookie },
      body: JSON.stringify({
        result: {
          type: "it",
          label: "IT бейімділік тесті",
          answers: ["technology", "analysis"],
          recommendations: [{ key: "technology", title: "Технология", score: 8 }]
        }
      })
    });
    assert.equal(testResult.response.status, 201);
    const resultChat = await request("/api/chat", {
      method: "POST",
      headers: { Cookie: studentCookie },
      body: JSON.stringify({ message: "Менің тест нәтижесі және мамандық ұсыныстары қандай?" })
    });
    assert.equal(resultChat.response.status, 200);
    assert.match(resultChat.payload.reply, /Технология/u);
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
    const usersAdmin = await request("/api/admin/users", { headers: { Cookie: adminCookie } });
    assert.equal(usersAdmin.response.status, 200);
    assert.equal(usersAdmin.payload.users.length, 2);
    const updatedPlan = await request("/api/admin/plans/monthly", {
      method: "PUT",
      headers: { Cookie: adminCookie },
      body: JSON.stringify({ name: "Premium Monthly", price: 4490, periodDays: 30, active: true })
    });
    assert.equal(updatedPlan.response.status, 200);

    const created = await request("/api/admin/content/lesson", {
      method: "POST",
      headers: { Cookie: adminCookie },
      body: JSON.stringify({ title: "Smoke lesson", text: "A test content item" })
    });
    assert.equal(created.response.status, 201);
    const items = await request("/api/admin/content/lesson", { headers: { Cookie: adminCookie } });
    assert.equal(items.payload.items[0].title, "Smoke lesson");
    const adminBooks = await request("/api/admin/books", { headers: { Cookie: adminCookie } });
    assert.equal(adminBooks.response.status, 200);
    assert.ok(Array.isArray(adminBooks.payload.books));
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
