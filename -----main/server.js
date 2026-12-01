"use strict";

require("dotenv").config();

const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { body, param, validationResult } = require("express-validator");

const ROOT = __dirname;
const ROLES = new Set(["student", "parent", "teacher"]);
const COLLECTIONS = new Set(["career", "lesson", "news", "test", "partner"]);
const SAFE_USER_FIELDS = "id, name, email, role, phone, avatar_url AS avatarUrl, status, created_at";

function makeDatabase(dbPath) {
  const resolvedPath = path.resolve(ROOT, dbPath || ".data/mamanbol.sqlite");
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const db = new Database(resolvedPath);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  db.exec(fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8"));
  const userColumns = db.prepare("PRAGMA table_info(users)").all().map((column) => column.name);
  if (!userColumns.includes("phone")) db.exec("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
  if (!userColumns.includes("avatar_url")) db.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
  if (!userColumns.includes("status")) db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  const bookColumns = db.prepare("PRAGMA table_info(books)").all().map((column) => column.name);
  if (!bookColumns.includes("cover_text")) db.exec("ALTER TABLE books ADD COLUMN cover_text TEXT NOT NULL DEFAULT ''");
  if (!bookColumns.includes("format")) db.exec("ALTER TABLE books ADD COLUMN format TEXT NOT NULL DEFAULT 'paper'");
  if (!bookColumns.includes("digital_file_path")) db.exec("ALTER TABLE books ADD COLUMN digital_file_path TEXT NOT NULL DEFAULT ''");
  const subscriptionColumns = db.prepare("PRAGMA table_info(subscriptions)").all().map((column) => column.name);
  if (!subscriptionColumns.includes("provider_subscription_id")) {
    db.exec("ALTER TABLE subscriptions ADD COLUMN provider_subscription_id TEXT NOT NULL DEFAULT ''");
  }
  if (!subscriptionColumns.includes("cancel_at_period_end")) {
    db.exec("ALTER TABLE subscriptions ADD COLUMN cancel_at_period_end INTEGER NOT NULL DEFAULT 0");
  }
  return db;
}

function ensureAdmin(db, email, password) {
  if (!email || !password) return;
  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }
  const hash = bcrypt.hashSync(password, 12);
  db.prepare(`
    INSERT INTO users (name, email, password_hash, role)
    VALUES ('Administrator', ?, ?, 'admin')
    ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = 'admin'
  `).run(normalizedEmail, hash);
}

function validationMiddleware(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: errors.array({ onlyFirstError: true })[0].msg,
      errors: errors.array({ onlyFirstError: true }).map(({ path: field, msg }) => ({ field, message: msg }))
    });
  }
  next();
}

function createApp(options = {}) {
  const isProduction = (options.nodeEnv || process.env.NODE_ENV) === "production";
  const configuredSessionSecret = options.sessionSecret || process.env.SESSION_SECRET;
  if (isProduction && (!configuredSessionSecret || configuredSessionSecret.length < 32)) {
    throw new Error("Set SESSION_SECRET to a random value of at least 32 characters in production.");
  }
  const db = options.db || makeDatabase(options.dbPath || process.env.DATABASE_PATH);
  ensureAdmin(
    db,
    options.adminEmail === undefined ? process.env.ADMIN_EMAIL : options.adminEmail,
    options.adminPassword === undefined ? process.env.ADMIN_PASSWORD : options.adminPassword
  );
  const app = express();

  app.disable("x-powered-by");
  if (isProduction) app.set("trust proxy", 1);
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));
  app.use(express.json({ limit: "32kb" }));
  app.use(express.urlencoded({ extended: false, limit: "16kb" }));
  app.use(session({
    name: "mamanbol.sid",
    secret: configuredSessionSecret || crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction || process.env.SESSION_COOKIE_SECURE === "true",
      maxAge: 1000 * 60 * 60 * 24 * 7
    }
  }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { message: "Тым көп әрекет. Біраздан кейін қайталап көріңіз." }
  });
  app.use("/api", apiLimiter);
  app.locals.db = db;
  app.locals.close = () => db.close();

  function requireAuth(req, res, next) {
    if (!req.session.user) return res.status(401).json({ message: "Бұл әрекет үшін аккаунтқа кіру қажет." });
    next();
  }
  function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== "admin") {
      return res.status(403).json({ message: "Әкімші рұқсаты қажет." });
    }
    next();
  }
  function publicUser(id) {
    return db.prepare(`SELECT ${SAFE_USER_FIELDS} FROM users WHERE id = ?`).get(id);
  }

  app.get("/api/health", (req, res) => res.json({ status: "ok", service: "mamanbol", timestamp: new Date().toISOString() }));

  const auth = express.Router();
  auth.post("/register", authLimiter,
    body("name").trim().isLength({ min: 2, max: 60 }).withMessage("Атыңыз 2–60 таңба болуы керек."),
    body("email").trim().isEmail().normalizeEmail().withMessage("Email мекенжайын дұрыс енгізіңіз."),
    body("password").isLength({ min: 12, max: 128 }).withMessage("Құпиясөз кемінде 12 таңба болуы керек."),
    body("role").isIn([...ROLES]).withMessage("Таңдалған рөлге тіркелуге болмайды."),
    validationMiddleware,
    (req, res, next) => {
      try {
        const { name, email, password, role } = req.body;
        const result = db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)")
          .run(name, email, bcrypt.hashSync(password, 12), role);
        db.prepare("INSERT INTO profiles (user_id) VALUES (?)").run(result.lastInsertRowid);
        req.session.regenerate((error) => {
          if (error) return next(error);
          req.session.user = { id: Number(result.lastInsertRowid), role };
          res.status(201).json({ message: "Тіркелу сәтті аяқталды.", user: publicUser(req.session.user.id) });
        });
      } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
          return res.status(409).json({ message: "Бұл email мекенжайы тіркелген." });
        }
        next(error);
      }
    }
  );

  auth.post("/login", authLimiter,
    body("email").trim().isEmail().normalizeEmail().withMessage("Email мекенжайын дұрыс енгізіңіз."),
    body("password").isString().isLength({ min: 1, max: 128 }).withMessage("Құпиясөзді енгізіңіз."),
    validationMiddleware,
    (req, res, next) => {
      const user = db.prepare("SELECT id, password_hash, role, status FROM users WHERE email = ?").get(req.body.email);
      if (!user || !bcrypt.compareSync(req.body.password, user.password_hash)) {
        return res.status(401).json({ message: "Email немесе құпиясөз қате." });
      }
      if (user.status !== "active") {
        return res.status(403).json({ message: "Аккаунт уақытша тоқтатылған." });
      }
      req.session.regenerate((error) => {
        if (error) return next(error);
        req.session.user = { id: user.id, role: user.role };
        res.json({ message: "Сәтті кірдіңіз!", user: publicUser(user.id) });
      });
    }
  );
  auth.post("/logout", (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("mamanbol.sid", { httpOnly: true, sameSite: "lax" });
      res.json({ message: "Аккаунттан шықтыңыз." });
    });
  });
  auth.post("/password", requireAuth,
    body("currentPassword").isString().isLength({ min: 8, max: 128 }).withMessage("Ағымдағы құпиясөзді енгізіңіз."),
    body("newPassword").isLength({ min: 12, max: 128 }).withMessage("Жаңа құпиясөз кемінде 12 таңба болуы керек."),
    validationMiddleware,
    (req, res) => {
      const user = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(req.session.user.id);
      if (!user || !bcrypt.compareSync(req.body.currentPassword, user.password_hash)) {
        return res.status(401).json({ message: "Ағымдағы құпиясөз қате." });
      }
      if (req.body.currentPassword === req.body.newPassword) {
        return res.status(400).json({ message: "Жаңа құпиясөз ағымдағыдан өзгеше болуы керек." });
      }
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(bcrypt.hashSync(req.body.newPassword, 12), req.session.user.id);
      res.json({ message: "Құпиясөз жаңартылды." });
    }
  );
  auth.get("/me", (req, res) => {
    if (!req.session.user) return res.json({ user: null });
    const user = publicUser(req.session.user.id);
    if (!user) {
      return req.session.destroy(() => res.json({ user: null }));
    }
    res.json({ user });
  });
  auth.post("/password-reset", authLimiter,
    body("email").trim().isEmail().normalizeEmail().withMessage("Email мекенжайын дұрыс енгізіңіз."),
    validationMiddleware,
    (req, res) => {
      const user = db.prepare("SELECT id FROM users WHERE email = ?").get(req.body.email);
      if (user) {
        db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL").run(user.id);
        const token = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        db.prepare("INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)")
          .run(user.id, tokenHash, new Date(Date.now() + 30 * 60 * 1000).toISOString());
        if (process.env.NODE_ENV !== "production") {
          return res.json({ message: "Тест режимінде қалпына келтіру токені жасалды.", testResetToken: token });
        }
      }
      res.json({ message: "Егер бұл email тіркелген болса, қалпына келтіру нұсқаулығы жіберіледі." });
    }
  );
  auth.post("/password-reset/confirm", authLimiter,
    body("token").isString().isLength({ min: 32, max: 128 }).withMessage("Қалпына келтіру токені жарамсыз."),
    body("newPassword").isLength({ min: 12, max: 128 }).withMessage("Жаңа құпиясөз кемінде 12 таңба болуы керек."),
    validationMiddleware,
    (req, res) => {
      const tokenHash = crypto.createHash("sha256").update(req.body.token).digest("hex");
      const record = db.prepare(`
        SELECT id, user_id AS userId, expires_at AS expiresAt
        FROM password_reset_tokens
        WHERE token_hash = ? AND used_at IS NULL
      `).get(tokenHash);
      if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
        return res.status(400).json({ message: "Токен жарамсыз немесе мерзімі өткен." });
      }
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
        .run(bcrypt.hashSync(req.body.newPassword, 12), record.userId);
      db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?").run(record.id);
      res.json({ message: "Құпиясөз сәтті жаңартылды." });
    }
  );
  auth.post("/verification/resend", authLimiter,
    body("email").trim().isEmail().normalizeEmail().withMessage("Email мекенжайын дұрыс енгізіңіз."),
    validationMiddleware,
    (req, res) => res.json({ message: "Егер растау қажет болса, нұсқаулық жіберіледі." })
  );
  auth.post("/verification/confirm", authLimiter,
    body("token").optional().isString().isLength({ min: 1, max: 256 }),
    validationMiddleware,
    (req, res) => res.status(400).json({ message: "Бұл жергілікті жобада email растау токендері жасалмайды." })
  );
  app.use("/api/auth", auth);

  app.get("/api/profile", requireAuth, (req, res) => {
    const profile = db.prepare("SELECT grade, interests, updated_at FROM profiles WHERE user_id = ?").get(req.session.user.id);
    res.json({ user: publicUser(req.session.user.id), profile: profile || { grade: "", interests: "" } });
  });
  app.put("/api/profile", requireAuth,
    body("name").optional().trim().isLength({ min: 2, max: 60 }).withMessage("Атыңыз 2–60 таңба болуы керек."),
    body("phone").optional({ values: "null" }).trim().isLength({ max: 24 }).matches(/^$|^[+0-9 ()-]+$/).withMessage("Телефон нөмірі жарамсыз."),
    body("avatarUrl").optional({ values: "null" }).trim().isLength({ max: 500 }).isURL({ protocols: ["http", "https"], require_protocol: true }).withMessage("Аватар сілтемесі http(s) болуы керек."),
    body("grade").optional({ values: "null" }).isString().isLength({ max: 10 }),
    body("interests").optional({ values: "null" }).isString().isLength({ max: 180 }),
    validationMiddleware,
    (req, res) => {
      const { id } = req.session.user;
      const tx = db.transaction(() => {
        if (req.body.name) db.prepare("UPDATE users SET name = ? WHERE id = ?").run(req.body.name.trim(), id);
        if (Object.prototype.hasOwnProperty.call(req.body, "phone")) {
          db.prepare("UPDATE users SET phone = ? WHERE id = ?").run(req.body.phone || "", id);
        }
        if (Object.prototype.hasOwnProperty.call(req.body, "avatarUrl")) {
          db.prepare("UPDATE users SET avatar_url = ? WHERE id = ?").run(req.body.avatarUrl || "", id);
        }
        db.prepare(`
          INSERT INTO profiles (user_id, grade, interests, updated_at) VALUES (?, ?, ?, datetime('now'))
          ON CONFLICT(user_id) DO UPDATE SET grade = excluded.grade, interests = excluded.interests, updated_at = datetime('now')
        `).run(id, req.body.grade || "", req.body.interests || "");
      });
      tx();
      res.json({ user: publicUser(id), profile: db.prepare("SELECT grade, interests, updated_at FROM profiles WHERE user_id = ?").get(id) });
    }
  );

  app.delete("/api/profile", requireAuth, (req, res, next) => {
    if (req.session.user.role === "admin") {
      return res.status(400).json({ message: "Админ аккаунтын осы әрекетпен өшіруге болмайды." });
    }
    db.prepare("DELETE FROM users WHERE id = ?").run(req.session.user.id);
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("mamanbol.sid", { httpOnly: true, sameSite: "lax" });
      res.json({ message: "Аккаунт пен оған қатысты деректер өшірілді." });
    });
  });

  app.get("/api/tests", requireAuth, (req, res) => {
    const results = db.prepare("SELECT id, result_json, created_at FROM test_results WHERE user_id = ? ORDER BY id DESC").all(req.session.user.id)
      .map((row) => ({ id: row.id, result: JSON.parse(row.result_json), createdAt: row.created_at }));
    res.json({ results });
  });
  app.post("/api/tests", requireAuth,
    body("result").isObject().withMessage("Тест нәтижесі объект болуы керек."),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("INSERT INTO test_results (user_id, result_json) VALUES (?, ?)")
        .run(req.session.user.id, JSON.stringify(req.body.result));
      res.status(201).json({ id: Number(result.lastInsertRowid), result: req.body.result });
    }
  );

  app.get("/api/favorites", requireAuth, (req, res) => {
    const items = db.prepare("SELECT item_id AS itemId, created_at AS createdAt FROM favorites WHERE user_id = ? ORDER BY created_at DESC").all(req.session.user.id);
    res.json({ favorites: items });
  });
  app.post("/api/favorites", requireAuth,
    body("itemId").isString().trim().isLength({ min: 1, max: 120 }).withMessage("Мамандық идентификаторы жарамсыз."),
    validationMiddleware,
    (req, res) => {
      db.prepare("INSERT OR IGNORE INTO favorites (user_id, item_id) VALUES (?, ?)").run(req.session.user.id, req.body.itemId.trim());
      res.status(201).json({ message: "Таңдаулыға сақталды." });
    }
  );
  app.delete("/api/favorites/:itemId", requireAuth,
    param("itemId").isString().isLength({ min: 1, max: 120 }),
    validationMiddleware,
    (req, res) => {
      db.prepare("DELETE FROM favorites WHERE user_id = ? AND item_id = ?").run(req.session.user.id, req.params.itemId);
      res.json({ message: "Таңдаулыдан өшірілді." });
    }
  );

  app.get("/api/lessons", requireAuth, (req, res) => {
    const lessons = db.prepare("SELECT lesson_id AS lessonId, completed, updated_at AS updatedAt FROM lesson_progress WHERE user_id = ?")
      .all(req.session.user.id);
    res.json({ lessons });
  });
  app.put("/api/lessons/:lessonId", requireAuth,
    param("lessonId").isString().isLength({ min: 1, max: 120 }),
    body("completed").isBoolean().withMessage("completed true не false болуы керек."),
    validationMiddleware,
    (req, res) => {
      db.prepare(`
        INSERT INTO lesson_progress (user_id, lesson_id, completed, updated_at) VALUES (?, ?, ?, datetime('now'))
        ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed = excluded.completed, updated_at = datetime('now')
      `).run(req.session.user.id, req.params.lessonId, req.body.completed ? 1 : 0);
      res.json({ lessonId: req.params.lessonId, completed: req.body.completed });
    }
  );

  app.get("/api/plan", requireAuth, (req, res) => {
    const row = db.prepare("SELECT plan_json, updated_at FROM plans WHERE user_id = ?").get(req.session.user.id);
    res.json({ plan: row ? JSON.parse(row.plan_json) : null, updatedAt: row ? row.updated_at : null });
  });
  app.put("/api/plan", requireAuth,
    body("plan").isObject().withMessage("Жоспар объект болуы керек."),
    validationMiddleware,
    (req, res) => {
      const planJson = JSON.stringify(req.body.plan);
      if (planJson.length > 20000) return res.status(413).json({ message: "Жоспар тым үлкен." });
      db.prepare(`
        INSERT INTO plans (user_id, plan_json, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(user_id) DO UPDATE SET plan_json = excluded.plan_json, updated_at = datetime('now')
      `).run(req.session.user.id, planJson);
      res.json({ plan: req.body.plan });
    }
  );

  app.post("/api/contact", authLimiter,
    body("name").trim().isLength({ min: 2, max: 80 }).withMessage("Атыңызды 2–80 таңба аралығында енгізіңіз."),
    body("email").trim().isEmail().normalizeEmail().withMessage("Email мекенжайын дұрыс енгізіңіз."),
    body("subject").optional({ values: "null" }).trim().isLength({ max: 120 }),
    body("message").trim().isLength({ min: 10, max: 3000 }).withMessage("Хабарлама 10–3000 таңба болуы керек."),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("INSERT INTO contact_messages (user_id, name, email, subject, message) VALUES (?, ?, ?, ?, ?)")
        .run(req.session.user ? req.session.user.id : null, req.body.name, req.body.email, req.body.subject || "", req.body.message);
      res.status(201).json({ message: "Хабарламаңыз қабылданды.", id: Number(result.lastInsertRowid) });
    }
  );

  app.post("/api/chat", authLimiter,
    body("message").trim().isLength({ min: 1, max: 1000 }).withMessage("Сұрағыңызды 1–1000 таңба аралығында жазыңыз."),
    validationMiddleware,
    (req, res) => {
      let context = null;
      if (req.session.user) {
        const latest = db.prepare("SELECT result_json FROM test_results WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(req.session.user.id);
        if (latest) {
          try { context = JSON.parse(latest.result_json); } catch {}
        }
      }
      res.json({ reply: localAssistantReply(req.body.message, context) })
    }
  );

  app.post("/api/subscriptions", requireAuth,
    body("plan").isIn(["monthly", "yearly"]).withMessage("Жазылым жоспары жарамсыз."),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("INSERT INTO subscriptions (user_id, plan, status) VALUES (?, ?, 'pending')").run(req.session.user.id, req.body.plan);
      res.status(201).json({ message: "Жазылымға өтініш сақталды.", subscriptionId: Number(result.lastInsertRowid), premium: false });
    }
  );

  app.get("/api/subscriptions", requireAuth, (req, res) => {
    db.prepare(`
      UPDATE subscriptions SET status = 'expired'
      WHERE user_id = ? AND status = 'active'
        AND ends_at IS NOT NULL AND ends_at < datetime('now')
    `).run(req.session.user.id);
    const subscription = db.prepare(`
      SELECT id, plan, status, starts_at AS startsAt, ends_at AS endsAt,
             cancel_at_period_end AS cancelAtPeriodEnd
      FROM subscriptions
      WHERE user_id = ? AND status = 'active'
        AND (ends_at IS NULL OR ends_at >= datetime('now'))
      ORDER BY id DESC LIMIT 1
    `).get(req.session.user.id);
    res.json({ premium: Boolean(subscription), subscription: subscription || null });
  });

  app.get("/api/plans", (req, res) => {
    const plans = db.prepare(`
      SELECT plan_key AS key, name, price_kzt AS price, period_days AS periodDays
      FROM plan_settings WHERE active = 1
      ORDER BY CASE plan_key WHEN 'free' THEN 1 WHEN 'monthly' THEN 2 ELSE 3 END
    `).all();
    res.json({ plans });
  });

  app.get("/api/institutions", (req, res) => {
    const institutions = db.prepare("SELECT id, name, city, type, website, description FROM universities ORDER BY name").all();
    const programs = db.prepare("SELECT institution_id AS institutionId, title, unt_subjects AS untSubjects FROM educational_programs ORDER BY title").all();
    res.json({ institutions, programs });
  });

  app.get("/api/books", (req, res) => {
    const category = String(req.query.category || "").trim();
    const search = String(req.query.search || "").trim().toLocaleLowerCase("kk-KZ");
    const books = category
      ? db.prepare("SELECT id, title, author, category, description, price_kzt AS price, stock, cover_text AS coverText, format FROM books WHERE active = 1 AND category = ?").all(category)
      : db.prepare("SELECT id, title, author, category, description, price_kzt AS price, stock, cover_text AS coverText, format FROM books WHERE active = 1").all();
    const filtered = search
      ? books.filter((book) => `${book.title} ${book.author} ${book.description} ${book.category}`.toLocaleLowerCase("kk-KZ").includes(search))
      : books;
    res.json({ books: filtered });
  });

  app.get("/api/books/:id", param("id").isInt({ min: 1 }), validationMiddleware, (req, res) => {
    const book = db.prepare("SELECT id, title, author, category, description, price_kzt AS price, stock, cover_text AS coverText, format FROM books WHERE id = ? AND active = 1").get(Number(req.params.id));
    if (!book) return res.status(404).json({ message: "Кітап табылмады." });
    res.json({ book });
  });

  app.get("/api/cart", requireAuth, (req, res) => {
    const items = db.prepare(`
      SELECT b.id, b.title, b.price_kzt AS price, c.quantity,
             b.price_kzt * c.quantity AS lineTotal
      FROM cart_items c JOIN books b ON b.id = c.book_id
      WHERE c.user_id = ?
    `).all(req.session.user.id);
    res.json({ items, total: items.reduce((sum, item) => sum + item.lineTotal, 0) });
  });

  app.put("/api/cart", requireAuth,
    body("items").isArray({ min: 0, max: 100 }),
    validationMiddleware,
    (req, res) => {
      const tx = db.transaction(() => {
        db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(req.session.user.id);
        const insert = db.prepare("INSERT INTO cart_items (user_id, book_id, quantity) VALUES (?, ?, ?)");
        for (const item of req.body.items) {
          if (!Number.isInteger(item.bookId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
            throw new Error("invalid-cart-item");
          }
          const book = db.prepare("SELECT id, stock FROM books WHERE id = ? AND active = 1").get(item.bookId);
          if (!book || item.quantity > book.stock) throw new Error("book-unavailable");
          insert.run(req.session.user.id, item.bookId, item.quantity);
        }
      });
      try {
        tx();
        res.json({ message: "Себет жаңартылды." });
      } catch (error) {
        res.status(400).json({ message: error.message === "book-unavailable" ? "Кітап қолжетімді емес." : "Себет дерегі жарамсыз." });
      }
    }
  );

  app.post("/api/orders", requireAuth,
    body("customerName").trim().isLength({ min: 2, max: 80 }),
    body("phone").trim().isLength({ min: 10, max: 24 }),
    body("email").trim().isEmail().normalizeEmail(),
    body("address").trim().isLength({ min: 5, max: 300 }),
    body("items").isArray({ min: 1, max: 100 }),
    body("idempotencyKey").optional().isString().isLength({ min: 8, max: 128 }),
    validationMiddleware,
    (req, res) => {
      const idempotencyKey = req.body.idempotencyKey || `${req.session.user.id}-order-${crypto.randomUUID()}`;
      const existing = db.prepare("SELECT id, status, total_kzt AS total FROM orders WHERE idempotency_key = ?").get(idempotencyKey);
      if (existing) return res.json({ order: existing, duplicate: true, message: "Тапсырыс бұрыннан жасалған." });

      const tx = db.transaction(() => {
        let total = 0;
        const checkedItems = [];
        for (const item of req.body.items) {
          if (!Number.isInteger(item.bookId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
            throw Object.assign(new Error("Тапсырыс элементі жарамсыз."), { statusCode: 400 });
          }
          const book = db.prepare("SELECT id, title, price_kzt, stock, format FROM books WHERE id = ? AND active = 1").get(item.bookId);
          if (!book) throw Object.assign(new Error("Кітап табылмады."), { statusCode: 404 });
          if (book.format === "paper" && item.quantity > book.stock) throw Object.assign(new Error("Кітап қалдығы жеткіліксіз."), { statusCode: 409 });
          total += book.price_kzt * item.quantity;
          checkedItems.push({ ...book, quantity: item.quantity });
        }
        const order = db.prepare(`
          INSERT INTO orders (user_id, customer_name, phone, email, address, status, total_kzt, idempotency_key)
          VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)
        `).run(req.session.user.id, req.body.customerName, req.body.phone, req.body.email, req.body.address, total, idempotencyKey);
        const orderId = Number(order.lastInsertRowid);
        const insertItem = db.prepare("INSERT INTO order_items (order_id, book_id, title, price_kzt, quantity) VALUES (?, ?, ?, ?, ?)");
        const decrease = db.prepare("UPDATE books SET stock = stock - ? WHERE id = ?");
        checkedItems.forEach((item) => {
          insertItem.run(orderId, item.id, item.title, item.price_kzt, item.quantity);
          if (item.format === "paper") decrease.run(item.quantity, item.id);
        });
        db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(req.session.user.id);
        return { id: orderId, status: "pending", total };
      });
      try {
        const order = tx();
        res.status(201).json({
          message: "Тапсырыс сақталды. Төлем расталғанша оны paid деп есептемейміз.",
          order
        });
      } catch (error) {
        res.status(error.statusCode || 500).json({ message: error.message });
      }
    }
  );

  app.get("/api/orders", requireAuth, (req, res) => {
    const orders = db.prepare(`
      SELECT o.id, o.status, o.total_kzt AS total, o.created_at AS createdAt,
             o.customer_name AS customerName, o.phone, o.email, o.address
      FROM orders o WHERE o.user_id = ? ORDER BY o.id DESC
    `).all(req.session.user.id);
    const detailed = orders.map((order) => ({
      ...order,
      items: db.prepare("SELECT book_id AS bookId, title, price_kzt AS price, quantity FROM order_items WHERE order_id = ?").all(order.id)
    }));
    res.json({ orders: detailed });
  });

  app.post("/api/orders/:id/pay", requireAuth,
    param("id").isInt({ min: 1 }),
    validationMiddleware,
    (req, res) => {
      const order = db.prepare("SELECT id, status, total_kzt AS total FROM orders WHERE id = ? AND user_id = ?").get(Number(req.params.id), req.session.user.id);
      if (!order) return res.status(404).json({ message: "Тапсырыс табылмады." });
      res.status(202).json({
        message: "Нақты төлем провайдері әлі конфигурацияланбаған. Тапсырыс күту күйінде қалады.",
        orderId: order.id,
        amount: order.total,
        provider: process.env.PAYMENT_PROVIDER || "test",
        testMode: true
      });
    }
  );

  app.get("/api/digital-books/:bookId/download", requireAuth,
    param("bookId").isInt({ min: 1 }),
    validationMiddleware,
    (req, res) => {
      const book = db.prepare("SELECT id, title, format, digital_file_path AS filePath FROM books WHERE id = ? AND active = 1").get(Number(req.params.bookId));
      if (!book) return res.status(404).json({ message: "Кітап табылмады." });
      if (book.format !== "ebook") return res.status(400).json({ message: "Бұл басылым электронды емес." });
      const purchase = db.prepare(`
        SELECT dp.id
        FROM digital_purchases dp
        JOIN orders o ON o.id = dp.order_id
        WHERE dp.user_id = ? AND dp.book_id = ? AND o.status = 'paid'
      `).get(req.session.user.id, book.id);
      if (!purchase) return res.status(403).json({ message: "Электронды кітапқа қолжетімділік тек расталған төлемнен кейін беріледі." });
      if (!book.filePath) return res.status(503).json({ message: "Электронды файл әлі жүктелмеген." });
      const resolved = path.resolve(ROOT, book.filePath);
      if (!resolved.startsWith(ROOT + path.sep) || !fs.existsSync(resolved)) {
        return res.status(503).json({ message: "Файл қолжетімді емес." });
      }
      res.download(resolved);
    }
  );

  app.post("/api/subscriptions/checkout", requireAuth,
    body("plan").isIn(["monthly", "yearly"]).withMessage("Жазылым жоспары жарамсыз."),
    body("idempotencyKey").optional().isString().isLength({ min: 8, max: 128 }),
    validationMiddleware,
    (req, res) => {
      const plan = db.prepare("SELECT plan_key, name, price_kzt, period_days FROM plan_settings WHERE plan_key = ? AND active = 1").get(req.body.plan);
      if (!plan) return res.status(400).json({ message: "Бұл тариф ағымда қолжетімді емес." });

      const provider = (process.env.PAYMENT_PROVIDER || "test").trim();
      const idempotencyKey = req.body.idempotencyKey || `${req.session.user.id}-${plan.plan_key}-${crypto.randomUUID()}`;

      const activeSubscription = db.prepare(`
        SELECT id, plan FROM subscriptions
        WHERE user_id = ? AND status = 'active'
          AND ends_at IS NOT NULL AND ends_at >= datetime('now')
      `).get(req.session.user.id);
      if (activeSubscription) {
        return res.status(409).json({
          message: "Белсенді Premium жазылым бар.",
          subscriptionId: activeSubscription.id
        });
      }

      const pendingSubscription = db.prepare(`
        SELECT s.id
        FROM subscriptions s
        JOIN payments p ON p.subscription_id = s.id
        WHERE s.user_id = ? AND s.plan = ? AND s.status = 'pending'
          AND p.status = 'pending'
        ORDER BY s.id DESC LIMIT 1
      `).get(req.session.user.id, req.body.plan);
      if (pendingSubscription) {
        return res.status(200).json({
          subscriptionId: pendingSubscription.id,
          paymentId: null,
          testMode: provider === "test",
          message: "Сол тарифке төлем сұрауы бұрыннан күтілуде."
        });
      }

      const existingPayment = db.prepare("SELECT id, status, provider_payment_id AS providerPaymentId FROM payments WHERE idempotency_key = ?").get(idempotencyKey);
      if (existingPayment) {
        return res.json({
          payment: existingPayment,
          provider,
          testMode: provider === "test",
          message: "Бұл төлем сұрауы бұрын жасалған."
        });
      }

      const subscription = db.prepare(`
        INSERT INTO subscriptions (user_id, plan, status)
        VALUES (?, ?, 'pending')
      `).run(req.session.user.id, req.body.plan);

      const payment = db.prepare(`
        INSERT INTO payments (user_id, subscription_id, provider, amount_kzt, status, idempotency_key)
        VALUES (?, ?, ?, ?, 'pending', ?)
      `).run(req.session.user.id, Number(subscription.lastInsertRowid), provider, plan.price_kzt, idempotencyKey);

      res.status(201).json({
        paymentId: Number(payment.lastInsertRowid),
        subscriptionId: Number(subscription.lastInsertRowid),
        amount: plan.price_kzt,
        provider,
        testMode: provider === "test",
        checkoutUrl: null,
        message: provider === "test"
          ? "Тест режимі: төлем провайдері қосылмаған. Нақты төлем жасалмайды және Premium ашылмайды."
          : "Ресми төлем провайдерінің checkout сілтемесі провайдер API конфигурациясынан берілуі керек."
      });
    }
  );

  app.get("/api/payments", requireAuth, (req, res) => {
    const payments = db.prepare(`
      SELECT id, provider, provider_payment_id AS providerPaymentId, amount_kzt AS amount,
             status, created_at AS createdAt, updated_at AS updatedAt
      FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 100
    `).all(req.session.user.id);
    res.json({ payments });
  });

  app.get("/api/advertisements", (req, res) => {
    const placement = String(req.query.placement || "").trim();
    const ads = placement
      ? db.prepare("SELECT id, placement, title, text, link_url AS linkUrl FROM advertisements WHERE active = 1 AND placement = ? ORDER BY id DESC").all(placement)
      : db.prepare("SELECT id, placement, title, text, link_url AS linkUrl FROM advertisements WHERE active = 1 ORDER BY id DESC").all();
    res.json({ advertisements: ads });
  });

  app.get("/api/reviews", (req, res) => {
    const reviews = db.prepare(`
      SELECT id, name, rating, text, created_at AS createdAt
      FROM reviews WHERE status = 'published' ORDER BY id DESC LIMIT 100
    `).all();
    res.json({ reviews });
  });

  app.post("/api/reviews", authLimiter,
    body("name").trim().isLength({ min: 2, max: 80 }),
    body("rating").isInt({ min: 1, max: 5 }),
    body("text").trim().isLength({ min: 10, max: 1000 }),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("INSERT INTO reviews (user_id, name, rating, text, status) VALUES (?, ?, ?, ?, 'pending')")
        .run(req.session.user ? req.session.user.id : null, req.body.name, req.body.rating, req.body.text);
      res.status(201).json({ message: "Пікір қарауға сақталды.", id: Number(result.lastInsertRowid) });
    }
  );

  app.post("/api/subscriptions/:id/cancel", requireAuth,
    param("id").isInt({ min: 1 }),
    validationMiddleware,
    (req, res) => {
      const subscription = db.prepare(
        "SELECT id, status, cancel_at_period_end AS cancelAtPeriodEnd FROM subscriptions WHERE id = ? AND user_id = ?"
      ).get(Number(req.params.id), req.session.user.id);
      if (!subscription) return res.status(404).json({ message: "Жазылым табылмады." });
      if (subscription.cancelAtPeriodEnd) return res.status(409).json({ message: "Жазылымның тоқтатылуы әлдеқашан жоспарланған." });
      if (!["active", "pending"].includes(subscription.status)) return res.status(400).json({ message: "Бұл жазылымды тоқтату мүмкін емес." });
      db.prepare("UPDATE subscriptions SET cancel_at_period_end = 1, status = CASE WHEN status = 'pending' THEN 'cancelled' ELSE status END WHERE id = ?").run(subscription.id);
      res.json({ message: subscription.status === "active" ? "Жазылым ағымдағы кезеңнің соңында тоқтайды." : "Төлем күтуі тоқтатылды." });
    }
  );

  app.post("/api/payments/webhook",
    body("providerPaymentId").isString().isLength({ min: 1, max: 128 }),
    body("paymentId").optional().isInt({ min: 1 }),
    body("idempotencyKey").optional().isString().isLength({ min: 8, max: 128 }),
    body("status").isIn(["paid", "failed", "refunded", "cancelled", "expired"]),
    validationMiddleware,
    (req, res) => {
      const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
      if (!webhookSecret) return res.status(503).json({ message: "PAYMENT_WEBHOOK_SECRET конфигурацияланбаған." });
      const suppliedSignature = String(req.get("x-mamanbol-signature") || "");
      const expectedSignature = crypto.createHmac("sha256", webhookSecret)
        .update(JSON.stringify(req.body))
        .digest("hex");
      if (!suppliedSignature ||
          suppliedSignature.length !== expectedSignature.length ||
          !crypto.timingSafeEqual(Buffer.from(suppliedSignature), Buffer.from(expectedSignature))) {
        return res.status(401).json({ message: "Webhook қолтаңбасы жарамсыз." });
      }

      const tx = db.transaction(() => {
        const payment = req.body.paymentId
          ? db.prepare("SELECT * FROM payments WHERE id = ?").get(Number(req.body.paymentId))
          : db.prepare("SELECT * FROM payments WHERE idempotency_key = ?").get(req.body.idempotencyKey);
        if (!payment) return { updated: false };
        if (payment.status === "paid" && req.body.status === "paid") {
          return { updated: false, duplicate: true };
        }
        if (payment.provider === "test" && req.body.status === "paid") {
          return { updated: false, testMode: true };
        }

        db.prepare(`
          UPDATE payments SET status = ?, provider_payment_id = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(req.body.status, req.body.providerPaymentId, payment.id);

        if (req.body.status === "paid" && payment.subscription_id) {
          const subscription = db.prepare("SELECT plan, status FROM subscriptions WHERE id = ?").get(payment.subscription_id);
          if (subscription) {
            const periodDays = db.prepare("SELECT period_days FROM plan_settings WHERE plan_key = ?").get(subscription.plan)?.period_days || 30;
            const starts = new Date();
            const ends = new Date(starts);
            ends.setUTCDate(ends.getUTCDate() + periodDays);
            db.prepare(`
              UPDATE subscriptions
              SET status = 'active', starts_at = ?, ends_at = ?, provider_subscription_id = ?
              WHERE id = ? AND status != 'active'
            `).run(
              starts.toISOString().slice(0, 19).replace("T", " "),
              ends.toISOString().slice(0, 19).replace("T", " "),
              req.body.providerPaymentId,
              payment.subscription_id
            );
          }
        } else if (["refunded", "cancelled", "failed", "expired"].includes(req.body.status) && payment.subscription_id) {
          db.prepare("UPDATE subscriptions SET status = CASE WHEN status = 'active' THEN 'cancelled' ELSE status END WHERE id = ?")
            .run(payment.subscription_id);
        }
        return { updated: true };
      });
      const result = tx();
      res.json({
        accepted: result.updated,
        duplicate: Boolean(result.duplicate),
        testMode: Boolean(result.testMode)
      });
    }
  );

  const admin = express.Router();
  admin.use(requireAdmin);
  admin.get("/users", (req, res) => {
    const users = db.prepare(`
      SELECT id, name, email, role, phone, avatar_url AS avatarUrl, status, created_at AS createdAt
      FROM users ORDER BY id DESC
    `).all();
    res.json({ users });
  });
  admin.get("/reviews", (req, res) => {
    const reviews = db.prepare("SELECT id, name, rating, text, status, reported, created_at AS createdAt FROM reviews ORDER BY id DESC").all();
    res.json({ reviews });
  });
  admin.patch("/reviews/:id",
    param("id").isInt({ min: 1 }),
    body("status").optional().isIn(["pending", "published", "rejected"]),
    body("reported").optional().isBoolean(),
    validationMiddleware,
    (req, res) => {
      const review = db.prepare("SELECT id FROM reviews WHERE id = ?").get(Number(req.params.id));
      if (!review) return res.status(404).json({ message: "Пікір табылмады." });
      if (req.body.status) db.prepare("UPDATE reviews SET status = ? WHERE id = ?").run(req.body.status, review.id);
      if (typeof req.body.reported === "boolean") db.prepare("UPDATE reviews SET reported = ? WHERE id = ?").run(req.body.reported ? 1 : 0, review.id);
      res.json({ message: "Пікір жаңартылды." });
    }
  );
  admin.get("/advertisements", (req, res) => {
    const ads = db.prepare("SELECT id, placement, title, text, link_url AS linkUrl, active FROM advertisements ORDER BY id DESC").all();
    res.json({ advertisements: ads });
  });
  admin.post("/advertisements",
    body("placement").isIn(["home_banner", "partner_card", "article", "institution"]),
    body("title").trim().isLength({ min: 2, max: 120 }),
    body("text").trim().isLength({ min: 2, max: 500 }),
    body("linkUrl").optional().trim().isLength({ max: 500 }),
    body("active").optional().isBoolean(),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("INSERT INTO advertisements (placement, title, text, link_url, active) VALUES (?, ?, ?, ?, ?)")
        .run(req.body.placement, req.body.title, req.body.text, req.body.linkUrl || "", req.body.active === false ? 0 : 1);
      res.status(201).json({ id: Number(result.lastInsertRowid) });
    }
  );
  admin.patch("/users/:id",
    param("id").isInt({ min: 1 }),
    body("role").optional().isIn(["student", "parent", "teacher", "admin"]),
    body("status").optional().isIn(["active", "disabled"]),
    body("name").optional().trim().isLength({ min: 2, max: 60 }),
    validationMiddleware,
    (req, res) => {
      const id = Number(req.params.id);
      if (id === req.session.user.id && req.body.status === "disabled") {
        return res.status(400).json({ message: "Өзіңіздің аккаунтыңызды өшіре алмайсыз." });
      }
      if (id === req.session.user.id && req.body.role && req.body.role !== "admin") {
        return res.status(400).json({ message: "Өз әкімші рөліңізді алып тастай алмайсыз." });
      }
      const user = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
      if (!user) return res.status(404).json({ message: "Пайдаланушы табылмады." });
      const updates = [];
      const values = [];
      if (req.body.role) { updates.push("role = ?"); values.push(req.body.role); }
      if (req.body.status) { updates.push("status = ?"); values.push(req.body.status); }
      if (req.body.name) { updates.push("name = ?"); values.push(req.body.name); }
      if (!updates.length) return res.status(400).json({ message: "Өзгерту өрісі көрсетілмеді." });
      values.push(id);
      db.prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).run(...values);
      res.json({ message: "Пайдаланушы жаңартылды." });
    }
  );
  admin.get("/books", (req, res) => {
    const books = db.prepare("SELECT id, title, author, category, description, price_kzt AS price, stock, cover_text AS coverText, format, digital_file_path AS digitalFilePath, active FROM books ORDER BY id DESC").all();
    res.json({ books });
  });
  admin.post("/books",
    body("title").trim().isLength({ min: 2, max: 160 }),
    body("author").trim().isLength({ min: 2, max: 120 }),
    body("category").isIn(["ҰБТ-ға дайындық", "Мамандық таңдау", "Психология", "Өзін-өзі дамыту", "Білім және оқу", "Кәсіби даму"]),
    body("description").trim().isLength({ min: 10, max: 1500 }),
    body("price").isInt({ min: 0, max: 1000000 }),
    body("stock").isInt({ min: 0, max: 100000 }),
    body("coverText").optional().trim().isLength({ max: 80 }),
    body("format").isIn(["paper", "ebook"]),
    body("digitalFilePath").optional().trim().isLength({ max: 300 }),
    body("active").optional().isBoolean(),
    validationMiddleware,
    (req, res) => {
      if (req.body.format === "ebook" && !String(req.body.digitalFilePath || "").trim()) {
        return res.status(400).json({ message: "Электронды кітап үшін лицензияланған файл жолын көрсету керек." });
      }
      if (req.body.format === "ebook" && !req.body.licenseConfirmed) {
        return res.status(400).json({ message: "Электронды файлды жариялау үшін құқық иесі рұқсаты расталуы керек." });
      }
      const result = db.prepare(`
        INSERT INTO books (title, author, category, description, price_kzt, stock, active, cover_text, format, digital_file_path)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.body.title, req.body.author, req.body.category, req.body.description,
        req.body.price, req.body.stock, req.body.active === false ? 0 : 1,
        req.body.coverText || "", req.body.format,
        req.body.format === "ebook" ? req.body.digitalFilePath : ""
      );
      res.status(201).json({ id: Number(result.lastInsertRowid) });
    }
  );
  admin.put("/books/:id",
    param("id").isInt({ min: 1 }),
    body("title").trim().isLength({ min: 2, max: 160 }),
    body("author").trim().isLength({ min: 2, max: 120 }),
    body("category").isIn(["ҰБТ-ға дайындық", "Мамандық таңдау", "Психология", "Өзін-өзі дамыту", "Білім және оқу", "Кәсіби даму"]),
    body("description").trim().isLength({ min: 10, max: 1500 }),
    body("price").isInt({ min: 0, max: 1000000 }),
    body("stock").isInt({ min: 0, max: 100000 }),
    body("coverText").optional().trim().isLength({ max: 80 }),
    body("format").isIn(["paper", "ebook"]),
    body("active").isBoolean(),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare(`
        UPDATE books SET title = ?, author = ?, category = ?, description = ?, price_kzt = ?, stock = ?, active = ?, cover_text = ?, format = ?
        WHERE id = ?
      `).run(req.body.title, req.body.author, req.body.category, req.body.description, req.body.price, req.body.stock,
        req.body.active ? 1 : 0, req.body.coverText || "", req.body.format, Number(req.params.id));
      if (!result.changes) return res.status(404).json({ message: "Кітап табылмады." });
      res.json({ message: "Кітап жаңартылды." });
    }
  );
  admin.delete("/books/:id", param("id").isInt({ min: 1 }), validationMiddleware, (req, res) => {
    const result = db.prepare("UPDATE books SET active = 0 WHERE id = ?").run(Number(req.params.id));
    if (!result.changes) return res.status(404).json({ message: "Кітап табылмады." });
    res.json({ message: "Кітап каталогтан өшірілді." });
  });
  admin.get("/orders", (req, res) => {
    const orders = db.prepare(`
      SELECT id, user_id AS userId, customer_name AS customerName, phone, email, address,
             status, total_kzt AS total, created_at AS createdAt
      FROM orders ORDER BY id DESC LIMIT 500
    `).all();
    res.json({ orders });
  });
  admin.patch("/orders/:id/status",
    param("id").isInt({ min: 1 }),
    body("status").isIn(["pending", "paid", "processing", "completed", "cancelled", "refunded"]),
    validationMiddleware,
    (req, res) => {
      const order = db.prepare("SELECT id, user_id, status FROM orders WHERE id = ?").get(Number(req.params.id));
      if (!order) return res.status(404).json({ message: "Тапсырыс табылмады." });
      db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(req.body.status, order.id);
      if (req.body.status === "paid") {
        const ebookItems = db.prepare(`
          SELECT oi.book_id AS bookId
          FROM order_items oi JOIN books b ON b.id = oi.book_id
          WHERE oi.order_id = ? AND b.format = 'ebook'
        `).all(order.id);
        const insert = db.prepare(`
          INSERT OR IGNORE INTO digital_purchases (user_id, book_id, order_id, delivered_at)
          VALUES (?, ?, ?, datetime('now'))
        `);
        ebookItems.forEach((item) => insert.run(order.user_id, item.bookId, order.id));
      }
      if (["cancelled", "refunded"].includes(req.body.status)) {
        const items = db.prepare("SELECT oi.book_id AS bookId, oi.quantity, b.format FROM order_items oi JOIN books b ON b.id = oi.book_id WHERE oi.order_id = ?").all(order.id);
        const restore = db.prepare("UPDATE books SET stock = stock + ? WHERE id = ?");
        items.forEach((item) => {
          if (item.format === "paper") restore.run(item.quantity, item.bookId);
        });
      }
      res.json({ message: "Тапсырыс күйі жаңартылды." });
    }
  );
  admin.get("/plans", (req, res) => {
    const plans = db.prepare("SELECT plan_key AS key, name, price_kzt AS price, period_days AS periodDays, active FROM plan_settings ORDER BY plan_key").all();
    res.json({ plans });
  });
  admin.put("/plans/:key",
    param("key").isIn(["free", "monthly", "yearly"]),
    body("name").trim().isLength({ min: 2, max: 80 }),
    body("price").isInt({ min: 0, max: 10000000 }),
    body("periodDays").isInt({ min: 0, max: 3650 }),
    body("active").isBoolean(),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare(`
        UPDATE plan_settings
        SET name = ?, price_kzt = ?, period_days = ?, active = ?
        WHERE plan_key = ?
      `).run(req.body.name, req.body.price, req.body.periodDays, req.body.active ? 1 : 0, req.params.key);
      if (!result.changes) return res.status(404).json({ message: "Тариф табылмады." });
      res.json({ message: "Тариф жаңартылды." });
    }
  );
  admin.get("/payments", (req, res) => {
    const payments = db.prepare(`
      SELECT p.id, p.user_id AS userId, u.name, u.email, p.subscription_id AS subscriptionId,
             p.provider, p.provider_payment_id AS providerPaymentId, p.amount_kzt AS amount,
             p.status, p.created_at AS createdAt, p.updated_at AS updatedAt
      FROM payments p LEFT JOIN users u ON u.id = p.user_id
      ORDER BY p.id DESC LIMIT 500
    `).all();
    res.json({ payments });
  });
  admin.get("/subscriptions", (req, res) => {
    const rows = db.prepare(`
      SELECT s.id, s.user_id AS userId, u.name, u.email, s.plan, s.status, s.starts_at AS startsAt, s.ends_at AS endsAt
      FROM subscriptions s JOIN users u ON u.id = s.user_id
      ORDER BY s.id DESC
    `).all();
    res.json({ subscriptions: rows });
  });
  admin.patch("/subscriptions/:id/status", param("id").isInt({ min: 1 }),
    body("status").isIn(["pending", "active", "cancelled", "expired"]),
    validationMiddleware,
    (req, res) => {
      const subscription = db.prepare("SELECT plan FROM subscriptions WHERE id = ?").get(Number(req.params.id));
      if (!subscription) return res.status(404).json({ message: "Жазылым табылмады." });
      if (req.body.status === "active") {
        const paidPayment = db.prepare(
          "SELECT id FROM payments WHERE subscription_id = ? AND status = 'paid' ORDER BY id DESC LIMIT 1"
        ).get(Number(req.params.id));
        if (!paidPayment) {
          return res.status(409).json({ message: "Premium тек төлемі расталған жазылымға ашылады." });
        }
      }
      const now = new Date();
      const end = new Date(now);
      const periodDays = db.prepare("SELECT period_days FROM plan_settings WHERE plan_key = ?").get(subscription.plan)?.period_days ||
        (subscription.plan === "yearly" ? 365 : 30);
      end.setUTCDate(end.getUTCDate() + periodDays);
      db.prepare(`
        UPDATE subscriptions
        SET status = ?, starts_at = CASE WHEN ? = 'active' THEN datetime('now') ELSE starts_at END,
            ends_at = CASE WHEN ? = 'active' THEN ? ELSE ends_at END
        WHERE id = ?
      `).run(req.body.status, req.body.status, req.body.status, end.toISOString().slice(0, 19).replace("T", " "), Number(req.params.id));
      res.json({ message: "Жазылым күйі жаңартылды." });
    }
  );
  admin.get("/stats", (req, res) => {
    const stats = {
      users: db.prepare("SELECT COUNT(*) AS count FROM users").get().count,
      students: db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'").get().count,
      testResults: db.prepare("SELECT COUNT(*) AS count FROM test_results").get().count,
      favorites: db.prepare("SELECT COUNT(*) AS count FROM favorites").get().count,
      contactMessages: db.prepare("SELECT COUNT(*) AS count FROM contact_messages").get().count,
      newContactMessages: db.prepare("SELECT COUNT(*) AS count FROM contact_messages WHERE status = 'new'").get().count,
      content: db.prepare("SELECT COUNT(*) AS count FROM content_items").get().count
    };
    res.json({ stats });
  });
  admin.get("/contacts", (req, res) => {
    const messages = db.prepare("SELECT id, name, email, subject, message, status, created_at AS createdAt FROM contact_messages ORDER BY id DESC LIMIT 200").all();
    res.json({ messages });
  });
  admin.patch("/contacts/:id", param("id").isInt({ min: 1 }), body("status").isIn(["new", "read", "closed"]), validationMiddleware, (req, res) => {
    db.prepare("UPDATE contact_messages SET status = ? WHERE id = ?").run(req.body.status, Number(req.params.id));
    res.json({ message: "Хабарлама күйі жаңартылды." });
  });
  admin.get("/content/:collection", validateCollection, (req, res) => {
    const items = db.prepare("SELECT id, collection, title, text, data_json AS data, created_at AS createdAt, updated_at AS updatedAt FROM content_items WHERE collection = ? ORDER BY id DESC")
      .all(req.params.collection).map((item) => ({ ...item, data: JSON.parse(item.data) }));
    res.json({ items });
  });
  admin.post("/content/:collection", validateCollection,
    body("title").trim().isLength({ min: 1, max: 100 }),
    body("text").trim().isLength({ min: 1, max: 600 }),
    body("data").optional().isObject(),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("INSERT INTO content_items (collection, title, text, data_json, created_by) VALUES (?, ?, ?, ?, ?)")
        .run(req.params.collection, req.body.title, req.body.text, JSON.stringify(req.body.data || {}), req.session.user.id);
      res.status(201).json({ id: Number(result.lastInsertRowid), collection: req.params.collection, title: req.body.title, text: req.body.text });
    }
  );
  admin.put("/content/:collection/:id", validateCollection, param("id").isInt({ min: 1 }),
    body("title").trim().isLength({ min: 1, max: 100 }),
    body("text").trim().isLength({ min: 1, max: 600 }),
    body("data").optional().isObject(),
    validationMiddleware,
    (req, res) => {
      const result = db.prepare("UPDATE content_items SET title = ?, text = ?, data_json = ?, updated_at = datetime('now') WHERE collection = ? AND id = ?")
        .run(req.body.title, req.body.text, JSON.stringify(req.body.data || {}), req.params.collection, Number(req.params.id));
      if (!result.changes) return res.status(404).json({ message: "Материал табылмады." });
      res.json({ message: "Материал жаңартылды." });
    }
  );
  admin.delete("/content/:collection/:id", validateCollection, param("id").isInt({ min: 1 }), validationMiddleware, (req, res) => {
    const result = db.prepare("DELETE FROM content_items WHERE collection = ? AND id = ?")
      .run(req.params.collection, Number(req.params.id));
    if (!result.changes) return res.status(404).json({ message: "Материал табылмады." });
    res.json({ message: "Материал өшірілді." });
  });
  app.use("/api/admin", admin);

  function validateCollection(req, res, next) {
    if (!COLLECTIONS.has(req.params.collection)) return res.status(404).json({ message: "Контент түрі табылмады." });
    next();
  }

  app.use(express.static(ROOT, {
    dotfiles: "ignore",
    index: ["index.html", "MamanBol.html"],
    setHeaders(res, filePath) {
      if (path.basename(filePath) === "service-worker.js") res.setHeader("Cache-Control", "no-cache");
    }
  }));
  app.use((req, res) => {
    if (req.path.startsWith("/api/")) return res.status(404).json({ message: "API endpoint табылмады." });
    res.status(404).sendFile(path.join(ROOT, "404.html"));
  });
  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    res.status(500).json({ message: "Сервер қатесі. Кейін қайталап көріңіз." });
  });
  return app;
}

function localAssistantReply(message, context) {
  const text = message.toLocaleLowerCase("kk-KZ");
  const recommendations = context && Array.isArray(context.recommendations)
    ? context.recommendations.slice(0, 3).map((item) => item.title).filter(Boolean)
    : [];
  if (recommendations.length && /(нәтиже|ұсыныс|мамандық|test|тест)/u.test(text)) {
    return `Соңғы тест нәтижеңе сүйенсек, ең жақын бағыттар: ${recommendations.join(", ")}. Нәтиже жауаптарыңдағы тақырыптар мен ұпайларды салыстырғаннан жасалды. Бағыттардың міндеттері мен оқу жолымен нақты таныс.`;
  }
  if (/(дәрігер|медицина|емдеу|биолог)/u.test(text)) {
    return "Медицина бағытын зерттеп көр: дәрігер, зертханашы, фармацевт сияқты мамандықтар бар. Саған биология мен адамдарға көмектесу қызық па?";
  }
  if (/(программ|бағдарлам|it|код|компьютер|технолог)/u.test(text)) {
    return "IT саласында бағдарламалау, киберқауіпсіздік, UX/UI дизайн және деректерді талдау бағыттары бар. Бір шағын жоба жасап, қай бөлігі ұнайтынын байқап көр.";
  }
  if (/(сурет|дизайн|шығармаш|өнер|музыка)/u.test(text)) {
    return "Шығармашылық салада графикалық және UX/UI дизайн, иллюстрация, медиа мен сәулет бағыттары бар. Бір идеяны шағын жобаға айналдырып көр.";
  }
  if (/(мұғалім|оқыт|үйрет|педагог)/u.test(text)) {
    return "Білім беру саласында мұғалім, тәлімгер, арнайы педагог және оқу материалдарын әзірлеуші сияқты жолдар бар. Қай пәнді түсіндірген ұнайды?";
  }
  if (/(тест|нәтиже|қызығушылық)/u.test(text)) {
    return "Қызығушылық картасы мен мамандық тестін толтырып көр. Нәтиже нақты шешім емес, өзіңе сай бағыттарды зерттеуге арналған бастапқы белгі.";
  }
  return "Мамандықты таңдауға қызығушылығың, қабілетің және күнделікті қандай іспен айналысқың келетіні көмектеседі. Қай пәндер немесе істер саған көбірек ұнайды?";
}

if (require.main === module) {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, () => {
    console.log(`MamanBol server listening at http://localhost:${port}`);
  });
  const shutdown = () => server.close(() => {
    app.locals.close();
    process.exit(0);
  });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = { createApp, localAssistantReply };
