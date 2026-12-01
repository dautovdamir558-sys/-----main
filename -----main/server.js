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
const SAFE_USER_FIELDS = "id, name, email, role, created_at";

function makeDatabase(dbPath) {
  const resolvedPath = path.resolve(ROOT, dbPath || ".data/mamanbol.sqlite");
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const db = new Database(resolvedPath);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  db.exec(fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8"));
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
      const user = db.prepare("SELECT id, password_hash, role FROM users WHERE email = ?").get(req.body.email);
      if (!user || !bcrypt.compareSync(req.body.password, user.password_hash)) {
        return res.status(401).json({ message: "Email немесе құпиясөз қате." });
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
    (req, res) => res.json({ message: "Егер бұл email тіркелген болса, қалпына келтіру нұсқаулығы жіберіледі." })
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
    body("grade").optional({ values: "null" }).isString().isLength({ max: 10 }),
    body("interests").optional({ values: "null" }).isString().isLength({ max: 180 }),
    validationMiddleware,
    (req, res) => {
      const { id } = req.session.user;
      const tx = db.transaction(() => {
        if (req.body.name) db.prepare("UPDATE users SET name = ? WHERE id = ?").run(req.body.name.trim(), id);
        db.prepare(`
          INSERT INTO profiles (user_id, grade, interests, updated_at) VALUES (?, ?, ?, datetime('now'))
          ON CONFLICT(user_id) DO UPDATE SET grade = excluded.grade, interests = excluded.interests, updated_at = datetime('now')
        `).run(id, req.body.grade || "", req.body.interests || "");
      });
      tx();
      res.json({ user: publicUser(id), profile: db.prepare("SELECT grade, interests, updated_at FROM profiles WHERE user_id = ?").get(id) });
    }
  );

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
    (req, res) => res.json({ reply: localAssistantReply(req.body.message) })
  );

  const admin = express.Router();
  admin.use(requireAdmin);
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

function localAssistantReply(message) {
  const text = message.toLocaleLowerCase("kk-KZ");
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
