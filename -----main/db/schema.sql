CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'parent', 'teacher', 'admin')),
  phone TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  grade TEXT NOT NULL DEFAULT '',
  interests TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS test_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS plans (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS advertisements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  placement TEXT NOT NULL CHECK (placement IN ('home_banner', 'partner_card', 'article', 'institution')),
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  link_url TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected')),
  reported INTEGER NOT NULL DEFAULT 0 CHECK (reported IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS content_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collection TEXT NOT NULL CHECK (collection IN ('career', 'lesson', 'news', 'test', 'partner')),
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'cancelled', 'expired')),
  starts_at TEXT,
  ends_at TEXT,
  provider_subscription_id TEXT NOT NULL DEFAULT '',
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0 CHECK (cancel_at_period_end IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS plan_settings (
  plan_key TEXT PRIMARY KEY CHECK (plan_key IN ('free', 'monthly', 'yearly')),
  name TEXT NOT NULL,
  price_kzt INTEGER NOT NULL CHECK (price_kzt >= 0),
  period_days INTEGER NOT NULL CHECK (period_days >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS universities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('university', 'college')),
  website TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS educational_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  institution_id TEXT NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  unt_subjects TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_kzt INTEGER NOT NULL CHECK (price_kzt >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  cover_text TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT 'paper' CHECK (format IN ('paper', 'ebook')),
  digital_file_path TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'processing', 'completed', 'cancelled', 'refunded')),
  total_kzt INTEGER NOT NULL CHECK (total_kzt >= 0),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  price_kzt INTEGER NOT NULL CHECK (price_kzt >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, book_id)
);

CREATE TABLE IF NOT EXISTS digital_purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  delivered_at TEXT,
  UNIQUE(user_id, book_id, order_id)
);

INSERT OR IGNORE INTO universities (id, name, city, type, website, description) VALUES
  ('enu', 'Л.Н. Гумилев атындағы Еуразия ұлттық университеті', 'Астана', 'university', 'https://enu.kz', 'IT, инженерия және қоғамдық ғылымдар бағыттары.'),
  ('kaznu', 'Әл-Фараби атындағы Қазақ ұлттық университеті', 'Алматы', 'university', 'https://kaznu.kz', 'Жаратылыстану, гуманитарлық және әлеуметтік ғылымдар.'),
  ('amu', 'Astana Medical University', 'Астана', 'university', 'https://amu.kz', 'Медицина және денсаулық сақтау бағыттары.');

INSERT OR IGNORE INTO educational_programs (institution_id, title, unt_subjects) VALUES
  ('enu', 'Бағдарламалық инженерия', 'Математика + информатика'),
  ('enu', 'Ақпараттық жүйелер', 'Математика + информатика'),
  ('kaznu', 'Ақпараттық қауіпсіздік', 'Математика + информатика'),
  ('amu', 'Жалпы медицина', 'Биология + химия');

INSERT INTO books (title, author, category, description, price_kzt, stock, cover_text)
SELECT 'Өз жолыңды тап', 'MamanBol', 'Мамандық таңдау', 'Қызығушылық пен қабілетті талдауға арналған практикалық кітап.', 4900, 50, 'ЖОЛ'
WHERE NOT EXISTS (SELECT 1 FROM books WHERE title = 'Өз жолыңды тап' AND author = 'MamanBol');

INSERT INTO books (title, author, category, description, price_kzt, stock, cover_text)
SELECT 'ҰБТ: стратегиялар', 'MamanBol', 'ҰБТ-ға дайындық', 'Пән таңдау және дайындық жоспарлау.', 5900, 40, 'ҰБТ+'
WHERE NOT EXISTS (SELECT 1 FROM books WHERE title = 'ҰБТ: стратегиялар' AND author = 'MamanBol');

INSERT INTO books (title, author, category, description, price_kzt, stock, cover_text)
SELECT 'Шығармашылық психология', 'MamanBol', 'Психология', 'Өзін түсіну және ішкі мотивтерді талдауға арналған практикалық құрал.', 5200, 30, 'ПСИХ'
WHERE NOT EXISTS (SELECT 1 FROM books WHERE title = 'Шығармашылық психология' AND author = 'MamanBol');

INSERT INTO books (title, author, category, description, price_kzt, stock, cover_text)
SELECT 'Күнделікті оқу дағдысы', 'MamanBol', 'Өзін-өзі дамыту', 'Уақытты жоспарлау, мотивация және тұрақты оқу дағдылары.', 4300, 35, 'ДАҒДЫ'
WHERE NOT EXISTS (SELECT 1 FROM books WHERE title = 'Күнделікті оқу дағдысы' AND author = 'MamanBol');

INSERT INTO books (title, author, category, description, price_kzt, stock, cover_text)
SELECT 'Еркін оқу жоспары', 'MamanBol', 'Білім және оқу', 'Пәндер мен оқу уақытын тиімді орналастыруға арналған жоспар.', 3900, 40, 'ОҚУ'
WHERE NOT EXISTS (SELECT 1 FROM books WHERE title = 'Еркін оқу жоспары' AND author = 'MamanBol');

INSERT INTO books (title, author, category, description, price_kzt, stock, cover_text)
SELECT 'Кәсіби портфолио', 'MamanBol', 'Кәсіби даму', 'Жоба, дағды және жұмысқа дайындалу портфолиосын құруға арналған нұсқаулық.', 6200, 25, 'PORTFOLIO'
WHERE NOT EXISTS (SELECT 1 FROM books WHERE title = 'Кәсіби портфолио' AND author = 'MamanBol');

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id INTEGER REFERENCES subscriptions(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'test',
  provider_payment_id TEXT NOT NULL DEFAULT '',
  amount_kzt INTEGER NOT NULL CHECK (amount_kzt >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed', 'refunded', 'cancelled', 'expired')),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO plan_settings (plan_key, name, price_kzt, period_days) VALUES
  ('free', 'Free', 0, 0),
  ('monthly', 'Premium Monthly', 3990, 30),
  ('yearly', 'Premium Yearly', 39900, 365);

CREATE INDEX IF NOT EXISTS idx_test_results_user ON test_results(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_created ON contact_messages(created_at);
CREATE INDEX IF NOT EXISTS idx_content_collection ON content_items(collection);
