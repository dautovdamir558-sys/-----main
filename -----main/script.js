"use strict";

window.MAMANBOL_AUTH_ENDPOINT = "/api/auth";
window.MAMANBOL_CHAT_ENDPOINT = "/api/chat";

/*
 * MamanBol — беттегі интерактивті мүмкіндіктер
 *
 * Auth API uses server-side sessions; the chat endpoint is deterministic and local.
 * Never store passwords in the browser. Use HTTPS outside local development.
 */

document.addEventListener("DOMContentLoaded", initMamanBol);

function initMamanBol() {
  setupVisualMedia();
  setCurrentYear();
  setupServerTestHistory();
  setupShopAndInstitutions();
  setupMonetization();
  setupProfileBilling();
  setupServerAdminPanel();
  setupPlanAdmin();
  setupTheme();
  setupRevealAnimations();
  setupHeaderScroll();
  setupButtonEffects();
  setupPageEnter();
  setupShopCartPage();
  setupCheckoutPage();
  setupProfileOrders();
  setupSkeletonLoading();
  setupServiceWorker();
  setupMobileMenu();
  setupAuthDialog();
  setupEmailVerification();
  setupQuiz();
  setupFaq();
  setupProfile();
  setupJourneyFeatures();
  setupReviewForm();
  setupContactForm();
  setupChatAssistant();
  setupSubscriptionButtons();
  setupCareerCatalog();
  setupCareerCards();
  setupProfessionPage();
  setupContentPreview();
  setupAdminPanel();
  setupLegalPages();
}

function setupServiceWorker() {
  if (!("serviceWorker" in navigator) || window.location.protocol === "file:") return;

  navigator.serviceWorker.register("./service-worker.js").catch((error) => {
    console.error("MamanBol офлайн қолдауын қосу мүмкін болмады:", error);
  });
}

function hasLocalProfile() {
  try {
    return Boolean(localStorage.getItem(PROFILE_STORAGE_KEY));
  } catch {
    return false;
  }
}

async function setupShopAndInstitutions() {
  const shopGrid = document.getElementById("shopGrid");
  if (shopGrid) {
    shopGrid.classList.add("is-loading");
    let allBooks = [];
    const render = () => {
      const search = document.getElementById("shopSearch")?.value.trim().toLocaleLowerCase("kk-KZ") || "";
      const category = document.getElementById("shopCategory")?.value || "";
      const visible = allBooks.filter((book) =>
        (!category || book.category === category) &&
        (!search || `${book.title} ${book.author} ${book.description}`.toLocaleLowerCase("kk-KZ").includes(search))
      );
      shopGrid.classList.remove("is-loading");
      shopGrid.replaceChildren();
      if (!visible.length) {
        shopGrid.append(createTextElement("p", "Сұрауға сай кітап табылмады."));
        return;
      }
      visible.forEach((book) => {
        const card = document.createElement("article");
        card.className = "shop-card";
        const coverVariant = ["lavender", "blue", "green", "amber", "rose", "ink"][Number(book.id || 0) % 6];
        card.innerHTML = `<div class="book-cover book-cover-${coverVariant}" role="img" aria-label="${escapeHtml(book.title)} — бейтарап кітап мұқабасының дизайны"><span class="book-cover-kicker">MAMANBOL КІТАПХАНАСЫ</span><strong>${escapeHtml(book.coverText || book.title.slice(0, 28))}</strong><small>${escapeHtml(book.author)}</small></div><p class="eyebrow">${escapeHtml(book.category)}</p><h2>${escapeHtml(book.title)}</h2><p>${escapeHtml(book.author)}</p><p>${escapeHtml(book.description)}</p><strong>${Number(book.price).toLocaleString("kk-KZ")} ₸</strong><p>${book.format === "ebook" ? "Электронды формат" : `Қоймада: ${book.stock}`}</p>`;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-primary";
        button.disabled = book.format === "paper" && book.stock < 1;
        button.textContent = button.disabled ? "Қоймада жоқ" : "Себетке қосу";
        button.addEventListener("click", () => addToLocalCart(book));
        card.append(button);
        shopGrid.append(card);
      });
    };
    try {
      const response = await fetch("/api/books", { credentials: "same-origin" });
      const data = await response.json();
      allBooks = data.books || [];
      render();
      document.getElementById("shopSearch")?.addEventListener("input", render);
      document.getElementById("shopCategory")?.addEventListener("change", render);
      updateShopCartCount();
    } catch {
      shopGrid.classList.remove("is-loading");
      shopGrid.textContent = "Кітаптар жүктелмеді.";
    }
  }

  const institutionGrid = document.getElementById("institutionGrid");
  if (institutionGrid) {
    institutionGrid.classList.add("is-loading");
    try {
      const response = await fetch("/api/institutions", { credentials: "same-origin" });
      const { institutions, programs } = await response.json();
      institutionGrid.replaceChildren();
      const institutionImages = [
        ["institution-almaty.webp", "Негізгі кампус ғимаратының бейтарап университет көрінісі"],
        ["institution-astana.webp", "Заманауи оқу ғимаратының архитектуралық көрінісі"],
        ["institution-campus.webp", "Алаңды және кампус ғимараттарын көрсететін университет көрінісі"]
      ];
      institutions.forEach((institution, index) => {
        const card = document.createElement("article");
        card.className = "institution-card";
        const image = institutionImages[index % institutionImages.length];
        card.innerHTML = `<div class="institution-card-media"><img src="assets/images/${image[0]}" alt="${escapeHtml(institution.name)} — ${image[1]}" width="900" height="650" loading="lazy" decoding="async"></div><p class="eyebrow">${institution.city}</p><h2>${escapeHtml(institution.name)}</h2><p>${escapeHtml(institution.description)}</p>`;
        const related = programs.filter((program) => program.institutionId === institution.id);
        if (related.length) {
          const list = document.createElement("ul");
          related.forEach((program) => list.insertAdjacentHTML("beforeend", `<li>${escapeHtml(program.title)} — ${escapeHtml(program.untSubjects)}</li>`));
          card.append(list);
        }
        const link = document.createElement("a");
        link.className = "text-link";
        link.href = institution.website;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Ресми сайт →";
        card.append(link);
        institutionGrid.append(card);
      });
      institutionGrid.classList.remove("is-loading");
    } catch {
      institutionGrid.classList.remove("is-loading");
      institutionGrid.textContent = "Оқу орындары жүктелмеді.";
    }
  }
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = String(value || "");
  return node.innerHTML;
}

function addToLocalCart(book) {
  const bookId = typeof book === "number" ? book : book.id;
  const cart = JSON.parse(localStorage.getItem("mamanbol_cart_v1") || "[]");
  const item = cart.find((entry) => entry.bookId === bookId);
  if (item) item.quantity = Math.min(20, item.quantity + 1);
  else cart.push({ bookId, quantity: 1 });
  localStorage.setItem("mamanbol_cart_v1", JSON.stringify(cart));
  syncShopCartToServer(cart);
  showToast("Кітап себетке қосылды.");
  updateShopCartCount();
}

function updateShopCartCount() {
  const count = document.getElementById("shopCartCount");
  if (!count) return;
  const cart = JSON.parse(localStorage.getItem("mamanbol_cart_v1") || "[]");
  count.textContent = String(cart.reduce((sum, item) => sum + item.quantity, 0));
}

async function syncShopCartToServer(cart) {
  await syncApi("PUT", "/api/cart", { items: cart });
}

function setupVisualMedia() {
  const careerImages = {
    it: ["profession-it.webp", "Компьютер алдында бағдарламалаумен айналысып жатқан маман"],
    medicine: ["profession-medicine.webp", "Заманауи емдеу бөлімінде дәрігер маманы"],
    business: ["profession-business.webp", "Жиналыста қаржылық және маркетингтік талдау жасап отырған маман"],
    education: ["profession-education.webp", "Оқушыларға сабақты түсіндіріп отырған мұғалім"],
    creative: ["profession-design.webp", "Графикалық интерфейс жобалап отырған веб-дизайнер"],
    engineering: ["profession-engineering.webp", "Инженерлік техникалық жобамен жұмыс істеп отырған маман"]
  };

  document.querySelectorAll(".career-card[data-career]").forEach((card) => {
    const data = careerImages[card.dataset.career];
    if (!data) return;
    const media = document.createElement("div");
    media.className = "career-card-media";
    media.innerHTML = `<img src="assets/images/${data[0]}" alt="${data[1]}" width="900" height="650" loading="lazy" decoding="async">`;
    card.prepend(media);
  });

  const testImages = {
    career: ["test-interest.webp", "Әртүрлі мамандық бағыттарын зерттеп отырған студент"],
    strengths: ["test-personality.webp", "Өз күші мен жұмыс стилін ойластырып отырған жас адам"],
    "work-style": ["test-communication.webp", "Командада ынтымақтаса жұмыс істеп жатқан адамдар"],
    personality: ["test-personality.webp", "Өзіндік ерекшеліктерін зерделеген жас адамның портреті"],
    logic: ["test-logic.webp", "Логикалық фигуралар мен цифрлық басқатырғыштар"],
    creativity: ["test-creativity.webp", "Сурет және визуалды дизайн жасап отырған адам"],
    it: ["test-it.webp", "Компьютерде код жазып жатқан IT маманы"],
    medicine: ["test-medicine.webp", "Медицина құралдары мен емдеу процестері"],
    business: ["test-business.webp", "Бизнес жоспары мен қаржылық кестелер талданып жатқан кездесу"],
    communication: ["test-communication.webp", "Жұпта өзін түсінікті жеткізіп тұрған адамдар"],
    leadership: ["test-leadership.webp", "Команданы жоспармен басқарған көшбасшы"],
    "career-fit": ["test-interest.webp", "Мамандықтар мен оқу бағыттарын салыстырып отырған жас түлек"]
  };

  document.querySelectorAll(".test-card").forEach((card) => {
    const button = card.querySelector("[data-start-test]");
    const data = button ? testImages[button.dataset.startTest] : null;
    if (!data) return;
    const media = document.createElement("div");
    media.className = "test-card-media";
    media.innerHTML = `<img src="assets/images/${data[0]}" alt="${data[1]}" width="900" height="650" loading="lazy" decoding="async">`;
    card.prepend(media);
  });

  const lessonImages = {
    "lesson-1": ["lesson-career.webp", "Мамандықтар мен жұмыс міндеттерін зерттеу сабағы"],
    "lesson-2": ["lesson-skills.webp", "Жеке қабілеттер мен дағдыларды анықтау сабағы"],
    "lesson-3": ["lesson-plan.webp", "Қағаз жоспар мен мақсаттар кестесін құру"]
  };
  document.querySelectorAll(".lesson-card").forEach((card) => {
    const data = lessonImages[card.id];
    if (!data) return;
    const old = card.querySelector(".lesson-image");
    if (!old) return;
    const media = document.createElement("a");
    media.className = "lesson-image lesson-image-photo";
    media.href = `#${card.id}`;
    media.setAttribute("aria-label", data[1]);
    media.innerHTML = `<img src="assets/images/${data[0]}" alt="${data[1]}" width="900" height="650" loading="lazy" decoding="async"><span class="lesson-duration">${old.querySelector(".lesson-duration")?.textContent || ""}</span>`;
    old.replaceWith(media);
  });

  const articleImages = {
    "article-1": ["article-career.webp", "Мамандық таңдауда сұрақтар мен мақсаттарды талқылау"],
    "article-2": ["article-professions.webp", "Әртүрлі мамандықтармен танысатын жас мамандық таңдаушылар"],
    "article-3": ["article-opportunities.webp", "Оқу және шәкіртақы мүмкіндіктерін тексеріп отырған студенттер"]
  };
  document.querySelectorAll(".news-card").forEach((card) => {
    const data = articleImages[card.id];
    if (!data) return;
    const old = card.querySelector(".news-image");
    if (!old) return;
    const media = document.createElement("div");
    media.className = "news-image news-image-photo";
    media.innerHTML = `<img src="assets/images/${data[0]}" alt="${data[1]}" width="900" height="650" loading="lazy" decoding="async">`;
    old.replaceWith(media);
  });

  document.querySelectorAll("img").forEach((image) => {
    image.addEventListener("error", () => {
      if (image.dataset.fallbackApplied) return;
      image.dataset.fallbackApplied = "true";
      image.src = "assets/images/university-campus.webp";
    }, { once: true });
  });
}

function setupTheme() {
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem("mamanbol_theme");
  } catch {
    savedTheme = null;
  }
  if (savedTheme === "dark") {
    document.documentElement.dataset.theme = "dark";
  }
  if (!savedTheme && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    document.documentElement.dataset.theme = "dark";
  }

  let toggle = document.querySelector("[data-theme-toggle]");
  if (!toggle) {
    const actions = document.querySelector(".header-actions");
    if (actions) {
      toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button button-ghost theme-toggle";
      toggle.dataset.themeToggle = "";
      actions.prepend(toggle);
    }
  }

  if (!toggle) return;

  const updateLabel = () => {
    const isDark = document.documentElement.dataset.theme === "dark";
    toggle.setAttribute("aria-label", isDark ? "Жарық режимін қосу" : "Қараңғы режимін қосу");
    toggle.setAttribute("aria-pressed", String(isDark));
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", isDark ? "#171727" : "#f7f8fc");
  };

  updateLabel();
  toggle.addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme !== "dark";
    if (isDark) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem("mamanbol_theme", isDark ? "dark" : "light");
    } catch {
      // Тақырып түсі ағымдағы бетте ғана сақталады.
    }
    updateLabel();
  });
}

function setupRevealAnimations() {
  const targets = document.querySelectorAll(
    ".section-heading, .step-card, .test-card, .career-card, .lesson-card, .news-card, " +
    ".pricing-card, .trial-card, .profile-panel, .institution-card, .shop-card, .faq-container"
  );

  targets.forEach((element, index) => {
    element.classList.add("reveal");
    if (index % 3 === 1) element.dataset.delay = "1";
    if (index % 3 === 2) element.dataset.delay = "2";
  });

  if (!("IntersectionObserver" in window)) {
    targets.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  targets.forEach((element) => observer.observe(element));
}

function setupHeaderScroll() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const update = () => header.classList.toggle("is-scrolled", window.scrollY > 12);
  update();
  window.addEventListener("scroll", update, { passive: true });
}

function setupButtonEffects() {
  document.querySelectorAll(".button").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      const rect = button.getBoundingClientRect();
      const x = event.clientX ? event.clientX - rect.left : rect.width / 2;
      const y = event.clientY ? event.clientY - rect.top : rect.height / 2;
      button.style.setProperty("--ripple-x", `${x}px`);
      button.style.setProperty("--ripple-y", `${y}px`);
      button.classList.add("is-pressed");
      window.setTimeout(() => button.classList.remove("is-pressed"), 220);
    });
  });
}

function setupPageEnter() {
  document.body.classList.add("page-enter");
}

async function setupProfileOrders() {
  const container = document.getElementById("profileOrders");
  if (!container) return;
  try {
    const response = await fetch("/api/orders", { credentials: "same-origin" });
    if (!response.ok) {
      container.textContent = "Тапсырыс тарихын көру үшін аккаунтқа кіріңіз.";
      return;
    }
    const data = await response.json();
    container.replaceChildren();
    if (!data.orders.length) {
      container.append(createTextElement("p", "Тапсырыс тарихы бос."));
      return;
    }
    data.orders.forEach((order) => {
      const row = document.createElement("article");
      row.className = "profile-result-card";
      row.innerHTML = `<strong>Тапсырыс №${order.id}</strong><span>${escapeHtml(order.status)} · ${Number(order.total).toLocaleString("kk-KZ")} ₸</span>`;
      container.append(row);
    });
  } catch {
    container.textContent = "Тапсырыс тарихын жүктеу мүмкін болмады.";
  }
}

async function setupShopCartPage() {
  const cartContainer = document.getElementById("cartItems");
  if (!cartContainer) return;
  const cart = JSON.parse(localStorage.getItem("mamanbol_cart_v1") || "[]");
  if (!cart.length) {
    cartContainer.replaceChildren(createTextElement("p", "Себет бос."));
    document.getElementById("cartTotal").textContent = "0 ₸";
    return;
  }
  try {
    const response = await fetch("/api/books", { credentials: "same-origin" });
    const data = await response.json();
    const books = data.books || [];
    let total = 0;
    cartContainer.replaceChildren();
    cart.forEach((entry) => {
      const book = books.find((item) => item.id === entry.bookId);
      if (!book) return;
      total += book.price * entry.quantity;
      const row = document.createElement("article");
      row.className = "cart-item";
      row.innerHTML = `<div><strong>${escapeHtml(book.title)}</strong><p>${escapeHtml(book.author)} · ${escapeHtml(book.format === "ebook" ? "Электронды" : "Қағаз")}</p></div><label>Саны <input class="cart-quantity" type="number" min="1" max="${book.format === "ebook" ? 20 : book.stock}" value="${entry.quantity}"></label><strong>${(book.price * entry.quantity).toLocaleString("kk-KZ")} ₸</strong>`;
      const quantity = row.querySelector("input");
      quantity.addEventListener("change", () => {
        entry.quantity = Math.max(1, Math.min(Number(quantity.value) || 1, 20));
        localStorage.setItem("mamanbol_cart_v1", JSON.stringify(cart));
        syncShopCartToServer(cart);
        window.location.reload();
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button";
      remove.textContent = "Өшіру";
      remove.addEventListener("click", () => {
        const updated = cart.filter((item) => item.bookId !== book.id);
        localStorage.setItem("mamanbol_cart_v1", JSON.stringify(updated));
        syncShopCartToServer(updated).finally(() => window.location.reload());
      });
      row.append(remove);
      cartContainer.append(row);
    });
    document.getElementById("cartTotal").textContent = `${total.toLocaleString("kk-KZ")} ₸`;
  } catch {
    cartContainer.textContent = "Себетті жүктеу мүмкін болмады.";
  }
}

async function setupCheckoutPage() {
  const form = document.getElementById("checkoutForm");
  if (!form) return;
  const cart = JSON.parse(localStorage.getItem("mamanbol_cart_v1") || "[]");
  const container = document.getElementById("checkoutItems");
  let total = 0;
  try {
    const response = await fetch("/api/books", { credentials: "same-origin" });
    const data = await response.json();
    container.replaceChildren();
    cart.forEach((entry) => {
      const book = (data.books || []).find((item) => item.id === entry.bookId);
      if (!book) return;
      const line = book.price * entry.quantity;
      total += line;
      container.append(createTextElement("p", `${book.title} × ${entry.quantity} — ${line.toLocaleString("kk-KZ")} ₸`));
    });
  } catch {}
  document.getElementById("checkoutTotal").textContent = `${total.toLocaleString("kk-KZ")} ₸`;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!cart.length) {
      setFormMessage(document.getElementById("checkoutMessage"), "Себет бос.", true);
      return;
    }
    const data = new FormData(form);
    const items = cart.map((item) => ({ bookId: item.bookId, quantity: item.quantity }));
    try {
      const result = await postJson("/api/orders", {
        customerName: data.get("customerName"),
        phone: data.get("phone"),
        email: data.get("email"),
        address: data.get("address"),
        items,
        idempotencyKey: `checkout-order-${createId()}`
      });
      localStorage.removeItem("mamanbol_cart_v1");
      setFormMessage(document.getElementById("checkoutMessage"), `${result.message} Тапсырыс №${result.order.id}`);
      form.reset();
    } catch (error) {
      setFormMessage(document.getElementById("checkoutMessage"), error.message, true);
    }
  });
}

async function setupServerTestHistory() {
  try {
    const response = await fetch("/api/tests", { credentials: "same-origin" });
    if (!response.ok) return;
    const data = await response.json();
    if (!Array.isArray(data.results)) return;

    const localResults = readLocalArray("mamanbol_results_v1");
    const serverResults = data.results.map((item) => ({
      ...item.result,
      id: `server-${item.id}`,
      createdAt: item.createdAt
    }));

    const merged = [...serverResults, ...localResults].filter((result, index, all) =>
      all.findIndex((candidate) => candidate.id === result.id) === index
    ).slice(0, 20);
    writeLocalArray("mamanbol_results_v1", merged);
    if (typeof renderProfileData === "function") renderProfileData();
  } catch {
    // Қосылмаған аккаунтта жергілікті тест тарихы сақталуы жалғасады.
  }
}

function setupSkeletonLoading() {
  document.querySelectorAll('[aria-busy="true"], [data-loading]').forEach((element) => {
    element.classList.add("is-loading");
  });

  document.querySelectorAll('[aria-live="polite"]').forEach((element) => {
    if (!/жүктелуде|жүктеліп/i.test(element.textContent || "")) return;
    element.classList.add("is-loading");
    window.setTimeout(() => element.classList.remove("is-loading"), 700);
  });
}

/* -------------------------
   Ортақ көмекші функциялар
------------------------- */

function setCurrentYear() {
  const yearElement = document.getElementById("currentYear");

  if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
  }
}

let toastTimer;

function showToast(message, type = "info") {
  let toast = document.getElementById("mamanbolToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "mamanbolToast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");

    Object.assign(toast.style, {
      position: "fixed",
      zIndex: "9999",
      right: "20px",
      bottom: "90px",
      width: "min(390px, calc(100vw - 40px))",
      padding: "14px 18px",
      border: "1px solid rgba(255,255,255,.35)",
      borderRadius: "14px",
      background: "#29263e",
      color: "#ffffff",
      boxShadow: "0 14px 35px rgba(25,21,63,.22)",
      font: "600 14px/1.5 Inter, Segoe UI, Arial, sans-serif",
      opacity: "0",
      transform: "translateY(8px)",
      transition: "opacity 180ms ease, transform 180ms ease"
    });

    document.body.append(toast);
  }

  toast.textContent = message;
  toast.style.background = type === "error" ? "#9f3030" : "#29263e";
  toast.style.opacity = "1";
  toast.style.transform = "translateY(0)";

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
  }, 3600);
}

function setFormMessage(element, message, isError = false) {
  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? "#a52c38" : "";
}

async function postJson(url, data) {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify(data)
  });

  let result = {};

  try {
    result = await response.json();
  } catch {
    // Сервер JSON қайтармаса, төменде жалпы хабар көрсетіледі.
  }

  if (!response.ok) {
    throw new Error(result.message || "Сұрауды орындау мүмкін болмады.");
  }

  return result;
}

async function syncApi(method, url, data) {
  try {
    const response = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data)
    });
    if (!response.ok) return null;
    return response.status === 204 ? {} : response.json();
  } catch {
    return null;
  }
}

function setupContactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const message = document.getElementById("contactMessage");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    setFormMessage(message, "");
    try {
      const result = await postJson("/api/contact", {
        name: String(data.get("name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        subject: String(data.get("subject") || "").trim(),
        message: String(data.get("message") || "").trim()
      });
      setFormMessage(message, result.message || "Хабарламаңыз қабылданды.");
      form.reset();
    } catch (error) {
      setFormMessage(message, error.message || "Хабарламаны жіберу мүмкін болмады.", true);
    } finally {
      submitButton.disabled = false;
    }
  });
}

/* -------------------------
   Ұялы телефон мәзірі
------------------------- */

function setupMobileMenu() {
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");

  if (!menuToggle || !mainNav) return;

  function closeMenu() {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Мәзірді ашу");
  }

  menuToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("is-open");

    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute(
      "aria-label",
      isOpen ? "Мәзірді жабу" : "Мәзірді ашу"
    );
  });

  mainNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 760) closeMenu();
  });
}

/* -------------------------
   Кіру және тіркелу терезесі
------------------------- */

function setupAuthDialog() {
  const dialog = document.getElementById("authDialog");
  if (!dialog) return;

  const tabs = document.getElementById("authTabs");
  const loginPanel = document.getElementById("loginPanel");
  const registerPanel = document.getElementById("registerPanel");
  const resetPanel = document.getElementById("resetPasswordPanel");
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const resetForm = document.getElementById("resetPasswordForm");
  const loginMessage = document.getElementById("loginMessage");
  const registerMessage = document.getElementById("registerMessage");
  const resetMessage = document.getElementById("resetPasswordMessage");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const hasValidEmail = (email) => emailPattern.test(email);

  [loginForm, registerForm, resetForm].filter(Boolean).forEach((form) => {
    form.noValidate = true;
  });

  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const input = document.getElementById(button.dataset.passwordToggle);
    if (!input) return;

    button.addEventListener("click", () => {
      const willShow = input.type === "password";
      input.type = willShow ? "text" : "password";
      button.textContent = willShow ? "Жасыру" : "Көрсету";
      button.setAttribute("aria-pressed", String(willShow));
      button.setAttribute(
        "aria-label",
        willShow ? "Құпиясөзді жасыру" : "Құпиясөзді көрсету"
      );
    });
  });

  document.querySelectorAll("[data-open-auth]").forEach((button) => {
    button.addEventListener("click", () => {
      const tab = button.dataset.openAuth === "register" ? "register" : "login";
      setAuthTab(tab);

      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    });
  });

  document.querySelectorAll("[data-auth-tab]").forEach((tabButton) => {
    tabButton.addEventListener("click", () => {
      setAuthTab(tabButton.dataset.authTab);
    });
  });

  dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(dialog));
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });

  document.getElementById("forgotPassword")?.addEventListener("click", () => {
    if (!tabs || !loginPanel || !registerPanel || !resetPanel) return;
    tabs.hidden = true;
    loginPanel.hidden = true;
    registerPanel.hidden = true;
    resetPanel.hidden = false;
    resetForm?.reset();
    setFormMessage(resetMessage, "");
    const loginEmail = document.getElementById("loginEmail");
    const resetEmail = document.getElementById("resetEmail");
    if (loginEmail && resetEmail) resetEmail.value = loginEmail.value.trim();
    resetEmail?.focus();
  });

  document.getElementById("resetBackToLogin")?.addEventListener("click", () => {
    setAuthTab("login");
  });

  document.getElementById("resetConfirmButton")?.addEventListener("click", async () => {
    const token = String(document.getElementById("resetToken")?.value || "").trim();
    const newPassword = String(document.getElementById("resetNewPassword")?.value || "");
    if (token.length < 32 || newPassword.length < 12) {
      setFormMessage(resetMessage, "Токен мен кемінде 12 таңбалы жаңа құпиясөзді енгізіңіз.", true);
      return;
    }
    try {
      const result = await postJson(`${window.MAMANBOL_AUTH_ENDPOINT}/password-reset/confirm`, { token, newPassword });
      setFormMessage(resetMessage, result.message || "Құпиясөз жаңартылды.");
    } catch (error) {
      setFormMessage(resetMessage, error.message, true);
    }
  });

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setFormMessage(loginMessage, "");

      const formData = new FormData(loginForm);
      const email = String(formData.get("email") || "").trim();
      const password = String(formData.get("password") || "");

      if (!hasValidEmail(email)) {
        setFormMessage(loginMessage, "Email мекенжайын дұрыс енгіз.", true);
        return;
      }
      if (password.length < 8) {
        setFormMessage(loginMessage, "Құпиясөзді тексеріп, кемінде 8 таңба енгіз.", true);
        return;
      }

      const endpoint = window.MAMANBOL_AUTH_ENDPOINT;

      if (!endpoint) {
        setFormMessage(
          loginMessage,
          "Форма дайын. Нақты аккаунтқа кіру үшін серверді қосу керек."
        );
        return;
      }

      try {
        loginForm.querySelector('button[type="submit"]').disabled = true;
        const result = await postJson(`${endpoint}/login`, { email, password });

        setFormMessage(loginMessage, result.message || "Сәтті кірдің!");
        loginForm.reset();
      } catch (error) {
        console.error("MamanBol кіру сұрауы орындалмады:", error);
        setFormMessage(loginMessage, "Кіру мүмкін болмады. Email мен құпиясөзді тексер.", true);
      } finally {
        loginForm.querySelector('button[type="submit"]').disabled = false;
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setFormMessage(registerMessage, "");

      const formData = new FormData(registerForm);
      const name = String(formData.get("name") || "").trim();
      const email = String(formData.get("email") || "").trim();
      const role = String(formData.get("role") || "");
      const password = String(formData.get("password") || "");
      const passwordConfirmation = String(formData.get("passwordConfirmation") || "");
      const acceptedTerms = formData.get("acceptTerms") === "on";

      if (!name || !role || !acceptedTerms) {
        setFormMessage(registerMessage, "Атыңды, рөліңді толтырып, шарттармен келіс.", true);
        return;
      }
      if (!hasValidEmail(email)) {
        setFormMessage(registerMessage, "Email мекенжайын дұрыс енгіз.", true);
        return;
      }
      if (isWeakPassword(password)) {
        setFormMessage(registerMessage, "Құпиясөз әлсіз. Кемінде 12 таңба қолданып, оңай болжанатын нұсқадан аулақ бол.", true);
        return;
      }
      if (password !== passwordConfirmation) {
        setFormMessage(registerMessage, "Құпиясөздер сәйкес келмейді.", true);
        return;
      }

      const endpoint = window.MAMANBOL_AUTH_ENDPOINT;

      if (!endpoint) {
        setFormMessage(
          registerMessage,
          "Форма дайын. Нақты тіркелу үшін серверді қосу керек."
        );
        return;
      }

      try {
        registerForm.querySelector('button[type="submit"]').disabled = true;

        const result = await postJson(`${endpoint}/register`, {
          name,
          email,
          role,
          password
        });

        setFormMessage(
          registerMessage,
          result.message || "Сұрау қабылданды. Поштаңдағы растау хатын тексер."
        );
        registerForm.reset();
      } catch (error) {
        console.error("MamanBol тіркелу сұрауы орындалмады:", error);
        setFormMessage(registerMessage, "Тіркелу сұрауын қазір орындау мүмкін болмады.", true);
      } finally {
        registerForm.querySelector('button[type="submit"]').disabled = false;
      }
    });
  }

  resetForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    setFormMessage(resetMessage, "");
    const email = String(new FormData(resetForm).get("email") || "").trim();

    if (!hasValidEmail(email)) {
      setFormMessage(resetMessage, "Email мекенжайын дұрыс енгіз.", true);
      return;
    }

    if (!window.MAMANBOL_AUTH_ENDPOINT) {
      setFormMessage(
        resetMessage,
        "Демо режимі: сілтеме жіберу үшін сервер мен email қызметі қажет."
      );
      return;
    }

    const submitButton = resetForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    try {
      const result = await postJson(`${window.MAMANBOL_AUTH_ENDPOINT}/password-reset`, { email });
      if (result.testResetToken) {
        const tokenField = document.getElementById("resetToken");
        if (tokenField) tokenField.value = result.testResetToken;
        setFormMessage(resetMessage, "Тест режиміндегі токен жасалды. Жаңа құпиясөзді енгізіп, төмендегі батырманы бас.");
      } else {
      setFormMessage(
        resetMessage,
        "Егер осы поштаға аккаунт тіркелген болса, қалпына келтіру нұсқаулығы жіберіледі."
      );
      }
    } catch (error) {
      console.error("MamanBol құпиясөзді қалпына келтіру сұрауы орындалмады:", error);
      setFormMessage(resetMessage, "Сұрауды қазір орындау мүмкін болмады. Кейін қайталап көр.", true);
    } finally {
      submitButton.disabled = false;
    }
  });

  document.getElementById("resendVerification")?.addEventListener("click", async () => {
    const email = String(document.getElementById("loginEmail")?.value || "").trim();
    setFormMessage(loginMessage, "");
    if (!hasValidEmail(email)) {
      setFormMessage(loginMessage, "Алдымен email мекенжайын дұрыс енгіз.", true);
      return;
    }
    if (!window.MAMANBOL_AUTH_ENDPOINT) {
      setFormMessage(loginMessage, "Демо режимі: растау хатын жіберу үшін сервер қажет.");
      return;
    }

    const button = document.getElementById("resendVerification");
    button.disabled = true;
    try {
      await postJson(`${window.MAMANBOL_AUTH_ENDPOINT}/verification/resend`, { email });
      setFormMessage(
        loginMessage,
        "Егер осы поштаға растау қажет болса, нұсқаулық жіберіледі."
      );
    } catch (error) {
      console.error("MamanBol email растауын жіберу сұрауы орындалмады:", error);
      setFormMessage(loginMessage, "Сұрауды қазір орындау мүмкін болмады. Кейін қайталап көр.", true);
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("registerPassword")?.addEventListener("input", (event) => {
    const strength = document.getElementById("passwordStrength");
    if (!strength) return;
    const password = event.target.value;
    strength.textContent = password
      ? isWeakPassword(password)
        ? "Әлсіз: кемінде 12 таңба қолданып, оңай болжанатын сөзден аулақ бол."
        : "Ұзындығы жеткілікті. Басқа сайттағы құпиясөзді қайта қолданба."
      : "";
    strength.classList.toggle("is-error", Boolean(password && isWeakPassword(password)));
  });
}

function setupEmailVerification() {
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const token = hashParams.get("verify");
  if (!token) return;

  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}`
  );

  if (!window.MAMANBOL_AUTH_ENDPOINT) {
    showToast("Демо режимі: email-ды растау үшін сервер қажет.");
    return;
  }

  postJson(`${window.MAMANBOL_AUTH_ENDPOINT}/verification/confirm`, { token })
    .then(() => showToast("Email расталды. Енді аккаунтқа кіруге болады."))
    .catch((error) => {
      console.error("MamanBol email растау сұрауы орындалмады:", error);
      showToast("Сілтеме жарамсыз не мерзімі өткен болуы мүмкін. Жаңа хат сұра.", "error");
    });
}

function isWeakPassword(password) {
  const normalized = password.toLocaleLowerCase("kk-KZ");
  const predictable = /^(.)\1+$/.test(normalized) ||
    /^(password|qwerty|123456|құпиясөз)/u.test(normalized);
  return password.length < 12 || predictable;
}

function setAuthTab(tabName) {
  const loginTab = document.getElementById("loginTab");
  const registerTab = document.getElementById("registerTab");
  const loginPanel = document.getElementById("loginPanel");
  const registerPanel = document.getElementById("registerPanel");
  const tabs = document.getElementById("authTabs");
  const resetPanel = document.getElementById("resetPasswordPanel");

  if (!loginTab || !registerTab || !loginPanel || !registerPanel) return;

  const showLogin = tabName !== "register";
  if (tabs) tabs.hidden = false;
  if (resetPanel) resetPanel.hidden = true;

  loginTab.classList.toggle("is-active", showLogin);
  registerTab.classList.toggle("is-active", !showLogin);

  loginTab.setAttribute("aria-selected", String(showLogin));
  registerTab.setAttribute("aria-selected", String(!showLogin));

  loginPanel.hidden = !showLogin;
  registerPanel.hidden = showLogin;
}

function closeDialog(dialog) {
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

/* -------------------------
   Мамандық таңдау тесттері
------------------------- */

const careerDirections = {
  people: {
    title: "Адамдармен жұмыс",
    description: "тыңдау, түсіндіру, үйрету және қолдау"
  },
  creative: {
    title: "Шығармашылық",
    description: "жаңа идея, дизайн, өнер және медиа"
  },
  technology: {
    title: "Технология",
    description: "құралдар, бағдарламалау, инженерия және құрастыру"
  },
  analysis: {
    title: "Талдау және зерттеу",
    description: "ақпарат жинау, заңдылық табу және себепті тексеру"
  },
  organize: {
    title: "Ұйымдастыру",
    description: "жоспарлау, міндет бөлу және нәтижені бақылау"
  },
  practical: {
    title: "Практикалық жұмыс",
    description: "қолмен жасау, жөндеу және нақты тапсырманы орындау"
  }
};

const testCatalog = {
  career: { title: "Қызығушылық бағыты", premium: false, questions: 10 },
  strengths: { title: "Қабілеттер профилі", premium: false, questions: 10 },
  "work-style": { title: "Жұмыс стилі", premium: false, questions: 10 },
  personality: { title: "Тұлғалық ерекшеліктер", premium: true, questions: 10 },
  logic: { title: "Логикалық ойлау", premium: true, questions: 10 },
  creativity: { title: "Шығармашылық қабілет", premium: true, questions: 10 },
  it: { title: "IT бейімділігі", premium: true, questions: 10 },
  medicine: { title: "Медицина бейімділігі", premium: true, questions: 10 },
  business: { title: "Бизнес және басқару", premium: true, questions: 10 },
  communication: { title: "Коммуникациялық дағдылар", premium: true, questions: 10 },
  leadership: { title: "Көшбасшылық", premium: true, questions: 10 },
  "career-fit": { title: "Кәсіби бағытты анықтау", premium: true, questions: 12 }
};

const quizAnswerChoices = [
  ["people", "Адамдарға көмектесу, тыңдау немесе түсіндіру", "organize"],
  ["creative", "Жаңа идея ойлап тауып, бір нәрсе жасау", "people"],
  ["technology", "Құралдың не бағдарламаның қалай істейтінін зерттеу", "analysis"],
  ["analysis", "Дерек жинап, салыстырып, себебін табу", "technology"],
  ["organize", "Жоспар құрып, жұмысты реттеу", "analysis"],
  ["practical", "Қолмен жасап көру, құрастыру не жөндеу", "technology"]
];

const testAnswerProfiles = {
  career: ["Адамдарға көмектескенді", "Жаңа нәрсе жасағанды", "Құрал мен технологияны зерттеуді", "Деректерден заңдылық іздеуді", "Жоспарлап, ретті атқаруды", "Қолмен жасап, сынауды"],
  strengths: ["Адамға түсіндіргенде", "Жаңа идеяны көрнекі бергенде", "Техникалық мәселені шешкенде", "Деректерге талдау жасағанда", "Жұмыс ретін құрғанда", "Құралды қолмен құрастырғанда"],
  "work-style": ["Адамдармен бірге ойланып шешкенде", "Жаңа шешіммен эксперимент жасағанда", "Техникалық жүйені реттегенде", "Салыстырып, дәлел іздегенде", "Нақты уақыт кестесін сақтағанда", "Практикалық қадам жасауға көшкенде"],
  personality: ["Адамдармен ашық сөйлескенде", "Идеяны өзіндік қылып бергенде", "Жаңа жүйені ұйғара барғанда", "Факті мен дерекке сүйенгенде", "Кезең-кезеңін жоспарлағанда", "Практикалық істі ертерек жасағанда"],
  logic: ["Сұрақты адам көзқарасынан қарағанда", "Шешімді креативті болжап көргенде", "Логика мен код тәртібін қолданғанда", "Ережелер мен деректерді талдағанда", "Кесте мен қадамды жүйелегенде", "Тәжірибемен тексергенде"],
  creativity: ["Идеяны адамдарға қатысты ойлағанда", "Бір нәрсенің жаңа түрін жасағанда", "Интерфейс пен цифрлық құрал жасап көргенде", "Тақырыпты салыстырып үлгі іздегенде", "Жобаның жоспарын өз нұсқамағыңда құрғанда", "Материалды қолмен жасағанда"],
  it: ["Қолданушының сұрағын үйренуде", "Көрнекі интерфейс жасауда", "Код пен жүйе жазуда", "Логика мен деректі талдауда", "Жобаны бөлімдерге бөлуде", "Құрылғыны құрастыруда"],
  medicine: ["Адамды тыңдап, қолдауда", "Денсаулық хабарын көрнекі түсіндіруде", "Цифрлық құрал мен анықтаманы пайдалануда", "Зерттеу дерегін талдауда", "Тексеру тізімін сақтауда", "Зертханалық практиканы орындауда"],
  business: ["Клиентті тыңдауда", "Жарнама идеясы жасауда", "Сервис жүйесін цифрландыруда", "Сандар мен нарықты талдауда", "Жоба жоспары мен жоспарлауында", "Жұмыс процесін практикалық сынауда"],
  communication: ["Жағымды қарым-қатынас жасауда", "Өз ойыңды көрнекі жеткізуде", "Техникалық ақпаратты түсіндіруде", "Сұрақ пен дәлелге талдауда", "Келісім кезеңін ұйымдастыруда", "Практикалық рөлге өтуде"],
  leadership: ["Команда мүшесін қолдауда", "Жаңа идеямен шабыттандыруда", "Техникалық шешімге бағыт беруде", "Дерекке сүйеніп шешім қабылдауда", "Міндет пен уақытты бөлуде", "Істі қолмен бастауда"],
  "career-fit": ["Адамдарға пайдалы болуда", "Шығармашылықпен жаңа өнім жасауда", "Цифрлық жүйе құруда", "Ғылыми дерек талдауда", "Жобаны басқаруда", "Практикалық шеберлікте"]
};

function getTestAnswerChoices(testType) {
  const profile = testAnswerProfiles[testType] || testAnswerProfiles.career;
  return quizAnswerChoices.map(([value, genericLabel, related], index) => [
    value,
    profile[index] ? `${profile[index]} — маған жақын` : genericLabel,
    related
  ]);
}

function createQuizQuestion(question) {
  return { question, answers: quizAnswerChoices };
}

const quizCatalog = {
  career: [
    "Қандай тапсырма саған көбірек қызық?",
    "Жаңа тақырыпты зерттегенде неден бастағанды ұнатасың?",
    "Бос уақытыңда қай іспен айналысқың келеді?",
    "Қай жетістік саған көбірек қуаныш сыйлайды?",
    "Қандай ортада өзіңді жайлы сезінесің?",
    "Мектептегі жобаға қай үлесіңді қосар едің?",
    "Бір мәселені шешуге саған қай тәсіл қызық?",
    "Қай үйірме не шағын жобаны байқап көрер едің?",
    "Бір күндік жаңа тәжірибе болса, нені таңдар едің?",
    "Келесі айда қай дағдыңды байқап көргің келеді?"
  ].map(createQuizQuestion),
  strengths: [
    "Қай істі тез үйренетініңді байқайсың?",
    "Достарың сенен көбіне қандай көмек сұрайды?",
    "Қай тапсырмада уақыттың өткенін байқамай қаласың?",
    "Мектепте қай жұмыс түрін орындау саған жеңіл?",
    "Түсініксіз тапсырма берілсе, қалай әрекет етесің?",
    "Қандай жұмысың үшін мақтау естігенің есіңде?",
    "Қай дағдыны қолданғанда өзіңе сенімді боласың?",
    "Командада қай міндетті сенімді атқара аласың?",
    "Қай жұмысты қайта-қайта жасап үйренуге дайынсың?",
    "Өзіңде қай қабілетті дамытқың келеді?"
  ].map(createQuizQuestion),
  "work-style": [
    "Жұмысты қалай бастағанды ұнатасың?",
    "Қай жұмыс ортасы саған жайлы?",
    "Жоба кезінде күтпеген мәселе шықса не істейсің?",
    "Жалғыз істегенді ме, әлде бірге істегенді ме таңдайсың?",
    "Үлкен тапсырманы қалай орындаған ыңғайлы?",
    "Уақыт аз қалса, ең алдымен не істейсің?",
    "Жаңа ереже берілсе, қалай үйренесің?",
    "Топта келіспеушілік болса, не көмектеседі?",
    "Жұмыс біткенін қалай тексересің?",
    "Қандай кері байланыс саған пайдалы?"
  ].map(createQuizQuestion),
  personality: [
    "Жаңа топта алдымен не істейсің?",
    "Белгісіз жағдайға кездессең қалай әрекет етесің?",
    "Жоспар өзгерсе не сезесің?",
    "Ұзақ жобада өзіңді не ұстайды?",
    "Қиын шешім алдында қандай дерек іздейсің?",
    "Көпшіліктің пікірімен келіспесең не істейсің?",
    "Күнделікті жүйелі жұмыс саған?",
    "Сезіміңе не фактілерге көбірек сүйенесің?",
    "Қарым-қатынаста қайсын бағалайсың?",
    "Рөлдер бөлінбесе өзің үшін не таңдайсың?"
  ].map(createQuizQuestion),
  logic: [
    "Құбылыстың себебін анықтау үшін не істейсің?",
    "Күрделі есепте алғашқы қадамың?",
    "Екі нұсқаны салыстырғанда нені тексересің?",
    "Үлгі көріп, келесі нәтижені болжай аласың ба?",
    "Дәлелсіз қорытындыға не істейсің?",
    "Деректер қайшы болса қалай шешесің?",
    "Пазлға берілгенде қай тәсілді қолданасың?",
    "Мәселені шешу реті саған маңызды ма?",
    "Көп ақпараттан негізгісін қалай бөлесің?",
    "Шешімнің қатесін қалай тексересің?"
  ].map(createQuizQuestion),
  creativity: [
    "Әдеттен тыс идеялар ойлағанда қандай сезім?",
    "Бір мәселені шешудің жаңа жолын іздей аласың ба?",
    "Сурет, жазу немесе дизайндық шешім саған жақын ба?",
    "Бір идеяны бірнеше нұсқаға айналдыру қызық па?",
    "Үлгісі бар тапсырмада өзіндік ерекшелік қоса аласың ба?",
    "Шығармашылық жобаны қай кезеңде бастайсың?",
    "Критикаға идеяңды қайта құру қызықпа?",
    "Жаңа форматпен тәжірибе жасауды ұнатасың ба?",
    "Идеяны көрнекі көрсету саған оңай ма?",
    "Кейінге қалдыру емес, қазір жасап көру дұрыс па?"
  ].map(createQuizQuestion),
  it: [
    "Компьютерлік жүйе бұзылса қалай тексересің?",
    "Бір алгоритмнің қадамдарын құруға қызығасың ба?",
    "Веб-сайттың интерфейсін жақсартуды ұнатасың ба?",
    "Жаңа бағдарламаны үйрену саған ыңғайлы ма?",
    "Деректерден заңдылық табу қызық па?",
    "Қателерді логикамен іздеу ұнай ма?",
    "Қауіпсіздік ережелерін есте сақтау қажет пе?",
    "Жобаға шағын автоматтандыру қосар ма едің?",
    "Құралдың ішкі жұмысы саған қызық па?",
    "Техникалық мәселені басқаларға түсіндірсең?"
  ].map(createQuizQuestion),
  medicine: [
    "Адамға күтім жасаудың нақты жолын үйренгің келе ме?",
    "Биология мен химиядан қиын сұрақтарды зерттеу ұнай ма?",
    "Дәл нұсқаулыққа мұқият сақай аласың ба?",
    "Адамдармен эмпатиялы сөйлесу саған жақын ба?",
    "Стрессті жағдайда жауапкершілікті сақтайсың ба?",
    "Тәжірибелі маманның нұсқауын мұқият орындауға дайынсың ба?",
    "Ұзақ оқу мен практиканы жалғастыра аласың ба?",
    "Денсаулыққа қатысты дерек тексеруді ұнатасың ба?",
    "Зертханалық дәлдік саған қызық па?",
    "Медициналық ережелерді есте сақтауға дайынсың ба?"
  ].map(createQuizQuestion),
  business: [
    "Нарықтағы адамның сұранысын зерттеуді ұнатасың ба?",
    "Бюджет жоспарлауда нақты сандармен жұмыс істейсің бе?",
    "Жобаның мақсаты мен мерзімін белгілейсің бе?",
    "Топтық шешімді талқылауға дайынсың ба?",
    "Қауіптер мен мүмкіндіктерді салыстыра аласың ба?",
    "Клиентке қысқа әрі сенімді хабар жазасың ба?",
    "Өнімнің нәтижесін дерекпен бағалайсың ба?",
    "Кері байланысқа жоспарды өзгертесің бе?",
    "Көпшіліктің әртүрлі ойына ортақ шешім табасың ба?",
    "Жаңадан идея жасап, оны сынап көргің келе ме?"
  ].map(createQuizQuestion),
  communication: [
    "Қиын әңгімені бастар алдында ойыңды қалай ұйымдастырасың?",
    "Басқа адамның сөзін толық тыңдай аласың ба?",
    "Күрделі ойды қысқа мысалмен түсіндіре аласың ба?",
    "Топта келісімге қалай жетесің?",
    "Қарсы пікірді құрметпен айта аласың ба?",
    "Аудиторияның көңілін сезіп, баяндауды өзгерте аласың ба?",
    "Жазбаша хабарда тілдің түсінікті болуын тексересің бе?",
    "Қызықты сұрақтар қоюды ұнатасың ба?",
    "Келіспеушілікті шешуге ашықсың ба?",
    "Басқаның жетістігін бағалай аласың ба?"
  ].map(createQuizQuestion),
  leadership: [
    "Командада мақсатты анықтау сенің рөлің бола ма?",
    "Әр адамға нақты міндет бөліп бере аласың ба?",
    "Мүшелердің күшті жақтарын көре аласың ба?",
    "Шешімді дерекпен қабылдауға тырысасың ба?",
    "Жауапкершілік жағдайында өзіңді ұстай аласың ба?",
    "Кешігуді немесе қатені ерте байқай аласың ба?",
    "Команданың мотивациясын сақтауға дайынсың ба?",
    "Шешімнің нәтижесін кейін қайта тексересің бе?",
    "Келіспеушілікте әділ байланыс орнатасың ба?",
    "Мәселені жауапты түрде жеке шешуге дайынсың ба?"
  ].map(createQuizQuestion),
  "career-fit": [
    "Адамға қолдау көрсететін жұмысты ұнатасың ба?",
    "Техникалық жүйелермен жұмыс істейсің бе?",
    "Шығармашылық идеялар сенің күшің бе?",
    "Деректер мен есептерді талдауды ұнатасың ба?",
    "Іс жоспарын құру саған ыңғайлы ма?",
    "Практикалық тапсырма орындағың келе ме?",
    "Қиын пәнді терең зерттеуге дайынсың ба?",
    "Аудиторияға жобаны түсіндіру қызық па?",
    "Командада серіктес ретінде болғың келе ме?",
    "Жаңа құралды тез меңгересің бе?",
    "Салу, сынау және жақсартуды ұнатасың ба?",
    "Болашақта ұзақ дамитын мамандықты таңдар ма едің?"
  ].map(createQuizQuestion)
};

const QUIZ_DRAFT_KEY = "mamanbol_quiz_draft_v1";
let refreshQuizResumeButton = null;

function setupQuiz() {
  const dialog = document.getElementById("quizDialog");
  const form = document.getElementById("quizForm");

  if (!dialog || !form) return;

  const title = document.getElementById("quizTitle");
  const progress = document.getElementById("quizProgress");
  const resultPanel = document.getElementById("quizResult");
  const resultText = document.getElementById("quizResultText");
  const backButton = document.getElementById("quizBack");
  const nextButton = document.getElementById("quizNext");
  const laterButton = document.getElementById("quizLater");
  const resumeButton = document.getElementById("resumeQuizButton");
  const retakeButton = document.getElementById("quizRetake");

  let quizState = null;
  const allowedAnswers = new Set(quizAnswerChoices.map(([key]) => key));

  function readDraft() {
    const [draft] = readLocalArray(QUIZ_DRAFT_KEY);
    if (
      !draft ||
      typeof draft !== "object" ||
      !Object.prototype.hasOwnProperty.call(quizCatalog, draft.type) ||
      !Number.isInteger(draft.index) ||
      !Array.isArray(draft.answers)
    ) {
      return null;
    }

    return {
      type: draft.type,
      index: Math.max(0, Math.min(draft.index, quizCatalog[draft.type].length - 1)),
      answers: quizCatalog[draft.type].map((_, index) =>
        allowedAnswers.has(draft.answers[index]) ? draft.answers[index] : null
      )
    };
  }

  function syncResumeButton() {
    if (!resumeButton) return;
    const draft = readDraft();
    resumeButton.hidden = !draft;
    if (draft) {
      const labels = {
        career: "Қызығушылық тесті",
        strengths: "Қабілет тесті",
        "work-style": "Жұмыс стилі тесті",
        personality: "Тұлғалық ерекшеліктер тесті",
        logic: "Логикалық ойлау тесті",
        creativity: "Шығармашылық қабілет тесті",
        it: "IT бейімділік тесті",
        medicine: "Медицина бейімділік тесті",
        business: "Бизнес және басқару тесті",
        communication: "Коммуникациялық дағдылар тесті",
        leadership: "Көшбасшылық тесті",
        "career-fit": "Кәсіби бағытты анықтау тесті"
      };
      resumeButton.setAttribute("aria-label", `Жалғастыру: ${labels[draft.type]}`);
    }

    async function hasPremiumAccess(type) {
      if (!testCatalog[type]?.premium) return true;
      try {
        const response = await fetch("/api/subscriptions", { credentials: "same-origin" });
        return response.ok ? Boolean((await response.json()).premium) : false;
      } catch {
        return false;
      }
    }
  }

  function saveDraft() {
    if (!quizState) return;
    writeLocalArray(QUIZ_DRAFT_KEY, [{
      version: 1,
      type: quizState.type,
      index: quizState.index,
      answers: quizState.answers,
      updatedAt: new Date().toISOString()
    }]);
    syncResumeButton();
  }

  refreshQuizResumeButton = syncResumeButton;
  function startQuiz(type, savedDraft) {
    quizState = {
      type,
      questions: quizCatalog[type],
      index: savedDraft ? savedDraft.index : 0,
      answers: savedDraft ? savedDraft.answers.slice() : []
    };

    resultPanel.hidden = true;
    form.hidden = false;
    renderQuizQuestion();
    if (!savedDraft) saveDraft();

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  syncResumeButton();

  document.querySelectorAll("[data-start-test]").forEach((button) => {
    button.addEventListener("click", async () => {
      const type = quizCatalog[button.dataset.startTest]
        ? button.dataset.startTest
        : "career";
      const meta = testCatalog[type];
      if (meta?.premium) {
        const premium = await hasPremiumAccess(type);
        if (!premium) {
          showToast("Бұл тест Premium мүмкіндігі. Жазылымға өтінім бер немесе админ растасынан кейін қолжетімді болады.", "error");
          if (window.location.pathname.endsWith("tests.html")) {
            window.location.href = "MamanBol.html#plans";
          } else if (window.location.pathname.endsWith("MamanBol.html") || window.location.pathname.endsWith("index.html")) {
            window.location.href = "subscription.html";
          } else {
            document.getElementById("premiumNotice")?.focus();
          }
          return;
        }
      }
      startQuiz(type, null);
    });
  });

  resumeButton?.addEventListener("click", async () => {
    const draft = readDraft();
    if (draft) {
      if (!(await hasPremiumAccess(draft.type))) {
        showToast("Бұл тест Premium мүмкіндігі. Жазылымға өту үшін Premium бетін аш.", "error");
        return;
      }
      startQuiz(draft.type, draft);
    }
  });

  dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(dialog));
  });

  laterButton?.addEventListener("click", () => {
    const selected = form.querySelector('input[name="quizAnswer"]:checked');
    if (selected && quizState) quizState.answers[quizState.index] = selected.value;
    saveDraft();
    closeDialog(dialog);
  });

  document.getElementById("quizPlanButton")?.addEventListener("click", () => {
    closeDialog(dialog);
    document.getElementById("development-plan")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });

  retakeButton?.addEventListener("click", () => {
    if (!quizState) return;
    quizState.index = 0;
    quizState.answers = [];
    resultPanel.hidden = true;
    form.hidden = false;
    renderQuizQuestion();
    saveDraft();
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });

  form.addEventListener("change", (event) => {
    if (
      event.target instanceof HTMLInputElement &&
      event.target.name === "quizAnswer" &&
      quizState
    ) {
      quizState.answers[quizState.index] = event.target.value;
      saveDraft();
    }
  });

  backButton.addEventListener("click", () => {
    if (!quizState || quizState.index <= 0) return;

    const selected = form.querySelector('input[name="quizAnswer"]:checked');
    if (selected) quizState.answers[quizState.index] = selected.value;
    quizState.index -= 1;
    saveDraft();
    renderQuizQuestion();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!quizState) return;

    const selected = form.querySelector('input[name="quizAnswer"]:checked');

    if (!selected) {
      form.reportValidity();
      return;
    }

    quizState.answers[quizState.index] = selected.value;

    if (quizState.index < quizState.questions.length - 1) {
      quizState.index += 1;
      saveDraft();
      renderQuizQuestion();
      return;
    }

    showQuizResult();
  });

  function renderQuizQuestion() {
    const current = quizState.questions[quizState.index];
    const options = form.querySelector(".quiz-options");

    title.textContent = current.question;
    progress.textContent =
      `${quizState.index + 1} / ${quizState.questions.length} сұрақ`;

    backButton.disabled = quizState.index === 0;
    nextButton.textContent =
      quizState.index === quizState.questions.length - 1
        ? "Нәтижені көру"
        : "Жалғастыру";

    options.replaceChildren();

    const legend = document.createElement("legend");
    legend.textContent = "Бір жауапты таңда:";
    options.append(legend);

    getTestAnswerChoices(quizState.type).forEach(([value, labelText], optionIndex) => {
      const label = document.createElement("label");
      label.className = "quiz-option";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = "quizAnswer";
      input.value = value;
      input.required = true;
      input.checked = quizState.answers[quizState.index] === value;
      input.id = `quiz-option-${quizState.index}-${optionIndex}`;

      const text = document.createElement("span");
      text.textContent = labelText;

      label.htmlFor = input.id;
      label.append(input, text);
      options.append(label);
    });
  }

  function showQuizResult() {
    const scores = Object.fromEntries(
      Object.keys(careerDirections).map((key) => [key, 0])
    );
    const relatedDirections = new Map(
      quizAnswerChoices.map(([key, , related]) => [key, related])
    );

    quizState.answers.forEach((answer) => {
      if (Object.prototype.hasOwnProperty.call(scores, answer)) {
        scores[answer] += 1;
        const related = relatedDirections.get(answer);
        if (related && Object.prototype.hasOwnProperty.call(scores, related)) {
          scores[related] += 1;
        }
      }
    });

    const testWeights = {
      personality: { people: 1.2, organize: 1.1, analysis: 0.8 },
      logic: { analysis: 1.5, technology: 1.2, organize: 0.8 },
      creativity: { creative: 1.6, people: 0.7, technology: 0.6 },
      it: { technology: 1.7, analysis: 1.3, practical: 0.7 },
      medicine: { people: 1.5, analysis: 1.2, practical: 0.7 },
      business: { organize: 1.6, people: 1.1, analysis: 0.9 },
      communication: { people: 1.7, organize: 1.0, creative: 0.6 },
      leadership: { organize: 1.7, people: 1.2, analysis: 0.7 },
      "career-fit": { technology: 1.1, analysis: 1.1, people: 1.1, creative: 1.1, organize: 1.1, practical: 1.1 }
    };
    const weights = testWeights[quizState.type];
    if (weights) {
      Object.entries(weights).forEach(([key, weight]) => {
        if (Object.prototype.hasOwnProperty.call(scores, key)) scores[key] *= weight;
      });
    }

    const rankedDirections = Object.entries(scores)
      .map(([key, score]) => ({ key, score }))
      .sort((first, second) => second.score - first.score);

    const labels = {
      career: "Қызығушылық тесті",
      strengths: "Қабілет тесті",
      "work-style": "Жұмыс стилі тесті",
      personality: "Тұлғалық ерекшеліктер тесті",
      logic: "Логикалық ойлау тесті",
      creativity: "Шығармашылық қабілет тесті",
      it: "IT бейімділік тесті",
      medicine: "Медицина бейімділік тесті",
      business: "Бизнес және басқару тесті",
      communication: "Коммуникациялық дағдылар тесті",
      leadership: "Көшбасшылық тесті",
      "career-fit": "Кәсіби бағытты анықтау тесті"
    };
    const directions = rankedDirections.map(({ key, score }) => ({
        key,
        title: careerDirections[key].title,
        score,
        total: quizState.questions.length,
        percent: Math.max(0, Math.min(100, Math.round(score / quizState.questions.length * 100)))
      }));
    const recommendations = rankedDirections.filter(({ score }) => score > 0).slice(0, 5);

    resultText.replaceChildren();
    const intro = document.createElement("p");
    intro.textContent = "Әр жауап негізгі бағытына және оған жақын бір бағытқа 1 ұпайдан береді. Ұпайы жоғары бірнеше бағыт жауаптарыңда жиірек кездескенін көрсетеді; бұл диагноз не нақты мамандық таңдауы емес.";
    resultText.append(intro);

    const scoreList = document.createElement("ul");
    scoreList.className = "score-list";
    directions.forEach((direction) => {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = `${direction.title}: ${direction.score}/${direction.total}`;
      const track = document.createElement("span");
      track.className = "score-track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", `${direction.title} ұпайы`);
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", String(direction.total));
      track.setAttribute("aria-valuenow", String(direction.score));
      const fill = document.createElement("span");
      fill.className = "score-fill";
      fill.style.width = `${direction.percent}%`;
      track.append(fill);
      item.append(label, track);
      scoreList.append(item);
    });
    resultText.append(scoreList);

    const skillScores = {
      "Қарым-қатынас": scores.people,
      "Логикалық ойлау": scores.analysis + scores.technology,
      "Шығармашылық": scores.creative,
      "Көшбасшылық": scores.organize,
      "Техникалық қабілет": scores.technology + scores.practical
    };
    const chart = document.createElement("div");
    chart.className = "ability-chart";
    const chartTitle = document.createElement("h4");
    chartTitle.textContent = "Негізгі қабілеттер профилі";
    chart.append(chartTitle);
    Object.entries(skillScores).forEach(([title, score]) => {
      const max = quizState.questions.length * 2;
      const percent = Math.max(8, Math.min(100, Math.round(score / max * 100)));
      const row = document.createElement("div");
      row.className = "ability-row";
      row.innerHTML = `<span>${title}</span><div class="ability-track" role="progressbar" aria-label="${title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div><strong>${percent}%</strong>`;
      chart.append(row);
    });
    resultText.append(chart);

    const recommendationHeading = document.createElement("h4");
    recommendationHeading.textContent = "Сенің жауаптарыңа негізделген топ бағыттар";
    const recommendationList = document.createElement("ul");
    recommendations.forEach(({ key, score }) => {
      const item = document.createElement("li");
      const summary = document.createElement("p");
      summary.textContent =
        `${careerDirections[key].title} (${score}/${quizState.questions.length}) — ` +
        `${careerDirections[key].description}.`;
      const professionLinks = document.createElement("ul");
      careersForDirection[key]
        .map((professionTitle) =>
          professionComparisons.find((profession) => profession.title === professionTitle)
        )
        .filter(Boolean)
        .forEach((profession) => {
          const professionItem = document.createElement("li");
          const link = document.createElement("a");
          link.className = "text-link";
          link.href = `profession.html?id=${encodeURIComponent(profession.id)}`;
          link.textContent = `${profession.title} туралы оқу →`;
          professionItem.append(link);
          professionLinks.append(professionItem);
        });
      item.append(summary, professionLinks);
      recommendationList.append(item);
    });
    resultText.append(recommendationHeading, recommendationList);

    const professionHeading = document.createElement("h4");
    professionHeading.textContent = "Ең сәйкес 5 мамандық";
    const professionList = document.createElement("div");
    professionList.className = "recommended-professions";
    const uniqueProfessions = [];
    recommendations.forEach(({ key }) => {
      (careersForDirection[key] || []).forEach((title) => {
        const profession = professionComparisons.find((item) => item.title === title);
        if (profession && !uniqueProfessions.some((item) => item.id === profession.id)) {
          uniqueProfessions.push(profession);
        }
      });
    });
    uniqueProfessions.slice(0, 5).forEach((profession) => {
      const note = professionNotes[profession.title];
      const card = document.createElement("article");
      card.className = "recommended-profession";
      const heading = document.createElement("h5");
      const link = document.createElement("a");
      link.href = `profession.html?id=${encodeURIComponent(profession.id)}`;
      link.textContent = profession.title;
      heading.append(link);
      const reason = document.createElement("p");
      reason.textContent = `${profession.title} таңдауларыңдағы ${profession.direction.toLocaleLowerCase("kk-KZ")} бағытымен және көрсетілген дағдылармен сәйкес келеді.`;
      const subjects = document.createElement("p");
      subjects.innerHTML = `<strong>Зерттейтін пәндер:</strong> ${profession.details.subjects}`;
      const skills = document.createElement("p");
      skills.innerHTML = `<strong>Дамыту дағдылары:</strong> ${note?.skills || profession.details.skills}`;
      const institutions = document.createElement("p");
      institutions.innerHTML = "<strong>Оқу жолы:</strong> Нақты бағдарламаны Л.Н. Гумилев атындағы ЕҰУ, Әл-Фараби атындағы ҚазҰУ немесе сәйкес мамандық бойынша салалық университет/колледждің ресми сайтынан тексер.";
      card.append(heading, reason, subjects, skills, institutions);
      professionList.append(card);
    });
    resultText.append(professionHeading, professionList);

    const nextStep = document.createElement("p");
    nextStep.textContent =
      "Ұпай тең болса, екі не бірнеше бағытты қатар қара. Ақпаратты оқып, шағын тапсырма жасап немесе осы саладағы адаммен сөйлесіп көр.";
    resultText.append(nextStep);

    const history = readLocalArray("mamanbol_results_v1");
    history.unshift({
      version: 1,
      id: createId(),
      type: quizState.type,
      label: labels[quizState.type] || "Мамандық тесті",
      answers: quizState.answers.slice(),
      scores: directions,
      recommendations: recommendations.map(({ key, score }) => ({
        key,
        title: careerDirections[key].title,
        score
      })),
      createdAt: new Date().toISOString()
    });
    writeLocalArray("mamanbol_results_v1", history.slice(0, 20));
    syncApi("POST", "/api/tests", { result: history[0] });
    writeLocalArray(QUIZ_DRAFT_KEY, []);
    syncResumeButton();
    preparePlanFromResult(directions);
    renderProfileData();

    title.textContent = "Тест нәтижесі";
    progress.textContent = `${quizState.questions.length} / ${quizState.questions.length} сұрақ`;
    form.hidden = true;
    resultPanel.hidden = false;
  }

  const careersForDirection = {
    people: ["Мұғалім", "Дәрігер", "Жоба үйлестіруші"],
    creative: ["Графикалық дизайнер", "Иллюстратор", "Контент жасаушы", "Медиа маман"],
    technology: ["Бағдарламашы", "UX/UI дизайнер", "Деректер талдаушы", "Робототехника инженері"],
    analysis: ["Деректер талдаушы", "Ғылыми қызметкер", "Зертханашы", "Қаржы маманы"],
    organize: ["Жоба үйлестіруші", "Маркетолог", "Қаржы маманы"],
    practical: ["Құрылыс инженері", "Робототехника инженері", "Энергетик"]
  };
}

const faqCategories = [
  {
    key: "account",
    title: "Аккаунт",
    questions: [
      {
        question: "Тіркелу мен кіру қазір жұмыс істей ме?",
        answer: "Жоқ. Терезелер — интерфейс демосы. Нақты аккаунт ашу, кіру және email растау үшін серверге қосылу қажет."
      },
      {
        question: "Email-ды қалай растап, хатты қайта сұраймын?",
        answer: "Сервер қосылғанда хаттағы сілтемені ашып растауға болады; кіру терезесінде email енгізіп, «Растау хатын қайта жіберу» батырмасын бас. Қазір хат жіберу және растау сервері жоқ."
      },
      {
        question: "Профильді қалай өзгертуге немесе деректерді өшіруге болады?",
        answer: "Профиль бетінде атың мен қызығушылықтарыңды өзгерте аласың. «Осы браузердегі деректерді өшіру» батырмасы профиль, тест нәтижелері, аяқталмаған тест пен жоспарды өшіреді."
      },
      {
        question: "Құпиясөзді ұмытсам не істеймін?",
        answer: "Кіру терезесіндегі «Құпиясөзді ұмыттыңыз ба?» сілтеміне email енгіз. Қазір қалпына келтіру сервері қосылмағандықтан хат жіберілмейді."
      }
    ]
  },
  {
    key: "tests",
    title: "Тесттер",
    questions: [
      {
        question: "Әр тестте неше сұрақ бар және ұпай қалай есептеледі?",
        answer: "Әр тестте 10 сұрақ бар. Әр таңдаған жауабың негізгі және жақын бір бағытқа 1 ұпайдан береді. Жолақтағы сан — сол бағыт алған ұпайдың 10 сұрақпен салыстырғандағы көрінісі."
      },
      {
        question: "Нәтиже бір мамандықты нақты таңдап бере ме?",
        answer: "Жоқ. Нәтиже — өзің таңдаған жауаптардың қысқаша көрінісі ғана. Ұпайы жоғары бірнеше бағытты салыстырып, ресми оқу және кәсіп деректерін бөлек тексер."
      },
      {
        question: "Тестті кейін қалай жалғастырамын?",
        answer: "«Кейін жалғастыру» батырмасын бас. Жауаптар осы браузерде ғана қалады; тест бетіне қайтып, «Жалғастыру» батырмасын таңда."
      }
    ]
  },
  {
    key: "career",
    title: "Мамандық таңдау",
    questions: [
      {
        question: "Ұпайы тең бірнеше бағыт шықса қайсысын таңдаймын?",
        answer: "Біреуін міндетті түрде таңдаудың қажеті жоқ. Екі бағыт туралы оқып, шағын тапсырма жасап немесе сол салада оқитын адамнан күнделікті жұмысы жайлы сұрап көр."
      },
      {
        question: "Тест нәтижесі қабілетімді немесе болашағымды болжай ма?",
        answer: "Жоқ. Бұл өзін-өзі бағалауға арналған демо; ол диагноз, кәсіби кеңес не кепілдік емес. Қызығушылық уақыт өте өзгеруі мүмкін."
      },
      {
        question: "Оқу орнының талабы мен жалақыны қайдан тексеремін?",
        answer: "Оқу орнының немесе салалық ұйымның ресми дереккөзін тексер. MamanBol-тегі жалпы сипаттама қабылдау талаптарын не жалақыны растамайды."
      }
    ]
  },
  {
    key: "payments",
    title: "Жазылым және төлем",
    questions: [
      {
        question: "MamanBol Plus жазылымын сатып алуға бола ма?",
        answer: "Нақты провайдер қосылмағанша төлем жасалмайды. Тарифпен тест checkout және төлем тарихы ашылады, бірақ Premium тек расталған payment webhook немесе ақылы provider нәтижесі арқылы ашылады."
      },
      {
        question: "Карта дерегін енгізу керек пе?",
        answer: "Жоқ. Бұл сайтта төлем формасы жоқ. Карта нөмірін немесе төлем дерегін еш жерге енгізбе."
      },
      {
        question: "Нақты төлем іске қосу үшін не қажет?",
        answer: "Сервер, дерекқор, төлем провайдері және сәтті/сәтсіз төлемді серверден тексеру қажет. Құпия кілттерді браузерге салуға болмайды."
      }
    ]
  },
  {
    key: "security",
    title: "Қауіпсіздік",
    questions: [
      {
        question: "Тест нәтижесі мен профиль қайда сақталады?",
        answer: "Аккаунтқа кірген болса, профиль және тест нәтижесі SQLite серверінде де сақталады. Тіркелмеген болса дерек осы браузердің localStorage қоймасында ғана қалады."
      },
      {
        question: "Құпиясөз браузерде сақтала ма?",
        answer: "Жоқ. Құпиясөз браузер қоймасында сақталмайды. Серверде bcrypt хэшін сақтайды және сессия cookie арқылы беріледі."
      },
      {
        question: "Қалпына келтіру хаты қалай қауіпсіз жіберілуі керек?",
        answer: "Сервер кездейсоқ бір реттік токен жасап, тек хэшін шектеулі 30 минутқа сақтайды. Токен қолданылғанда не уақыты біткенде жарамсыз болады. Өндірісте хатты транзакциялық email қызметі жіберу керек; қазір тест режимінде хэшті сервер сақтайды."
      }
    ]
  }
];

function setupFaq() {
  const search = document.getElementById("faqSearch");
  const categorySelect = document.getElementById("faqCategory");
  const list = document.getElementById("faqList");
  const status = document.getElementById("faqStatus");
  const empty = document.getElementById("faqEmpty");
  if (!search || !categorySelect || !list || !status || !empty) return;

  const detailsItems = [];
  faqCategories.forEach((category) => {
    const group = document.createElement("section");
    group.className = "faq-group";
    group.dataset.faqGroup = category.key;
    group.append(createTextElement("h3", category.title));
    const groupList = document.createElement("div");
    groupList.className = "faq-list";

    category.questions.forEach(({ question, answer }) => {
      const details = document.createElement("details");
      details.dataset.faqCategory = category.key;
      const summary = createTextElement("summary", question);
      const answerPanel = document.createElement("div");
      answerPanel.className = "faq-answer";
      answerPanel.append(createTextElement("p", answer));

      const feedback = document.createElement("div");
      feedback.className = "faq-helpfulness";
      feedback.append(createTextElement("span", "Бұл жауап көмектесті ме?"));
      [["yes", "Иә"], ["no", "Жоқ"]].forEach(([value, label]) => {
        const button = createTextElement("button", label);
        button.type = "button";
        button.dataset.faqFeedback = value;
        button.setAttribute("aria-pressed", "false");
        feedback.append(button);
      });
      const feedbackMessage = createTextElement("span", "");
      feedbackMessage.className = "faq-feedback-message";
      feedbackMessage.setAttribute("aria-live", "polite");
      feedback.append(feedbackMessage);

      answerPanel.append(feedback);
      details.append(summary, answerPanel);
      groupList.append(details);
      detailsItems.push({ details, group, searchableText: `${question} ${answer}`.toLocaleLowerCase("kk-KZ") });
    });

    group.append(groupList);
    list.append(group);
  });

  function filterFaq() {
    const query = search.value.trim().toLocaleLowerCase("kk-KZ");
    const category = categorySelect.value;
    let visibleCount = 0;

    detailsItems.forEach(({ details, group, searchableText }) => {
      const visible =
        (!category || details.dataset.faqCategory === category) &&
        (!query || searchableText.includes(query));
      details.hidden = !visible;
      if (!visible) details.open = false;
      if (visible) visibleCount += 1;
    });
    faqCategories.forEach((item) => {
      const group = list.querySelector(`[data-faq-group="${item.key}"]`);
      group.hidden = !detailsItems.some(
        (entry) => entry.group === group && !entry.details.hidden
      );
    });

    status.textContent = `${visibleCount} сұрақ көрсетілді.`;
    empty.hidden = visibleCount > 0;
  }

  search.addEventListener("input", filterFaq);
  categorySelect.addEventListener("change", filterFaq);
  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-faq-feedback]");
    if (!button) return;

    const feedback = button.closest(".faq-helpfulness");
    feedback.querySelectorAll("[data-faq-feedback]").forEach((choice) => {
      choice.setAttribute("aria-pressed", String(choice === button));
    });
    feedback.querySelector(".faq-feedback-message").textContent =
      "Рақмет! Белгі осы ашық бетте ғана қалады, серверге жіберілмейді.";
  });

  filterFaq();
}

const PROFILE_STORAGE_KEY = "mamanbol_profile_v1";
const FAVORITES_STORAGE_KEY = "mamanbol_saved_careers_v1";
const INTEREST_MAP_KEY = "mamanbol_interest_map_v1";
const CAREER_COMPARISON_KEY = "mamanbol_career_comparison_v1";
const DEVELOPMENT_PLAN_KEY = "mamanbol_development_plan_v1";
const TRIAL_PROGRESS_KEY = "mamanbol_trial_progress_v1";
let selectedProfessionIds = [];
let refreshCareerComparison = null;
let refreshInterestMap = null;

function readLocalArray(key) {
  try {
    const stored = localStorage.getItem(key);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalArray(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    return true;
  } catch {
    showToast("Браузерде сақтау мүмкін болмады. Құрылғыдағы бос орынды тексер.", "error");
    return false;
  }
}

function setupJourneyFeatures() {
  setupInterestMap();
  setupCareerComparison();
  setupCareerTrials();
  setupDevelopmentPlan();
}

const interestDirectionWeights = {
  math: { technology: 1, analysis: 2 },
  biology: { people: 1, analysis: 1, practical: 1 },
  languages: { people: 1, creative: 1 },
  informatics: { technology: 2, analysis: 1 },
  arts: { creative: 2 },
  society: { people: 1, analysis: 1, organize: 1 },
  helping: { people: 2 },
  making: { technology: 1, practical: 2 },
  creating: { creative: 2 },
  planning: { organize: 2, analysis: 1 },
  investigating: { analysis: 2, technology: 1 }
};

function setupInterestMap() {
  const form = document.getElementById("interestMapForm");
  const output = document.getElementById("interestMapResults");
  if (!form || !output) return;

  const saved = readLocalArray(INTEREST_MAP_KEY);
  form.querySelectorAll('input[name="interest"]').forEach((input) => {
    input.checked = saved.includes(input.value);
  });
  renderInterestMap(saved);
  refreshInterestMap = renderInterestMap;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const selected = [...form.querySelectorAll('input[name="interest"]:checked')]
      .map((input) => input.value);
    if (writeLocalArray(INTEREST_MAP_KEY, selected)) {
      renderInterestMap(selected);
      renderProfileData();
    }
  });

  function renderInterestMap(selected) {
    output.replaceChildren();
    if (!selected.length) {
      output.append(createTextElement("p", "Карта жасау үшін қызықтыратын пәндер мен істерді таңда."));
      return;
    }
    const scores = {};
    selected.forEach((interest) => {
      Object.entries(interestDirectionWeights[interest] || {}).forEach(([direction, score]) => {
        scores[direction] = (scores[direction] || 0) + score;
      });
    });
    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    ranked.forEach(([key]) => {
      const direction = careerDirections[key];
      const card = document.createElement("article");
      card.className = "interest-result-card";
      card.append(createTextElement("h3", direction.title));
      card.append(createTextElement("p", direction.description));
      card.append(createTextElement(
        "p",
        `Зерттеуге болатын мамандықтар: ${careersForInterestDirection[key].join(", ")}.`
      ));
      output.append(card);
    });
    output.append(createTextElement(
      "p",
      "Бұл байланыстар тек өзіңді зерттеуге арналған. Қызығушылықтарың уақыт өте өзгеруі мүмкін."
    ));
  }
}

const careersForInterestDirection = {
  people: ["мұғалім", "психолог", "әлеуметтік сала маманы"],
  creative: ["графикалық дизайнер", "иллюстратор", "медиа маманы"],
  technology: ["бағдарламашы", "инженер", "деректер талдаушы"],
  organize: ["жоба үйлестіруші", "қаржы маманы", "маркетолог"]
};

function setupCareerComparison() {
  const select = document.getElementById("compareCareerSelect");
  const addButton = document.getElementById("addCompareCareer");
  const saveButton = document.getElementById("saveComparison");
  if (!select || !addButton || !saveButton) return;

  professionComparisons.forEach((profession) => {
    const option = document.createElement("option");
    option.value = profession.id;
    option.textContent = `${profession.title} · ${profession.direction}`;
    select.append(option);
  });
  const saved = readLocalArray(CAREER_COMPARISON_KEY);
  const savedProfessionIds = Array.isArray(saved[0]) ? saved[0] : saved;
  selectedProfessionIds = savedProfessionIds.filter((id) => getComparedProfession(id));
  renderComparison();

  addButton.addEventListener("click", () => {
    const key = select.value;
    if (!getComparedProfession(key)) {
      showToast("Алдымен мамандық таңда.", "error");
      return;
    }
    if (selectedProfessionIds.includes(key)) {
      showToast("Бұл мамандық салыстыруға қосылған.");
      return;
    }
    if (selectedProfessionIds.length >= 4) {
      showToast("Бір салыстыруға ең көбі 4 мамандық қосуға болады.", "error");
      return;
    }
    selectedProfessionIds.push(key);
    renderComparison();
  });

  saveButton.addEventListener("click", () => {
    if (selectedProfessionIds.length < 2) {
      showToast("Сақтау үшін кемінде екі мамандықты салыстыр.", "error");
      return;
    }
    if (writeLocalArray(CAREER_COMPARISON_KEY, [[...selectedProfessionIds]])) {
      renderProfileData();
      showToast("Салыстыру профиліңе сақталды.");
    }
  });

  function renderComparison() {
    const container = document.getElementById("careerComparison");
    container.replaceChildren();
    saveButton.disabled = selectedProfessionIds.length < 2;
    if (!selectedProfessionIds.length) {
      container.append(createTextElement("p", "Мамандықтарды таңдағаннан кейін салыстыру кестесі осында көрінеді."));
      return;
    }

    const table = document.createElement("table");
    table.className = "comparison-table";
    table.append(createTextElement("caption", "Мамандық бағыттарын салыстыру"));
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.append(createTextElement("th", "Салыстыру өлшемі"));
    selectedProfessionIds.forEach((id) => {
      const profession = getComparedProfession(id);
      const header = document.createElement("th");
      header.scope = "col";
      header.append(
        createTextElement("span", profession.title),
        createTextElement("small", profession.direction)
      );
      const detailsLink = document.createElement("a");
      detailsLink.className = "text-link comparison-details-link";
      detailsLink.href = `profession.html?id=${encodeURIComponent(id)}`;
      detailsLink.textContent = "Толық ақпарат →";
      header.append(detailsLink);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button";
      remove.textContent = "Алып тастау";
      remove.setAttribute("aria-label", `${profession.title} мамандығын салыстырудан алып тастау`);
      remove.addEventListener("click", () => {
        selectedProfessionIds = selectedProfessionIds.filter((item) => item !== id);
        renderComparison();
      });
      header.append(remove);
      headerRow.append(header);
    });
    head.append(headerRow);
    table.append(head);

    const rows = [
      ["Негізгі міндеттер", "duties"],
      ["Пайдалы дағдылар", "skills"],
      ["Мектеп пәндері", "subjects"],
      ["Оқу нұсқаларын зерттеу", "learning"]
    ];
    const body = document.createElement("tbody");
    rows.forEach(([label, property]) => {
      const row = document.createElement("tr");
      const rowHeader = createTextElement("th", label);
      rowHeader.scope = "row";
      row.append(rowHeader);
      selectedProfessionIds.forEach((id) => {
        const profession = getComparedProfession(id);
        const specific = professionNotes[profession.title];
        const text = specific && specific[property]
          ? specific[property]
          : profession.details[property];
        row.append(createTextElement("td", text));
      });
      body.append(row);
    });
    table.append(body);
    container.append(table);
  }
  refreshCareerComparison = renderComparison;
}

const careerPracticeData = {
  people: {
    title: "Түсіндіруші",
    skills: "Тыңдау, ақпаратты реттеу және түсінікті тілмен жеткізу дағдыларын жаттықтырады.",
    professions: "мұғалім, психолог, әлеуметтік сала маманы",
    reflection: "Түсіндірудің қай бөлігі оңай болды, ал қай бөлігін қайта жасағың келеді?"
  },
  creative: {
    title: "Идея жасаушы",
    skills: "Идея ойлау, аудиторияны ескеру және ойды көрнекі не мәтін түрінде жеткізуге мүмкіндік береді.",
    professions: "графикалық дизайнер, иллюстратор, медиа маманы",
    reflection: "Кімге арнағаныңды ойлау идеяңа қалай әсер етті?"
  },
  technology: {
    title: "Зерттеуші",
  skills: "Сұрақ қою, ықтимал себептерді тізу және оларды қауіпсіз тексеру жолын ойластыруға мүмкіндік береді.",
    professions: "бағдарламашы, инженер, зертханашы",
    reflection: "Қай себебін тексеруге болатыны анық болды? Қандай ақпарат жетіспеді?"
  },
  analysis: {
  title: "Деректерді зерттеуші",
  skills: "Ақпаратты салыстыру, заңдылықты байқау және тұжырымды дәлелмен тексеруге көмектеседі.",
  professions: "зерттеуші, деректер талдаушы, зертханашы",
  reflection: "Қандай дерек сенің ойыңды өзгертті?"
  },
  organize: {
    title: "Ұйымдастырушы",
    skills: "Жоспарлау, қадамдарды реттеу және ресурстарды алдын ала ойластыруды жаттықтырады.",
    professions: "жоба үйлестіруші, мұғалім, іс-шара ұйымдастырушысы",
    reflection: "Жоспардың қай қадамына басқа адамның көмегі не рұқсаты керек?"
  },
  practical: {
  title: "Құрастырушы",
  skills: "Қауіпсіз құрал таңдау, нұсқаулықты орындау және дайын жұмысты тексеруге мүмкіндік береді.",
  professions: "техник, аспаз, электрик",
  reflection: "Қай әрекетті өзің орындадың, ал қайсысына көмек керек болды?"
  }
};

function setupCareerTrials() {
  const output = document.getElementById("trialReflection");
  if (!output) return;
  document.querySelectorAll("[data-trial]").forEach((button) => {
    const trialTitle = careerPracticeData[button.dataset.trial]?.title;
    if (trialTitle) button.setAttribute("aria-label", `${trialTitle} тапсырмасын бастау`);
    button.addEventListener("click", () => {
      const trial = careerPracticeData[button.dataset.trial];
      if (!trial) return;
      const completed = readLocalArray(TRIAL_PROGRESS_KEY);
      const isComplete = completed.includes(button.dataset.trial);
      output.hidden = false;
      output.replaceChildren(
        createTextElement("h3", `${trial.title}: тапсырмадан кейін ойлан`),
        createTextElement("p", trial.skills),
        createTextElement("p", `Байланысты болуы мүмкін мамандықтар: ${trial.professions}.`),
        createTextElement("p", trial.reflection),
        createTextElement("p", "Бұл бір реттік танысу тапсырмасы; ол сенің қабілетің немесе мамандық таңдауың туралы қорытынды жасамайды.")
      );
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button button-outline";
      toggle.textContent = isComplete ? "Тапсырма орындалды ✓ (белгіні алу)" : "Орындалды деп белгілеу";
      toggle.setAttribute("aria-pressed", String(isComplete));
      toggle.addEventListener("click", () => {
        const current = readLocalArray(TRIAL_PROGRESS_KEY);
        const updated = current.includes(button.dataset.trial)
          ? current.filter((key) => key !== button.dataset.trial)
          : [...current, button.dataset.trial];
        writeLocalArray(TRIAL_PROGRESS_KEY, updated);
        renderJourneyProgress();
        toggle.textContent = updated.includes(button.dataset.trial)
          ? "Тапсырма орындалды ✓ (белгіні алу)"
          : "Орындалды деп белгілеу";
        toggle.setAttribute("aria-pressed", String(updated.includes(button.dataset.trial)));
      });
      output.append(toggle);
      output.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });
}

function setupDevelopmentPlan() {
  const directionSelect = document.getElementById("planDirection");
  const weeksSelect = document.getElementById("planWeeks");
  const generateButton = document.getElementById("generatePlan");
  const addForm = document.getElementById("addPlanStepForm");
  if (!directionSelect || !weeksSelect || !generateButton || !addForm) return;

  const existing = readDevelopmentPlan();
  if (existing) {
    directionSelect.value = existing.direction || "";
    weeksSelect.value = String(existing.weeks || 2);
    renderDevelopmentPlan();
  }

  generateButton.addEventListener("click", () => {
    const weeks = Number(weeksSelect.value) === 4 ? 4 : 2;
    const direction = directionSelect.value || "";
    writeDevelopmentPlan(createDefaultPlan(weeks, direction));
    renderDevelopmentPlan();
  });

  addForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const field = document.getElementById("customPlanStep");
    const title = field.value.trim();
    if (!title) return;
    const plan = readDevelopmentPlan() || createDefaultPlan(
      Number(weeksSelect.value) === 4 ? 4 : 2,
      directionSelect.value || ""
    );
    plan.steps.push({
      id: createId(),
      week: plan.weeks,
      title,
      detail: "Өзің қосқан қадам.",
      done: false
    });
    writeDevelopmentPlan(plan);
    field.value = "";
    renderDevelopmentPlan();
  });

  renderJourneyProgress();
}

function readDevelopmentPlan() {
  try {
    const plan = JSON.parse(localStorage.getItem(DEVELOPMENT_PLAN_KEY) || "null");
    return plan && Array.isArray(plan.steps) ? plan : null;
  } catch {
    return null;
  }
}

function writeDevelopmentPlan(plan) {
  try {
    localStorage.setItem(DEVELOPMENT_PLAN_KEY, JSON.stringify(plan));
    syncApi("PUT", "/api/plan", { plan });
    return true;
  } catch {
    showToast("Жоспарды сақтау мүмкін болмады.", "error");
    return false;
  }
}

function createDefaultPlan(weeks, direction) {
  const directionTitle = direction && careerDirections[direction]
    ? careerDirections[direction].title
    : "қызықтыратын бағыт";
  const practiceKey = careerPracticeData[direction] ? direction : "";
  const practiceTitle = practiceKey
    ? careerPracticeData[practiceKey].title
    : "өз таңдауыңдағы";
  const tasks = [
    ["1-сабақ: мамандықты зерттеу", "Сабақты оқып, осы саладағы күнделікті үш міндетті жаз.", 1, "lesson-1"],
    ["Өзіңе зерттеу сұрақтарын қой", `${directionTitle} туралы: «Күнделікті қандай міндеттер бар? Маған не қызық?» деген сұрақтарға жауап ізде.`, 1],
    [`${practiceTitle} шағын проба`, "Тапсырманы орындап, қай бөлігі қызық болғанын ойлан.", 2],
    ["Екі бағытты салыстыр", "Салыстыру кестесіне екі бағыт қосып, міндеттері мен пайдалы пәндерін қара.", 2],
    ["Оқу жолы туралы ақпарат ізде", "Оқу орнының ресми сайтынан бағдарламаны қарап, түсініксіз жерлерін белгіле.", 3],
    ["Жаңа сұрақпен сөйлесіп көр", "Сенетін ересек адамнан немесе сала маманынан күнделікті жұмыс туралы сұра.", 3],
    ["Екінші шағын тәжірибе", "Басқа бағыттағы практикалық тапсырманы таңдап орында.", 4],
    ["Жоспарыңды қорытындыла", "Нені білдің, не қызық болды, нені әрі қарай зерттегің келеді — үш ой жаз.", 4]
  ];
  const count = weeks * 2;
  return {
    weeks,
    direction,
    steps: tasks.slice(0, count).map(([title, detail, week, lessonId]) => ({
      id: createId(),
      week: Math.min(week, weeks),
      title,
      detail,
      done: false,
      lessonId: lessonId || ""
    }))
  };
}

function preparePlanFromResult(directions) {
  const top = directions[0];
  if (!top) return;
  const planDirection = careerDirections[top.key] ? top.key : "";
  const directionSelect = document.getElementById("planDirection");
  const weeksSelect = document.getElementById("planWeeks");
  if (directionSelect) directionSelect.value = planDirection;
  if (!readDevelopmentPlan()) {
    writeDevelopmentPlan(createDefaultPlan(
      Number(weeksSelect && weeksSelect.value) === 4 ? 4 : 2,
      planDirection
    ));
  }
  renderDevelopmentPlan();
}

function renderDevelopmentPlan() {
  const list = document.getElementById("developmentPlanList");
  if (!list) return;
  const plan = readDevelopmentPlan();
  list.replaceChildren();
  if (!plan || !plan.steps.length) {
    list.append(createTextElement("p", "Жоспарды тест нәтижесінен кейін құрастыр немесе өзіңе алғашқы қадамды қос."));
    renderJourneyProgress();
    return;
  }
  const weeks = Number(plan.weeks) === 4 ? 4 : 2;
  for (let week = 1; week <= weeks; week += 1) {
    const group = document.createElement("section");
    group.className = "plan-week";
    group.append(createTextElement("h3", `${week}-апта`));
    plan.steps.filter((step) => Number(step.week) === week).forEach((step) => {
      const item = document.createElement("article");
      item.className = "plan-step";
      const label = document.createElement("label");
      label.className = "plan-step-check";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(step.done);
      checkbox.setAttribute("aria-label", `${step.title} — орындалды деп белгілеу`);
      checkbox.addEventListener("change", () => {
        step.done = checkbox.checked;
        writeDevelopmentPlan(plan);
        renderJourneyProgress();
        item.classList.toggle("is-complete", step.done);
      });
      label.append(checkbox, createTextElement("span", "Орындалды"));
      const titleInput = document.createElement("input");
      titleInput.type = "text";
      titleInput.maxLength = 160;
      titleInput.value = step.title;
      titleInput.setAttribute("aria-label", `Қадамды өзгерту: ${step.title}`);
      titleInput.addEventListener("change", () => {
        step.title = titleInput.value.trim() || step.title;
        writeDevelopmentPlan(plan);
        titleInput.value = step.title;
      });
      item.classList.toggle("is-complete", Boolean(step.done));
      item.append(label, titleInput, createTextElement("p", step.detail));
      if (step.lessonId) {
        const lessonButton = document.createElement("button");
        lessonButton.type = "button";
        lessonButton.className = "text-button";
        lessonButton.textContent = "Сабақты ашу";
        lessonButton.addEventListener("click", () => {
          document.querySelector(`.lesson-card a[href="#${step.lessonId}"]`)?.click();
        });
        item.append(lessonButton);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button";
      remove.textContent = "Қадамды өшіру";
      remove.setAttribute("aria-label", `"${step.title}" қадамын өшіру`);
      remove.addEventListener("click", () => {
        plan.steps = plan.steps.filter((entry) => entry.id !== step.id);
        writeDevelopmentPlan(plan);
        renderDevelopmentPlan();
      });
      item.append(remove);
      group.append(item);
    });
    list.append(group);
  }
  renderJourneyProgress();
}

function renderJourneyProgress() {
  const output = document.getElementById("planProgress");
  if (!output) return;
  const plan = readDevelopmentPlan();
  const completedSteps = plan ? plan.steps.filter((step) => step.done).length : 0;
  const completedLessons = readLocalArray("mamanbol_completed_lessons_v1").length;
  const completedTrials = readLocalArray(TRIAL_PROGRESS_KEY).length;
  const total = completedSteps + completedLessons + completedTrials;
  const badges = [];
  if (total >= 1) badges.push("Алғашқы қадам");
  if (total >= 3) badges.push("Зерттеуші");
  if (total >= 5) badges.push("Тәжірибе жинаушы");
  output.replaceChildren(
    createTextElement("p", `Жеке ілгерілеу: ${completedSteps} жоспар қадамы, ${completedLessons} сабақ, ${completedTrials} тәжірибе орындалды.`),
    createTextElement("p", badges.length ? `Белгілер: ${badges.join(" · ")}` : "Алғашқы қадамыңды белгілегенде жеке жетістік ашылады.")
  );
}

function setupProfile() {
  const dialog = document.getElementById("profileDialog");
  const form = document.getElementById("profileForm");
  if (!form) return;

  if (dialog) {
    document.querySelectorAll("[data-open-profile]").forEach((button) => {
      button.addEventListener("click", (event) => {
        if (button.tagName === "A") event.preventDefault();
        loadProfileForm();
        renderProfileData();
        openDialog(dialog);
      });
    });

    dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => closeDialog(dialog));
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const profile = {
      name: String(data.get("name") || "").trim(),
      grade: String(data.get("grade") || ""),
      interests: String(data.get("interests") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      avatarUrl: String(data.get("avatarUrl") || "").trim()
    };

    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      setFormMessage(document.getElementById("profileMessage"), "Профиль осы құрылғыда сақталды.");
      syncApi("PUT", "/api/profile", profile).then((result) => {
        if (result) setFormMessage(document.getElementById("profileMessage"), "Профиль аккаунтпен синхрондалды.");
      });
    } catch {
      setFormMessage(document.getElementById("profileMessage"), "Сақтау мүмкін болмады.", true);
    }
  });

  document.getElementById("clearProfileData")?.addEventListener("click", () => {
    try {
      [
        PROFILE_STORAGE_KEY,
        "mamanbol_results_v1",
        QUIZ_DRAFT_KEY,
        FAVORITES_STORAGE_KEY,
        "mamanbol_completed_lessons_v1",
        REVIEW_STORAGE_KEY,
        INTEREST_MAP_KEY,
        CAREER_COMPARISON_KEY,
        DEVELOPMENT_PLAN_KEY,
        TRIAL_PROGRESS_KEY
      ].forEach((key) => localStorage.removeItem(key));
      refreshQuizResumeButton?.();
      form.reset();
      document.getElementById("interestMapForm")?.reset();
      selectedProfessionIds = [];
      refreshCareerComparison?.();
      refreshInterestMap?.([]);
      renderDevelopmentPlan();
      renderJourneyProgress();
      renderProfileData();
      document.querySelectorAll(".review-card[data-review-id]").forEach((card) => card.remove());
      setFormMessage(document.getElementById("profileMessage"), "Осы құрылғыдағы деректер өшірілді.");
      renderAdminPanel();
    } catch {
      setFormMessage(document.getElementById("profileMessage"), "Деректерді өшіру мүмкін болмады.", true);
    }
  });

  loadProfileForm();
  renderProfileData();
  setupPasswordChange();
  loadServerProfile();
  setupAccountActions();
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function setupAccountActions() {
  document.getElementById("logoutAccountButton")?.addEventListener("click", async () => {
    try {
      await postJson("/api/auth/logout", {});
      showToast("Аккаунттан шықтыңыз.");
      window.location.reload();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.getElementById("deleteAccountButton")?.addEventListener("click", async () => {
    if (!window.confirm("Аккаунт және сервердегі деректер өшірілсін бе?")) return;
    try {
      const response = await fetch("/api/profile", { method: "DELETE", credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      localStorage.clear();
      showToast(result.message);
      window.location.href = "MamanBol.html";
    } catch (error) {
      showToast(error.message, "error");
    }
  });
}

function setupPasswordChange() {
  const form = document.getElementById("passwordChangeForm");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const currentPassword = String(data.get("currentPassword") || "");
    const newPassword = String(data.get("newPassword") || "");
    const confirmPassword = String(data.get("confirmNewPassword") || "");
    const message = document.getElementById("passwordChangeMessage");
    if (newPassword.length < 12) {
      setFormMessage(message, "Жаңа құпиясөз кемінде 12 таңба болуы керек.", true);
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormMessage(message, "Жаңа құпиясөздер сәйкес келмейді.", true);
      return;
    }
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const result = await response.json();
      setFormMessage(message, result.message || (response.ok ? "Құпиясөз жаңартылды." : "Құпиясөзді өзгерту мүмкін болмады."), !response.ok);
      if (response.ok) form.reset();
    } catch {
      setFormMessage(message, "Аккаунтқа кіріп, әрекетті қайталаңыз.", true);
    }
  });
}

async function loadServerProfile() {
  try {
    const response = await fetch("/api/profile", { credentials: "same-origin" });
    if (!response.ok) return;
    const data = await response.json();
    if (!data.user) return;
    const name = document.getElementById("profileName");
    const phone = document.getElementById("profilePhone");
    const avatar = document.getElementById("profileAvatar");
    if (name && !name.value) name.value = data.user.name || "";
    if (phone) phone.value = data.user.phone || "";
    if (avatar) avatar.value = data.user.avatarUrl || "";
  } catch {}
}

function loadProfileForm() {
  let profile = {};
  try {
    profile = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || "{}");
  } catch {
    profile = {};
  }
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) profile = {};

  const name = document.getElementById("profileName");
  const grade = document.getElementById("profileGrade");
  const interests = document.getElementById("profileInterests");
  if (name) name.value = typeof profile.name === "string" ? profile.name : "";
  if (grade) grade.value = typeof profile.grade === "string" ? profile.grade : "";
  if (interests) interests.value =
    typeof profile.interests === "string" ? profile.interests : "";
}

function renderProfileData() {
  const resultsContainer = document.getElementById("profileResults");
  const careersContainer = document.getElementById("profileCareers");
  if (!resultsContainer || !careersContainer) return;

  const results = readLocalArray("mamanbol_results_v1");
  resultsContainer.replaceChildren();
  if (!results.length) {
    resultsContainer.append(createTextElement("p", "Тест нәтижелері әзірге жоқ."));
  } else {
    results.slice(0, 5).forEach((result) => {
      const card = document.createElement("article");
      card.className = "profile-result-card";
      const label = createTextElement("strong", result.label || "Мамандық тесті");
      const date = createTextElement(
        "span",
        result.createdAt ? new Date(result.createdAt).toLocaleDateString("kk-KZ") : ""
      );
      const scores = createTextElement(
        "p",
        (Array.isArray(result.scores) ? result.scores : [])
          .map((score) => `${score.title}: ${score.score}/${score.total}`)
          .join(" · ")
      );
      card.append(label, date, scores);
      resultsContainer.append(card);
    });
  }

  const favorites = readLocalArray(FAVORITES_STORAGE_KEY);
  careersContainer.replaceChildren();
  if (!favorites.length) {
    careersContainer.append(createTextElement("p", "Сақталған мамандықтар әзірге жоқ."));
  } else {
    favorites.forEach((key) => {
      const detail = careerDetails[key];
      const profession = getComparedProfession(key);
      if (!detail && !profession) return;
      const row = document.createElement("div");
      row.className = "profile-favorite";
      const favoriteTitle = detail ? detail.title : profession.title;
      row.append(createTextElement("span", favoriteTitle));
      if (profession) {
        const openLink = document.createElement("a");
        openLink.className = "text-link";
        openLink.href = `profession.html?id=${encodeURIComponent(key)}`;
        openLink.textContent = "Ашу";
        row.append(openLink);
      }
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "text-button";
      removeButton.textContent = "Алып тастау";
      removeButton.addEventListener("click", () => {
        writeLocalArray(
          FAVORITES_STORAGE_KEY,
          readLocalArray(FAVORITES_STORAGE_KEY).filter((favorite) => favorite !== key)
        );
        renderProfileData();
        updateCareerSaveButton(key);
      });
      row.append(removeButton);
      careersContainer.append(row);
    });
  }

  const comparisonContainer = document.getElementById("profileComparison");
  if (comparisonContainer) {
    const savedComparisons = readLocalArray(CAREER_COMPARISON_KEY)
      .filter((entry) => Array.isArray(entry) && entry.length >= 2);
    comparisonContainer.replaceChildren();
    if (!savedComparisons.length) {
      comparisonContainer.append(createTextElement("p", "Салыстыру әзірге сақталмаған."));
    } else {
      savedComparisons.forEach((comparison, index) => {
        const row = document.createElement("div");
        row.className = "profile-favorite";
        const names = comparison
          .map((id) => getComparedProfession(id))
          .filter(Boolean)
          .map((profession) => profession.title);
        row.append(createTextElement("span", names.join(" · ")));
        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.className = "text-button";
        openButton.textContent = "Ашу";
        openButton.addEventListener("click", () => {
          selectedProfessionIds = [...comparison].filter((id) => getComparedProfession(id));
          refreshCareerComparison?.();
          const compareSection = document.getElementById("career-compare");
          if (compareSection) {
            compareSection.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            window.location.href = "careers.html#career-compare";
          }
        });
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "text-button";
        removeButton.textContent = "Өшіру";
        removeButton.addEventListener("click", () => {
          const current = readLocalArray(CAREER_COMPARISON_KEY);
          current.splice(index, 1);
          writeLocalArray(CAREER_COMPARISON_KEY, current);
          renderProfileData();
        });
        row.append(openButton, removeButton);
        comparisonContainer.append(row);
      });
    }
  }

  const lessonContainer = document.getElementById("profileLessons");
  if (lessonContainer) {
    const completed = readLocalArray("mamanbol_completed_lessons_v1");
    lessonContainer.replaceChildren(
      createTextElement(
        "p",
        completed.length
          ? `Аяқталған сабақтар: ${completed.length}.`
          : "Аяқталған сабақтар әзірге жоқ."
      )
    );
  }

  const planContainer = document.getElementById("profilePlan");
  if (planContainer) {
    const plan = readDevelopmentPlan();
    planContainer.replaceChildren();
    if (!plan || !plan.steps.length) {
      planContainer.append(createTextElement("p", "Даму жоспары әзірге жоқ."));
    } else {
      const done = plan.steps.filter((step) => step.done).length;
      planContainer.append(createTextElement(
        "p",
        `${plan.weeks} апталық жоспар: ${done}/${plan.steps.length} қадам орындалды.`
      ));
      const link = document.createElement("a");
      link.className = "text-link";
      link.href = "tests.html#development-plan";
      link.textContent = "Жоспарды ашу →";
      planContainer.append(link);
    }
  }
}

function createTextElement(tagName, text) {
  const element = document.createElement(tagName);
  element.textContent = text;
  return element;
}

/* -------------------------
   Пікір қалдыру
------------------------- */

const REVIEW_STORAGE_KEY = "mamanbol_reviews_v1";

function setupReviewForm() {
  const form = document.getElementById("reviewForm");
  const message = document.getElementById("reviewMessage");
  const intro = document.querySelector(".community-intro");

  if (!form || !intro) return;

  loadSavedReviews();
  updatePublishedReviewEmptyState();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    setFormMessage(message, "");

    const formData = new FormData(form);
    const review = {
      id: createId(),
      name: String(formData.get("name") || "").trim(),
      rating: Number(formData.get("rating")),
      text: String(formData.get("review") || "").trim(),
      createdAt: new Date().toISOString(),
      status: "pending",
      reported: false
    };

    if (
      !review.name ||
      !review.text ||
      !Number.isInteger(review.rating) ||
      review.rating < 1 ||
      review.rating > 5
    ) {
      setFormMessage(message, "Атыңды, бағаңды және пікіріңді тексер.", true);
      return;
    }

    const savedReviews = readSavedReviews();
    savedReviews.unshift(review);

    writeLocalArray(REVIEW_STORAGE_KEY, savedReviews.slice(0, 50));

    form.reset();
    setFormMessage(message, "Демо жазба осы браузерде сақталды; сайтқа жіберілмейді.");
    showToast("Демо пікір осы браузерде сақталды.");
    renderAdminPanel();

    window.setTimeout(() => {
      setFormMessage(message, "");
    }, 4500);
  });

  function loadSavedReviews() {
    const reviews = readSavedReviews();

    reviews
      .slice(0, 8)
      .reverse()
      .forEach((review) => {
        if (
          review &&
          typeof review.name === "string" &&
          typeof review.text === "string" &&
          Number.isInteger(Number(review.rating)) &&
          (!review.status || review.status === "published")
        ) {
          intro.insertAdjacentElement(
            "afterend",
            createReviewCard({
              name: review.name,
              text: review.text,
              rating: Number(review.rating),
              createdAt: review.createdAt,
              id: review.id,
              reported: Boolean(review.reported)
            })
          );
        }
      });
  }
}

function updatePublishedReviewEmptyState() {
  const emptyState = document.getElementById("publishedReviewsEmpty");
  if (!emptyState) return;
  emptyState.hidden = document.querySelectorAll(".review-card").length > 0;
}

function readSavedReviews() {
  try {
    const value = localStorage.getItem(REVIEW_STORAGE_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createReviewCard(review) {
  const card = document.createElement("article");
  card.className = "review-card";
  if (review.id) card.dataset.reviewId = review.id;

  const stars = document.createElement("div");
  stars.className = "review-stars";
  stars.textContent = "★".repeat(review.rating);
  stars.setAttribute("aria-label", `${review.rating} жұлдыз`);

  const quote = document.createElement("blockquote");
  quote.textContent = `«${review.text}»`;

  const author = document.createElement("div");
  author.className = "review-author";

  const avatar = document.createElement("span");
  avatar.className = "review-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = review.name.trim().charAt(0).toLocaleUpperCase("kk-KZ");

  const authorInfo = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = review.name;

  const caption = document.createElement("span");
  caption.textContent = "Платформа қолданушысы";

  authorInfo.append(name, caption);
  author.append(avatar, authorInfo);
  card.append(stars, quote, author);

  if (review.id) {
    const controls = document.createElement("div");
    controls.className = "review-controls";
    const reportButton = document.createElement("button");
    reportButton.type = "button";
    reportButton.className = "text-button";
    reportButton.textContent = review.reported ? "Шағым жіберілді" : "Шағымдану";
    reportButton.disabled = Boolean(review.reported);
    reportButton.addEventListener("click", () => updateReview(review.id, "reported"));
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "text-button";
    deleteButton.textContent = "Өшіру";
    deleteButton.addEventListener("click", () => updateReview(review.id, "delete"));
    controls.append(reportButton, deleteButton);
    card.append(controls);
  }

  return card;
}

function createId() {
  return window.crypto && typeof window.crypto.randomUUID === "function"
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function updateReview(reviewId, action) {
  const reviews = readSavedReviews();
  const target = reviews.find((review) => review.id === reviewId);
  if (!target) return;
  if (action === "delete") {
    writeLocalArray(REVIEW_STORAGE_KEY, reviews.filter((review) => review.id !== reviewId));
  } else {
    target.reported = true;
    writeLocalArray(REVIEW_STORAGE_KEY, reviews);
  }
  document.querySelectorAll(".review-card[data-review-id]").forEach((card) => {
    if (card.dataset.reviewId === reviewId) card.remove();
  });
  updatePublishedReviewEmptyState();
  if (target.status === "pending") renderAdminPanel();
}

/* -------------------------
   Көмекші чат
------------------------- */

function setupChatAssistant() {
  const launcher = document.getElementById("chatLauncher");
  const panel = document.getElementById("chatPanel");
  const closeButton = document.getElementById("chatClose");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const messages = document.getElementById("chatMessages");

  if (!launcher || !panel || !form || !input || !messages) return;

  launcher.addEventListener("click", () => {
    const willOpen = panel.hidden;
    panel.hidden = !willOpen;
    launcher.setAttribute("aria-expanded", String(willOpen));

    if (willOpen) {
      window.setTimeout(() => input.focus(), 50);
    }
  });

  closeButton?.addEventListener("click", () => {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const userText = input.value.trim();
    if (!userText) return;

    addChatMessage(userText, "user");
    input.value = "";
    input.focus();

    const pending = addChatMessage("Жауап дайындап жатырмын…", "bot");

    try {
      const answer = await getAssistantReply(userText);
      pending.textContent = answer;
    } catch (error) {
      pending.textContent = error.message || "Көмекшіге қосылу мүмкін болмады. Кейінірек қайталап көр.";
    }

    messages.scrollTop = messages.scrollHeight;
  });

  function addChatMessage(text, sender) {
    const message = document.createElement("div");
    message.className =
      sender === "user"
        ? "chat-message chat-message-user"
        : "chat-message chat-message-bot";
    message.textContent = text;
    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
    return message;
  }
}

async function getAssistantReply(message) {
  const endpoint = window.MAMANBOL_CHAT_ENDPOINT;

  if (!endpoint) {
    return getLocalAssistantReply(message);
  }

  const result = await postJson(endpoint, { message });

  if (typeof result.reply === "string" && result.reply.trim()) {
    return result.reply.trim();
  }

  throw new Error("Сервер көмекшіден жауап қайтармады.");
}

function getLocalAssistantReply(message) {
  const text = message.toLocaleLowerCase("kk-KZ");
  const latestResults = readLocalArray("mamanbol_results_v1");
  const latest = latestResults[0];
  if (/(нәтиже|ұсыныс|мамандық|тест)/u.test(text) && latest) {
    const topScores = (Array.isArray(latest.scores) ? latest.scores : [])
      .slice(0, 3)
      .map((item) => item.title)
      .filter(Boolean);
    const professions = (Array.isArray(latest.recommendations) ? latest.recommendations : [])
      .slice(0, 3)
      .map((item) => item.title)
      .filter(Boolean);
    if (topScores.length) {
      return `Соңғы тестіңде жоғары бағыттар: ${topScores.join(", ")}. Сенің жауаптарыңа негізделген бағыттарды ${professions.length ? professions.join(", ") : "профильдегі ұсыныстар"} арқылы салыстырып, пәндер мен дағдыларды зерттеуге болады.`;
    }
  }

  if (/(дәрігер|медицина|емдеу|биология)/u.test(text)) {
    return "Медицина бағытын зерттеп көр: дәрігер, зертханашы, фармацевт сияқты мамандықтар бар. Саған биология мен адамдарға көмектесу қызық па?";
  }

  if (/(программ|бағдарлам|it|код|компьютер|технология)/u.test(text)) {
    return "IT саласында бағдарламалау, киберқауіпсіздік, UX/UI дизайн және деректерді талдау бағыттары бар. Қызық болса, бір шағын жоба жасап көріп, қай бөлігі ұнайтынын байқа.";
  }

  if (/(сурет|дизайн|шығармаш|өнер|видео|медиа)/u.test(text)) {
    return "Шығармашылыққа графикалық дизайн, иллюстрация, медиа және контент жасау бағыттары жақын болуы мүмкін. Жасаған жұмыстарыңды жинап, шағын портфолио бастап көр.";
  }

  if (/(математ|есеп|физика|инженер)/u.test(text)) {
    return "Математика мен физика ұнаса, инженерия, деректерді талдау, қаржы немесе IT бағыттарын зерттеп көр. Есеп шығарған ұнай ма, әлде оны өмірдегі мәселеге қолданған ба?";
  }

  if (/(мұғалім|оқыту|білім|үйрет)/u.test(text)) {
    return "Бір нәрсені түсіндіру және үйрету ұнаса, педагогика, ғылымды танымал ету немесе оқыту технологиялары қызық болуы мүмкін. Бір тақырыпты досыңа түсіндіріп көр.";
  }

  if (/(бизнес|ақша|қаржы|кәсіп|маркетинг)/u.test(text)) {
    return "Бизнес бағытына маркетинг, қаржы, кәсіпкерлік және жобаларды басқару кіреді. Қайсысы қызық екенін білу үшін шағын жобаға бюджет немесе жарнама жоспарын жасап көр.";
  }

  if (/(тест|мамандық|таңдау|таңдай|білмеймін|бағыт)/u.test(text)) {
    return "Алдымен «Қай бағыт саған жақын?» тестін өтіп көр. Нәтижені нақты шешім деп емес, зерттеуге болатын бірнеше идея деп қабылда. Қай пәндер мен істер саған ұнайды?";
  }

  if (/(сәлем|салем|hello|қайырлы)/u.test(text)) {
    return "Сәлем! Қандай пәндер мен істер саған қызық? Соларға байланысты мамандық бағыттарын бірге қарастырайық.";
  }

  return "Мен қазір мамандық таңдау туралы қысқа кеңес беретін демо көмекшімін. Қай пәндер ұнайтынын немесе қандай іспен айналысқың келетінін жазсаң, саған бірнеше бағыт ұсынамын.";
}

/* -------------------------
   Жазылым батырмалары
------------------------- */

function setupSubscriptionButtons() {
  document.querySelectorAll("[data-select-plan]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const idempotencyKey = `checkout-${createId()}`;
        const result = await postJson("/api/subscriptions/checkout", {
          plan: button.dataset.selectPlan === "yearly" ? "yearly" : "monthly",
          idempotencyKey
        });
        showToast(result.message || "Төлем нұсқасы жасалды.");
      } catch (error) {
        showToast(error.message || "Жазылым үшін аккаунтқа кіру қажет.", "error");
      } finally {
        button.disabled = false;
      }
    });
  });
}

async function setupMonetization() {
  try {
    const response = await fetch("/api/plans", { credentials: "same-origin" });
    if (!response.ok) return;
    const { plans } = await response.json();
    const byKey = Object.fromEntries(plans.map((plan) => [plan.key, plan]));
    document.querySelectorAll("[data-plan-card]").forEach((card) => {
      const plan = byKey[card.dataset.planCard];
      if (plan) {
        const price = card.querySelector("[data-plan-price]");
        if (price) price.textContent = plan.price === 0 ? "0 ₸" : `${plan.price.toLocaleString("kk-KZ")} ₸`;
      }
    });
  } catch {}
}

async function setupProfileBilling() {
  const container = document.getElementById("profileBilling");
  if (!container) return;
  try {
    const [subscriptionResponse, paymentsResponse] = await Promise.all([
      fetch("/api/subscriptions", { credentials: "same-origin" }),
      fetch("/api/payments", { credentials: "same-origin" })
    ]);
    if (!subscriptionResponse.ok || !paymentsResponse.ok) {
      container.append(createTextElement("p", "Жазылым тарихын көру үшін аккаунтқа кіріңіз."));
      return;
    }
    const subscriptionData = await subscriptionResponse.json();
    const paymentsData = await paymentsResponse.json();
    container.replaceChildren();

    const subscription = subscriptionData.subscription;
    if (subscription) {
      container.append(createTextElement("p",
        `Жазылым: ${subscription.plan === "yearly" ? "Premium Yearly" : "Premium Monthly"} · ${subscription.status === "active" ? "Белсенді" : "Күтілуде"}`
      ));
      container.append(createTextElement("p", `Аяқталу күні: ${subscription.endsAt || "Көрсетілмеген"}`));
      if (subscription.cancelAtPeriodEnd) {
        container.append(createTextElement("p", "Ағымдағы кезеңнің соңында жазылым тоқтайды."));
      }
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "button button-outline";
      cancelButton.textContent = subscription.cancelAtPeriodEnd ? "Тоқтатуды күту" : "Жазылымды басқару";
      cancelButton.addEventListener("click", async () => {
        const result = await fetch(`/api/subscriptions/${subscription.id}/cancel`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" }
        }).then((response) => response.json()).catch(() => ({ message: "Сұрауды орындау мүмкін болмады." }));
        showToast(result.message);
      });
      container.append(cancelButton);
    } else {
      container.append(createTextElement("p", "Белсенді Premium жазылым жоқ."));
    }

    const history = document.createElement("div");
    history.className = "payment-history";
    if (!paymentsData.payments.length) {
      history.append(createTextElement("p", "Төлем тарихы бос."));
    } else {
      paymentsData.payments.forEach((payment) => {
        const row = document.createElement("div");
        row.className = "payment-history-row";
        row.textContent = `#${payment.id} · ${payment.amount.toLocaleString("kk-KZ")} ₸ · ${payment.status}`;
        history.append(row);
      });
    }
    container.append(history);
  } catch {
    container.append(createTextElement("p", "Жазылым деректері жүктелмеді."));
  }
}

function setupCareerCatalog() {
  const search = document.getElementById("careerSearch");
  const filter = document.getElementById("careerFilter");
  const favoritesButton = document.getElementById("showFavoritesOnly");
  const cards = [...document.querySelectorAll(".career-catalog-grid [data-career]")];
  if (!search || !filter || !favoritesButton || !cards.length) return;

  function applyCatalogFilters() {
    const query = search.value.trim().toLocaleLowerCase("kk-KZ");
    const direction = filter.value;
    const favorites = readLocalArray(FAVORITES_STORAGE_KEY);
    const onlyFavorites = favoritesButton.getAttribute("aria-pressed") === "true";
    let visibleCount = 0;
    cards.forEach((card) => {
      const text = `${card.dataset.search} ${card.textContent}`.toLocaleLowerCase("kk-KZ");
      const matchesQuery = !query || text.includes(query);
      const matchesDirection =
        !direction || card.dataset.directions.split(" ").includes(direction);
      const savedRoleInDirection = professionComparisons.some((profession) =>
        profession.careerKey === card.dataset.favoriteKey && favorites.includes(profession.id)
      );
      const matchesFavorite =
        !onlyFavorites || favorites.includes(card.dataset.favoriteKey) || savedRoleInDirection;
      card.hidden = !(matchesQuery && matchesDirection && matchesFavorite);
      if (!card.hidden) visibleCount += 1;
    });
    const emptyState = document.getElementById("careerCatalogEmpty");
    if (emptyState) emptyState.hidden = visibleCount > 0;
  }

  search.addEventListener("input", applyCatalogFilters);
  filter.addEventListener("change", applyCatalogFilters);
  favoritesButton.addEventListener("click", () => {
    const pressed = favoritesButton.getAttribute("aria-pressed") !== "true";
    favoritesButton.setAttribute("aria-pressed", String(pressed));
    favoritesButton.textContent = pressed ? "Барлық мамандық" : "Тек сақталғандар";
    applyCatalogFilters();
  });
}

/* -------------------------
   Мамандық карточкалары
------------------------- */

const careerDetails = {
  it: {
    title: "IT және технология",
    description: "Бағдарламалау, интерфейс дизайны және деректермен жұмыс сияқты әртүрлі бағыттар.",
    duties: "Цифрлық өнімдер мен құралдарды жобалау, құрастыру, сынау немесе қолдау.",
    skills: "Логикалық ойлау, мәселені кезеңге бөлу, ұқыптылық және үйренуге дайын болу.",
    subjects: "Математика, информатика және тілдік пәндер пайдалы болуы мүмкін.",
    plus: "Әртүрлі салаға арналған өнімдер жасауға және жобамен жұмыс істеуге болады.",
    challenge: "Құралдар жиі өзгеретіндіктен, білімді үнемі жаңартып отыру керек.",
    professions: ["Бағдарламашы", "UX/UI дизайнер", "Деректер талдаушы"],
    learning: "Оқу орындарының IT бағдарламаларын салыстыр; шағын цифрлық жобалар мен ашық оқу материалдарын байқап көруге болады."
  },
  medicine: {
    title: "Медицина",
    description: "Денсаулықты сақтау, диагностика, емдеу және зерттеу бағыттары.",
    duties: "Мамандыққа қарай пациенттерге көмектесу, зертханалық жұмыс немесе денсаулықты зерттеу.",
    skills: "Жауапкершілік, мұқияттық, қарым-қатынас және үздіксіз оқу.",
    subjects: "Биология мен химия саланы танып-білуге көмектеседі; нақты талаптарды оқу орнынан тексер.",
    plus: "Адамдардың денсаулығын жақсартуға үлес қосатын мәнді жұмыс.",
    challenge: "Жауапкершілігі жоғары және эмоционалдық тұрғыдан күрделі жағдайлар болуы мүмкін.",
    professions: ["Дәрігер", "Зертханашы", "Фармацевт"],
    learning: "Медициналық бағыттағы колледж және ЖОО бағдарламаларын тек ресми сипаттамалардан қара; нақты талаптарды оқу орнынан раста."
  },
  business: {
    title: "Бизнес және қаржы",
    description: "Ұйымдардың жұмысын жоспарлау, қаржы, экономика және маркетинг бағыттары.",
    duties: "Ақпаратты талдау, клиенттерді түсіну, жобаларды жоспарлау немесе қаржыны есепке алу.",
    skills: "Сандармен жұмыс, коммуникация, жоспарлау және шешім қабылдау.",
    subjects: "Математика, информатика, экономика негіздері және тілдік пәндер пайдалы болуы мүмкін.",
    plus: "Әртүрлі ұйымдар мен жобаларда қолданылатын дағдыларды дамытады.",
    challenge: "Нәтижеге әсер ететін факторлар көп, ал шешімдерге дерек пен жауапкершілік қажет.",
    professions: ["Маркетолог", "Қаржы маманы", "Жоба үйлестіруші"],
    learning: "Экономика, есеп, басқару немесе маркетинг бағытындағы бағдарламаларды салыстыр; шағын жобаларды байқап көруге болады."
  },
  education: {
    title: "Білім және ғылым",
    description: "Оқыту, зерттеу және білімді адамдарға түсінікті түрде жеткізу.",
    duties: "Сабақ дайындау, оқушыны қолдау, зерттеу жүргізу немесе оқу материалдарын жасау.",
    skills: "Түсіндіру, тыңдау, пәндік білім және жоспарлау.",
    subjects: "Қызықтыратын пәнің және тілдік дағдылар маңызды болуы мүмкін.",
    plus: "Өз біліміңмен бөлісіп, басқа адамдардың дамуына көмектесесің.",
    challenge: "Әртүрлі оқу қажеттіліктеріне бейімделу және дайындыққа уақыт бөлу керек.",
    professions: ["Мұғалім", "Ғылыми қызметкер", "Оқу материалын әзірлеуші"],
    learning: "Педагогика, ғылым немесе білім беру технологияларының бағдарламаларын ізде; оқу жолын таңдаған рөлге қарай ресми жерден тексер."
  },
  creative: {
    title: "Шығармашылық",
    description: "Дизайн, өнер, медиа және идеяны көрнекі не мәтін түрінде жеткізу.",
    duties: "Тұжырымдама ойлау, материал жасау, нұсқаларды сынау және кері байланыспен жұмыс істеу.",
    skills: "Қиял, байқағыштық, құралдарды меңгеру және өз жұмысын түсіндіру.",
    subjects: "Өнер, тілдер, информатика және жобалық сабақтар көмектесуі мүмкін.",
    plus: "Идеяны нақты өнімге айналдырып, түрлі форматта жұмыс істеуге болады.",
    challenge: "Шығармашылықты тапсырыс пен уақыт шектеулеріне сәйкестендіру қажет болуы мүмкін.",
    professions: ["Графикалық дизайнер", "Иллюстратор", "Медиа маман"],
    learning: "Өнер және дизайн бағдарламаларын салыстырып, өз жобаларыңнан портфолио жинауды байқап көр; қабылдау шарттарын ресми дереккөзден тексер."
  },
  engineering: {
    title: "Инженерия",
    description: "Құрылғыларды, құрылымдарды және техникалық жүйелерді жобалау мен жетілдіру.",
    duties: "Есептеу, жоспарлау, прототип жасау, сынау және қауіпсіздік талаптарын ескеру.",
    skills: "Жүйелі ойлау, дәлдік, командада жұмыс және есеп шығару.",
    subjects: "Математика, физика және информатика техникалық бағыттарды зерттеуге көмектеседі.",
    plus: "Нақты мәселелерге арналған шешімдер мен құрылғылар жасауға қатысасың.",
    challenge: "Күрделі жобалар уақытты, мұқият тексеруді және жауапкершілікті талап етеді.",
    professions: ["Құрылыс инженері", "Робототехника инженері", "Энергетик"],
    learning: "Техникалық бағдарламалары бар оқу орындарын салыстыр; нақты пәндер мен қабылдау талаптарын әр ұйымның ресми сайтынан тексер."
  }
};

const professionNotes = {
  "Бағдарламашы": {
    duties: "Бағдарламалық шешімдерді жобалау, код жазу, тексеру және жақсартуға қатысу.",
    skills: "Логикалық ойлау, ұқыптылық, мәселені бөліктерге бөлу және командада түсіндіру.",
    subjects: "Информатика, математика және тілдік пәндер пайдалы болуы мүмкін."
  },
  "UX/UI дизайнер": {
    duties: "Цифрлық өнім интерфейсін жоспарлау, нұсқаларын жасау және пайдаланушы кері байланысын ескеру.",
    skills: "Байқағыштық, визуалды ойлау, ақпаратты түсінікті орналастыру және кері байланысқа ашық болу.",
    subjects: "Өнер, информатика, тілдер және жобалық сабақтар көмектесуі мүмкін."
  },
  "Деректер талдаушы": {
    duties: "Деректерді реттеу, салыстыру және қорытындыны түсінікті түрде ұсыну.",
    skills: "Сандармен жұмыс, ұқыптылық, сұрақ қою және қорытындыны түсіндіру.",
    subjects: "Математика, информатика және тілдік пәндер пайдалы болуы мүмкін."
  },
  "Дәрігер": {
    duties: "Медицина маманының құзыреті шегінде адамның денсаулығын бағалау мен медициналық көмекті ұйымдастыруға қатысу.",
    skills: "Жауапкершілік, зейін, адамдармен әдепті сөйлесу және үздіксіз оқу.",
    subjects: "Биология мен химия саламен танысуға көмектеседі; қабылдау шарттарын ресми дереккөзден тексер."
  },
  "Зертханашы": {
    duties: "Зертханалық үлгілермен белгіленген рәсімдер бойынша жұмыс істеп, нәтижелерді тіркеуге қатысу.",
    skills: "Мұқияттық, нұсқауларды сақтау, ұқыптылық және бақылау.",
    subjects: "Биология, химия және математика пайдалы болуы мүмкін."
  },
  "Фармацевт": {
    duties: "Дәрілік өнімдер туралы ақпаратпен жұмыс істеу және адамдарға қауіпсіз қолдану туралы түсіндіруге қатысу.",
    skills: "Зейін, жауапкершілік, нақты түсіндіру және салалық білімді жаңарту.",
    subjects: "Химия, биология және тілдік пәндер пайдалы болуы мүмкін."
  },
  "Маркетолог": {
    duties: "Аудиторияны зерттеу, хабарламаны жоспарлау және оның нәтижесін бағалауға қатысу.",
    skills: "Шығармашылық, дерекке сүйену, коммуникация және жоспарлау.",
    subjects: "Математика, тілдер, информатика және қоғамтану көмектесуі мүмкін."
  },
  "Қаржы маманы": {
    duties: "Қаржылық ақпаратты реттеу, есептерді талдау және жоспарлауға қатысу.",
    skills: "Сандарға мұқият болу, жүйелеу, жауапкершілік және түсіндіру.",
    subjects: "Математика, информатика және экономика негіздері пайдалы болуы мүмкін."
  },
  "Жоба үйлестіруші": {
    duties: "Жобаның қадамдарын, мерзімдерін және қатысушылар арасындағы байланысты үйлестіруге көмектесу.",
    skills: "Ұйымдастыру, коммуникация, мәселені ерте байқау және командада жұмыс.",
    subjects: "Тілдер, математика, информатика және жобалық сабақтар пайдалы болуы мүмкін."
  },
  "Мұғалім": {
    duties: "Оқу материалын түсіндіру, сабақ дайындау және оқушының оқуына қолдау көрсету.",
    skills: "Түсінікті сөйлеу, тыңдау, шыдамдылық және жоспарлау.",
    subjects: "Оқытылатын пән және тілдік дағдылар маңызды болуы мүмкін."
  },
  "Ғылыми қызметкер": {
    duties: "Сұрақ құрастыру, мәлімет жинау және нәтижелерді талдауға қатысу.",
    skills: "Қызығушылық, дәлдік, сын тұрғысынан ойлау және байқағанын жазу.",
    subjects: "Зерттеу тақырыбына сәйкес пәндер, математика және тілдер пайдалы болуы мүмкін."
  },
  "Оқу материалын әзірлеуші": {
    duties: "Оқу мақсатына сай мәтін, тапсырма немесе түсіндіру материалын дайындау.",
    skills: "Ақпаратты құрылымдау, тілмен жұмыс және аудиторияны ескеру.",
    subjects: "Оқытылатын пән, тілдер, дизайн немесе цифрлық құралдар көмектесуі мүмкін."
  },
  "Графикалық дизайнер": {
    duties: "Ақпаратты көрнекі жеткізу үшін графикалық шешімдер мен макеттер жасау.",
    skills: "Визуалды ойлау, түстер мен пішіндерді байқау, құралдарды меңгеру және кері байланыс.",
    subjects: "Өнер, информатика және тілдер пайдалы болуы мүмкін."
  },
  "Иллюстратор": {
    duties: "Мәтінге не идеяға сай суреттер мен визуалды материалдар әзірлеу.",
    skills: "Сурет салу, байқағыштық, стиль қалыптастыру және тапсырманы түсіну.",
    subjects: "Өнер, әдебиет және цифрлық құралдар пайдалы болуы мүмкін."
  },
  "Медиа маман": {
    duties: "Медиаға арналған материалды жоспарлау, жасау не өңдеу жұмысына қатысу.",
    skills: "Оқиғаны жеткізу, ақпаратты тексеру, коммуникация және құралдарды меңгеру.",
    subjects: "Тілдер, информатика, өнер және қоғамтану көмектесуі мүмкін."
  },
  "Құрылыс инженері": {
    duties: "Құрылыс жобаларын есептеу, жоспарлау және техникалық құжаттамамен жұмыс істеуге қатысу.",
    skills: "Дәлдік, жүйелі ойлау, есептеу және командада байланыс жасау.",
    subjects: "Математика, физика және информатика пайдалы болуы мүмкін."
  },
  "Робототехника инженері": {
    duties: "Роботтық жүйелерді жобалау, құрастыру немесе сынау жұмыстарына қатысу.",
    skills: "Техникалық ойлау, есеп шығару, тәжірибе жасау және командамен жұмыс.",
    subjects: "Математика, физика және информатика пайдалы болуы мүмкін."
  },
  "Энергетик": {
    duties: "Энергия жүйелерін жобалау, пайдалану не тиімділігін талдау жұмыстарына қатысу.",
    skills: "Жүйелі ойлау, қауіпсіздікке мұқият қарау, есептеу және жауапкершілік.",
    subjects: "Математика, физика және информатика пайдалы болуы мүмкін."
  }
};

const professionComparisons = Object.entries(careerDetails).flatMap(([careerKey, details]) =>
  details.professions.map((title, index) => ({
    id: `${careerKey}-${index}`,
    title,
    careerKey,
    direction: details.title,
    details
  }))
);

function getComparedProfession(id) {
  return professionComparisons.find((profession) => profession.id === id);
}

function setupCareerCards() {
  const dialog = document.getElementById("careerDialog");
  const saveButton = document.getElementById("saveCareerButton");
  if (!dialog || !saveButton) return;
  let activeCareer = "";

  dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(dialog));
  });
  saveButton.addEventListener("click", () => {
    const saved = readLocalArray(FAVORITES_STORAGE_KEY);
    const updated = saved.includes(activeCareer)
      ? saved.filter((item) => item !== activeCareer)
      : [...saved, activeCareer];
    if (writeLocalArray(FAVORITES_STORAGE_KEY, updated)) {
      syncFavorite(activeCareer, updated.includes(activeCareer));
      updateCareerSaveButton(activeCareer);
      renderProfileData();
      document.getElementById("careerSearch")?.dispatchEvent(new Event("input"));
    }
  });

  document.querySelectorAll("[data-career]").forEach((card) => {
    card.addEventListener("click", (event) => {
      event.preventDefault();
      activeCareer = card.dataset.career;
      renderCareerDialog(activeCareer);
      updateCareerSaveButton(activeCareer);
      openDialog(dialog);
    });
  });
}

function renderCareerDialog(key) {
  const detail = careerDetails[key];
  const title = document.getElementById("careerDialogTitle");
  const content = document.getElementById("careerDialogContent");
  if (!detail || !title || !content) return;
  title.textContent = detail.title;
  content.replaceChildren();
  content.append(createTextElement("p", detail.description));

  [
    ["Кәсіптегі міндеттер", detail.duties],
    ["Қажет болуы мүмкін дағдылар", detail.skills],
    ["Зерттеуге болатын пәндер", detail.subjects],
    ["Жақсы тұстары", detail.plus],
    ["Қиындықтары", detail.challenge],
    ["Мысал мамандықтар", detail.professions.join(", ")],
    ["Оқу жолын зерттеу", detail.learning]
  ].forEach(([heading, text]) => {
    const section = document.createElement("section");
    section.className = "career-detail-section";
    section.append(createTextElement("h3", heading), createTextElement("p", text));
    content.append(section);
  });
  const professionSection = document.createElement("section");
  professionSection.className = "career-detail-section";
  professionSection.append(createTextElement("h3", "Жеке мамандық беттері"));
  const professionList = document.createElement("ul");
  professionComparisons
    .filter((profession) => profession.careerKey === key)
    .forEach((profession) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.className = "text-link";
      link.href = `profession.html?id=${encodeURIComponent(profession.id)}`;
      link.textContent = `${profession.title} туралы оқу →`;
      item.append(link);
      professionList.append(item);
    });
  professionSection.append(professionList);
  content.append(professionSection);
}

function setupProfessionPage() {
  const container = document.getElementById("professionPageContent");
  const titleElement = document.getElementById("professionTitle");
  if (!container || !titleElement) return;

  const breadcrumbCurrent = document.getElementById("professionBreadcrumbCurrent");
  const saveButton = document.getElementById("saveProfessionPage");
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const directionKey = params.get("direction");
  const profession = id ? getComparedProfession(id) : null;
  const direction = directionKey ? careerDetails[directionKey] : null;
  container.replaceChildren();

  if (!profession && !direction) {
    titleElement.textContent = "Мамандық табылмады";
    if (breadcrumbCurrent) breadcrumbCurrent.textContent = "Мамандық табылмады";
    container.append(createTextElement("p", "Каталогтан бір бағытты немесе мамандықты таңда."));
    return;
  }

  if (saveButton && profession) {
    saveButton.hidden = false;
    const renderSaveState = () => {
      saveButton.textContent = readLocalArray(FAVORITES_STORAGE_KEY).includes(profession.id)
        ? "★ Сақталған (алып тастау)"
        : "☆ Сақтау";
    };
    saveButton.addEventListener("click", () => {
      const current = readLocalArray(FAVORITES_STORAGE_KEY);
      const updated = current.includes(profession.id)
        ? current.filter((key) => key !== profession.id)
        : [...current, profession.id];
      if (writeLocalArray(FAVORITES_STORAGE_KEY, updated)) {
        syncFavorite(profession.id, updated.includes(profession.id));
        renderSaveState();
        renderProfileData();
      }
    });
    renderSaveState();
  }

  const detail = profession ? profession.details : direction;
  const roleNotes = profession ? professionNotes[profession.title] : null;
  titleElement.textContent = profession ? profession.title : direction.title;
  if (breadcrumbCurrent) breadcrumbCurrent.textContent = titleElement.textContent;
  container.append(createTextElement("p", detail.description));
  if (profession) {
    container.append(createTextElement("p", `Бағыт: ${profession.direction}`));
  }
  [
    ["Кәсіптегі міндеттер", roleNotes?.duties || detail.duties],
    ["Пайдалы дағдылар", roleNotes?.skills || detail.skills],
    ["Мектеп пәндері", roleNotes?.subjects || detail.subjects],
    ["Оқу нұсқаларын зерттеу", detail.learning],
    ["Жұмыстың ықтимал жақсы тұстары", detail.plus],
    ["Кездесуі мүмкін қиындықтар", detail.challenge]
  ].forEach(([heading, text]) => {
    const section = document.createElement("section");
    section.className = "profession-section";
    section.append(createTextElement("h2", heading), createTextElement("p", text));
    container.append(section);
  });

  const related = professionComparisons.filter((item) =>
    item.careerKey === (profession ? profession.careerKey : directionKey) &&
    (!profession || item.id !== profession.id)
  );
  const relatedSection = document.createElement("section");
  relatedSection.className = "profession-section";
  relatedSection.append(createTextElement("h2", "Байланысты мамандықтар"));
  const list = document.createElement("ul");
  related.forEach((item) => {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = `profession.html?id=${encodeURIComponent(item.id)}`;
    link.textContent = `${item.title} →`;
    li.append(link);
    list.append(li);
  });
  relatedSection.append(list);
  container.append(relatedSection);

  const relatedMaterialMap = {
    it: [["Қабілеттеріңді қалай байқауға болады?", "lessons.html#lesson-2"], ["Қазіргі кезде қандай мамандықтар бар?", "articles.html#article-2"]],
    medicine: [["Мамандықты қалай зерттеуге болады?", "lessons.html#lesson-1"], ["Мамандық таңдағанда қандай сұрақ қою керек?", "articles.html#article-1"]],
    business: [["Мақсатыңа арналған жоспар құр", "lessons.html#lesson-3"], ["Мамандық таңдағанда қандай сұрақ қою керек?", "articles.html#article-1"]],
    education: [["Мамандықты қалай зерттеуге болады?", "lessons.html#lesson-1"], ["Қазіргі кезде қандай мамандықтар бар?", "articles.html#article-2"]],
    creative: [["Қабілеттеріңді қалай байқауға болады?", "lessons.html#lesson-2"], ["Қазіргі кезде қандай мамандықтар бар?", "articles.html#article-2"]],
    engineering: [["Мамандықты қалай зерттеуге болады?", "lessons.html#lesson-1"], ["Байқаулар мен оқу мүмкіндіктерін қалай тексеруге болады?", "articles.html#article-3"]]
  };
  const materials = relatedMaterialMap[profession ? profession.careerKey : directionKey] || [];
  const materialSection = document.createElement("section");
  materialSection.className = "profession-section";
  materialSection.append(createTextElement("h2", "Қатысты сабақтар мен мақалалар"));
  const materialList = document.createElement("ul");
  materials.forEach(([label, href]) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = href;
    link.textContent = `${label} →`;
    item.append(link);
    materialList.append(item);
  });
  materialSection.append(materialList);
  container.append(materialSection);
}

function updateCareerSaveButton(key) {
  const button = document.getElementById("saveCareerButton");
  if (!button) return;
  const saved = readLocalArray(FAVORITES_STORAGE_KEY).includes(key);
  button.textContent = saved ? "★ Сақталған (алып тастау)" : "☆ Сақтау";
}

/* -------------------------
   Әзірленіп жатқан мақалалар
------------------------- */

function setupContentPreview() {
  const materialLinks = document.querySelectorAll(
    'a[href^="#lesson-"], a[href^="#article-"]'
  );
  if (!materialLinks.length) return;

  const lessons = [
    {
      id: "lesson-1",
      title: "Мамандықты қалай зерттеуге болады?",
      category: "Мамандық таңдау",
      text: "Алдымен бірнеше мамандықты таңдап, олардың күнделікті міндеттері туралы сенімді дереккөздерден оқы. Салада жұмыс істейтін адамға қандай тапсырмалар орындайтынын, жұмыстың қай тұсы қызық және қай тұсы қиын екенін сұра. Оқыған ақпаратты өз қызығушылығыңмен салыстыр. Бір ғана тест нәтижесіне сүйенбей, бірнеше тәжірибе жина."
    },
    {
      id: "lesson-2",
      title: "Қабілеттеріңді қалай байқауға болады?",
      category: "Өзін-өзі дамыту",
      text: "Саған оңай келетін және уақытты байқатпай өткізетін істерді бір апта бойы жазып көр. Қай тапсырмада басқалардан көмек сұрайтыныңды да белгіле. Бұл жазбалар қабілетіңнің дайын қорытындысы емес, әрі қарай байқап көруге болатын болжамдар. Бір жобада жаңа міндет алып, өзіңе не ұнағанын бағала."
    },
    {
      id: "lesson-3",
      title: "Мақсатыңа арналған жоспар құр",
      category: "Жоспарлау",
      text: "Алдымен нені білгің келетінін нақты жаз. Үлкен мақсатты шағын қадамдарға бөл: ақпарат іздеу, адаммен сөйлесу, қысқа жоба жасау және қорытынды шығару. Әр қадамға қолайлы уақыт белгіле. Жоспар өзгеруі мүмкін — жаңа ақпарат алған сайын оны түзету қалыпты."
    }
  ];
  const articles = {
    "article-1": {
      title: "Мамандық таңдағанда қандай сұрақ қою керек?",
      text: "Мамандықты зерттегенде өзіңе бірнеше сұрақ қой: күнделікті қандай міндеттер орындалады? Қандай ортада жұмыс істейді? Қандай дағдылар жиі қолданылады? Маған бұл жұмыстың қай бөлігі қызық, ал қай бөлігі қиын көрінеді? Саланың маманымен сөйлескенде оның оқу жолы мен жұмыс тәжірибесін сұра. Жауаптарды әртүрлі дереккөзбен салыстырып, ақпараттың қашан жарияланғанын тексер. Бір маманның тәжірибесі бәріне бірдей болмауы мүмкін.",
      relatedLinks: [
        ["Тесттерге өту", "tests.html"],
        ["Мамандықтар каталогын ашу", "careers.html"]
      ]
    },
    "article-2": {
      title: "Қазіргі кезде қандай мамандықтар бар?",
      text: "Мамандық атаулары әртүрлі болғанымен, бір салада бірнеше рөл кездеседі. Мысалы, цифрлық өнімді зерттейтін, жобалайтын, құрастыратын және адамдарға түсіндіретін мамандар бір командада жұмыс істеуі мүмкін. Бизнес, білім, денсаулық сақтау, ғылым, инженерия және шығармашылық салаларында да түрлі міндеттер бар. Атауға ғана емес, нақты күнделікті жұмысқа назар аудар. Осы мақала жалпы шолу береді, ал нақты оқу және жұмыс туралы ақпаратты ресми және жаңартылған дереккөздерден тексер.",
      relatedLinks: [
        ["Бағдарламашы мамандығы", "profession.html?id=it-0"],
        ["Мамандықтар каталогын ашу", "careers.html"],
        ["Тесттерге өту", "tests.html"]
      ]
    },
    "article-3": {
      title: "Байқаулар мен оқу мүмкіндіктерін қалай тексеруге болады?",
      text: "Оқу мүмкіндігін таңдағанда ұйымдастырушыны, жарияланған күнін, мерзімін, қатысу шарттарын және жеке деректер қалай қолданылатынын тексер. Мектеп мұғалімінен не ата-анаңнан кеңес сұра. Құжат жібермес бұрын ресми сайтқа кіргеніңе көз жеткіз. Бұл бетте нақты іс-шаралар тізімі жоқ: аймағыңдағы жаңартылған ақпаратты білім беру ұйымдарының ресми арналарынан ізде.",
      relatedLinks: [
        ["Инженерлік мамандықтарды қарау", "profession.html?id=engineering-0"],
        ["Мамандықтар каталогын ашу", "careers.html"],
        ["Тесттерге өту", "tests.html"]
      ]
    }
  };
  const readingDialog = document.createElement("dialog");
  readingDialog.className = "modal";
  readingDialog.setAttribute("aria-labelledby", "readingTitle");
  readingDialog.innerHTML =
    '<div class="modal-inner"><button class="modal-close" type="button" data-close-dialog aria-label="Терезені жабу">×</button><p class="eyebrow">ОҚУ МАТЕРИАЛЫ</p><h2 id="readingTitle"></h2><div id="readingBody"></div><button class="button button-outline" type="button" data-close-dialog>Жабу</button></div>';
  document.body.append(readingDialog);
  readingDialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(readingDialog));
  });
  readingDialog.addEventListener("click", (event) => {
    if (event.target === readingDialog) closeDialog(readingDialog);
  });

  function showReadingMaterial(material) {
    document.getElementById("readingTitle").textContent = material.title;
    const body = document.getElementById("readingBody");
    body.replaceChildren(createTextElement("p", material.text));
    if (material.category) {
      body.prepend(createTextElement("p", material.category));
    }
    if (material.relatedLinks?.length) {
      const related = document.createElement("nav");
      related.className = "reading-related-links";
      related.setAttribute("aria-label", "Қатысты сілтемелер");
      related.append(createTextElement("h3", "Қатысты сілтемелер"));
      material.relatedLinks.forEach(([label, href]) => {
        const link = document.createElement("a");
        link.className = "text-link";
        link.href = href;
        link.textContent = `${label} →`;
        related.append(link);
      });
      body.append(related);
    }
    openDialog(readingDialog);
  }

  materialLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const id = link.getAttribute("href").slice(1);
      const material = lessons.find((lesson) => lesson.id === id) || articles[id];
      if (!material) return;
      event.preventDefault();
      showReadingMaterial(material);
    });
  });

  lessons.forEach((lesson) => {
    const card = document.querySelector(`a[href="#${lesson.id}"]`)?.closest(".lesson-card");
    if (!card) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button lesson-complete";
    button.dataset.lessonId = lesson.id;
    button.addEventListener("click", () => {
      const completed = readLocalArray("mamanbol_completed_lessons_v1");
      const updated = completed.includes(lesson.id)
        ? completed.filter((id) => id !== lesson.id)
        : [...completed, lesson.id];
      writeLocalArray("mamanbol_completed_lessons_v1", updated);
      syncApi("PUT", `/api/lessons/${encodeURIComponent(lesson.id)}`, { completed: updated.includes(lesson.id) });
      renderLessonCompletion();
    });
    card.querySelector(".lesson-content").append(button);
  });
  renderLessonCompletion();

  const search = document.getElementById("newsSearch");
  const category = document.getElementById("newsCategory");
  const newsCards = [...document.querySelectorAll(".news-card")];
  const filterNews = () => {
    const query = search.value.trim().toLocaleLowerCase("kk-KZ");
    const selectedCategory = category.value;
    newsCards.forEach((card) => {
      const text = card.textContent.toLocaleLowerCase("kk-KZ");
      const matchesText = !query || text.includes(query);
      const matchesCategory =
        !selectedCategory || card.dataset.newsCategory === selectedCategory;
      card.hidden = !matchesText || !matchesCategory;
    });
  };
  search?.addEventListener("input", filterNews);
  category?.addEventListener("change", filterNews);

  document.querySelectorAll('a[href="#partners"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      showToast("Әзірге расталған серіктес ұсыныстары жоқ. Бұл бөлім кейін толықтырылады.");
    });
  });
}

function syncFavorite(itemId, isSaved) {
  const encodedId = encodeURIComponent(itemId);
  if (isSaved) {
    syncApi("POST", "/api/favorites", { itemId });
  } else {
    syncApi("DELETE", `/api/favorites/${encodedId}`);
  }
}

function renderLessonCompletion() {
  const completed = readLocalArray("mamanbol_completed_lessons_v1");
  document.querySelectorAll(".lesson-complete").forEach((button) => {
    const isComplete = completed.includes(button.dataset.lessonId);
    button.textContent = isComplete ? "✓ Өтілді — белгісін алып тастау" : "Сабақты өттім деп белгілеу";
    button.setAttribute("aria-pressed", String(isComplete));
  });
  renderJourneyProgress();
}

function setupLegalPages() {
  const dialog = document.getElementById("legalDialog");
  const title = document.getElementById("legalTitle");
  const content = document.getElementById("legalContent");
  if (!dialog || !title || !content) return;
  const documents = {
    privacy: {
      title: "Құпиялық туралы ақпарат",
      paragraphs: [
        "Бұл жергілікті нұсқада профиль, тест нәтижелері, таңдаулы мамандықтар, сабақ белгілері және даму жоспары браузерде сақталады. Аккаунтқа кіріп, осы деректерді сақтағанда профиль, тест нәтижелері, таңдаулылар, сабақ белгілері және жоспар сервердегі SQLite дерекқорына жіберіледі. Байланыс формасы жіберген аты-жөн, email, тақырып және хабарлама әкімшіге арналған серверде сақталады.",
        "Құпиясөз браузер қоймасына сақталмайды; серверге жіберіліп bcrypt хэші түрінде сақталады. Кіру сессиялары cookie арқылы басқарылады. Бұл тек жергілікті нұсқа: өндірісте HTTPS, тұрақты әрі қорғалған сессия қоймасы, деректерді сақтау/жою саясаты және балалардың құпиялылығы бойынша заңгерлік тексеру қажет.",
        "Чат көмекшісі детерминдік жергілікті жауап береді және сыртқы AI қызметін шақырмайды. Браузерде қалатын карта, салыстыру, практикалық тапсырмалар және пікір деректерін осы құрылғыдағы деректерді тазалау арқылы өшіруге болады."
      ]
    },
    terms: {
      title: "Пайдалану шарттары",
      paragraphs: [
        "MamanBol материалдары мамандықтарды зерттеуге арналған жалпы ақпарат пен оқу құралы ретінде беріледі. Тест нәтижесі бағыт ұсынады, бірақ оқушының орнына шешім қабылдамайды.",
        "Оқу орнына түсу талаптарын, пәндер мен бағдарламаларды тиісті ұйымның ресми дереккөзінен тексер. Осы прототипте расталмаған жалақы, қабылдау талабы немесе нақты серіктес ұсынысы жоқ.",
        "Нақты қызмет басталғанға дейін платформа иесі пайдалану ережелерін, жасөспірімдер мен ата-аналарға арналған ақпаратты және шағым беру тәртібін заңдық тексеруден өткізуі қажет."
      ]
    }
  };
  dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(dialog));
  });
  document.querySelectorAll("[data-open-legal]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const documentInfo = documents[link.dataset.openLegal];
      if (!documentInfo) return;
      title.textContent = documentInfo.title;
      content.replaceChildren(
        ...documentInfo.paragraphs.map((text) => createTextElement("p", text))
      );
      openDialog(dialog);
    });
  });
}

const ADMIN_CONTENT_KEY = "mamanbol_admin_content_v1";
let adminEditingId = null;

function setupPlanAdmin() {
  const form = document.getElementById("planAdminForm");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const key = data.get("key");
    try {
      const response = await fetch(`/api/admin/plans/${encodeURIComponent(key)}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          price: Number(data.get("price")),
          periodDays: Number(data.get("periodDays")),
          active: data.get("active") === "on"
        })
      });
      const result = await response.json();
      setFormMessage(document.getElementById("planAdminMessage"), result.message || (response.ok ? "Сақталды." : "Қате."), !response.ok);
      if (response.ok) setupMonetization();
    } catch (error) {
      setFormMessage(document.getElementById("planAdminMessage"), "Тарифті сақтау мүмкін болмады.", true);
    }
  });
}

function setupServerAdminPanel() {
  const panel = document.getElementById("serverAdminPanel");
  if (!panel) return;
  document.querySelectorAll("[data-admin-section]").forEach((button) => {
    button.addEventListener("click", () => {
      const section = button.dataset.adminSection;
      document.querySelectorAll(".admin-resource-section").forEach((element) => {
        element.hidden = element.id !== {
          overview: "adminOverviewSection",
          users: "adminUsersSection",
          commerce: "adminCommerceSection",
          billing: "adminBillingSection"
        }[section];
      });
      document.querySelectorAll("[data-admin-section]").forEach((item) => item.classList.toggle("is-active", item === button));
    });
  });
  fetch("/api/auth/me", { credentials: "same-origin" })
    .then((response) => response.json())
    .then(async (result) => {
      if (!result.user || result.user.role !== "admin") {
        document.getElementById("serverAdminStatus").textContent =
          "Админ ретінде кіріп, тарифтер мен төлемдер тарихын көріңіз.";
        panel.hidden = false;
        return;
      }
      document.getElementById("serverAdminStatus").textContent =
        `Кірген әкімші: ${result.user.name}`;
      const [statsResponse, usersResponse, plansResponse, paymentsResponse, subscriptionsResponse, booksResponse, ordersResponse] = await Promise.all([
        fetch("/api/admin/stats", { credentials: "same-origin" }),
        fetch("/api/admin/users", { credentials: "same-origin" }),
        fetch("/api/admin/plans", { credentials: "same-origin" }),
        fetch("/api/admin/payments", { credentials: "same-origin" }),
        fetch("/api/admin/subscriptions", { credentials: "same-origin" }),
        fetch("/api/admin/books", { credentials: "same-origin" }),
        fetch("/api/admin/orders", { credentials: "same-origin" })
      ]);
      const stats = statsResponse.ok ? (await statsResponse.json()).stats : {};
      const users = usersResponse.ok ? (await usersResponse.json()).users : [];
      const plans = plansResponse.ok ? (await plansResponse.json()).plans : [];
      const payments = paymentsResponse.ok ? (await paymentsResponse.json()).payments : [];
      const subscriptions = subscriptionsResponse.ok ? (await subscriptionsResponse.json()).subscriptions : [];
      const books = booksResponse.ok ? (await booksResponse.json()).books : [];
      const orders = ordersResponse.ok ? (await ordersResponse.json()).orders : [];
      const overview = document.getElementById("serverAdminStats");
      overview.replaceChildren();
      Object.entries(stats).forEach(([key, value]) => {
        const card = document.createElement("div");
        card.className = "stat-item";
        card.innerHTML = `<strong>${value}</strong><span>${escapeHtml(key)}</span>`;
        overview.append(card);
      });
      const usersContainer = document.getElementById("serverAdminUsers");
      usersContainer.replaceChildren();
      users.slice(0, 50).forEach((user) => {
        const row = document.createElement("article");
        row.className = "admin-item";
        row.innerHTML = `<strong>${escapeHtml(user.name)}</strong><p>${escapeHtml(user.email)} · ${escapeHtml(user.role)} · ${escapeHtml(user.status)}</p>`;
        const statusSelect = document.createElement("select");
        ["active", "disabled"].forEach((status) => {
          const option = document.createElement("option");
          option.value = status;
          option.textContent = status === "active" ? "Белсенді" : "Тоқтатылған";
          option.selected = user.status === status;
          statusSelect.append(option);
        });
        statusSelect.addEventListener("change", async () => {
          await fetch(`/api/admin/users/${user.id}`, {
            method: "PATCH",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: statusSelect.value })
          });
          showToast("Пайдаланушы күйі жаңартылды.");
        });
        row.append(statusSelect);
        usersContainer.append(row);
      });
      const commerce = document.getElementById("serverAdminCommerce");
      commerce.replaceChildren();
      commerce.append(createTextElement("p", `Кітаптар: ${books.length} · Тапсырыстар: ${orders.length}`));
      orders.slice(0, 30).forEach((order) => {
        const row = document.createElement("article");
        row.className = "admin-item";
        row.innerHTML = `<strong>Тапсырыс №${order.id}</strong><p>${escapeHtml(order.customerName)} · ${Number(order.total).toLocaleString("kk-KZ")} ₸ · ${escapeHtml(order.status)}</p>`;
        commerce.append(row);
      });
      const billing = document.getElementById("serverAdminBilling");
      billing.replaceChildren();
      plans.forEach((plan) => {
        const row = document.createElement("article");
        row.className = "admin-item";
        row.innerHTML = `<strong>${escapeHtml(plan.name)}</strong><p>${Number(plan.price).toLocaleString("kk-KZ")} ₸ · ${plan.periodDays} күн · ${plan.active ? "Белсенді" : "Өшірулі"}</p>`;
        billing.append(row);
      });
      billing.append(createTextElement("p", `Жазылымдар: ${subscriptions.length} · Төлемдер: ${payments.length}`));
      const plansContainer = document.getElementById("serverAdminPlans");
      const paymentsContainer = document.getElementById("serverAdminPayments");
      const subscriptionsContainer = document.getElementById("serverAdminSubscriptions");
      if (plansContainer) plansContainer.replaceChildren();
      plans.forEach((plan) => {
        const row = document.createElement("div");
        row.className = "admin-item";
        row.textContent = `${plan.key}: ${plan.name} · ${plan.price.toLocaleString("kk-KZ")} ₸ · ${plan.periodDays} күн · ${plan.active ? "қосулы" : "өшірулі"}`;
        if (plansContainer) plansContainer.append(row);
      });
      if (paymentsContainer) paymentsContainer.replaceChildren(
        createTextElement("p", payments.length ? `${payments.length} төлем жазбасы.` : "Төлемдер жоқ.")
      );
      if (subscriptionsContainer) subscriptionsContainer.replaceChildren(
        createTextElement("p", subscriptions.length ? `${subscriptions.length} жазылым жазбасы.` : "Жазылымдар жоқ.")
      );
      panel.hidden = false;
    })
    .catch(() => {
      document.getElementById("serverAdminStatus").textContent =
        "Серверлік админ деректерін тексеру мүмкін болмады.";
      panel.hidden = false;
    });
}

function setupAdminPanel() {
  const dialog = document.getElementById("adminDialog");
  const form = document.getElementById("adminItemForm");
  if (!dialog || !form) return;
  document.querySelectorAll("[data-open-admin]").forEach((button) => {
    button.addEventListener("click", () => {
      renderAdminPanel();
      openDialog(dialog);
    });
  });
  dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => closeDialog(dialog));
  });
  dialog.addEventListener("close", () => {
    adminEditingId = null;
    form.reset();
    form.querySelector('button[type="submit"]').textContent = "Материал қосу";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const items = readLocalArray(ADMIN_CONTENT_KEY);
    const updated = {
      id: adminEditingId || createId(),
      collection: String(data.get("collection")),
      title: String(data.get("title") || "").trim(),
      text: String(data.get("text") || "").trim()
    };
    const savedItems = adminEditingId
      ? items.map((item) => item.id === adminEditingId ? updated : item)
      : [updated, ...items];
    if (writeLocalArray(ADMIN_CONTENT_KEY, savedItems.slice(0, 100))) {
      form.reset();
      adminEditingId = null;
      form.querySelector('button[type="submit"]').textContent = "Материал қосу";
      renderAdminPanel();
    }
  });
}

function renderAdminPanel() {
  const stats = document.getElementById("adminStats");
  const itemsContainer = document.getElementById("adminItems");
  const reviewsContainer = document.getElementById("adminReviews");
  if (!stats || !itemsContainer || !reviewsContainer) return;
  const results = readLocalArray("mamanbol_results_v1");
  const directionCounts = {};
  results.forEach((result) => {
    (Array.isArray(result.scores) ? result.scores : []).forEach((score) => {
      directionCounts[score.title] = (directionCounts[score.title] || 0) + score.score;
    });
  });
  const popular = Object.entries(directionCounts).sort((a, b) => b[1] - a[1])[0];
  stats.replaceChildren(
    ...[
      `Профиль: ${hasLocalProfile() ? "осы құрылғыда бар" : "жоқ"}`,
      `Тест нәтижелері: ${results.length}`,
      `Танымал бағыт: ${popular ? popular[0] : "дерек жоқ"}`,
      "Ақылы жазылым: 0 (төлем демо)"
    ].map((text) => createTextElement("div", text))
  );

  const items = readLocalArray(ADMIN_CONTENT_KEY);
  itemsContainer.replaceChildren();
  if (!items.length) {
    itemsContainer.append(createTextElement("p", "Қосылған демо-материал әзірге жоқ."));
  }
  items.forEach((item) => {
    const row = document.createElement("article");
    row.className = "admin-item";
    const label = createTextElement("strong", `${item.collection}: ${item.title}`);
    const text = createTextElement("p", item.text);
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "text-button";
    edit.textContent = "Өңдеу";
    edit.addEventListener("click", () => {
      const titleField = document.getElementById("adminItemTitle");
      const textField = document.getElementById("adminItemText");
      const collectionField = document.getElementById("adminCollection");
      titleField.value = item.title;
      textField.value = item.text;
      collectionField.value = item.collection;
      adminEditingId = item.id;
      document.querySelector("#adminItemForm button[type='submit']").textContent =
        "Өзгерісті сақтау";
      titleField.focus();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button";
    remove.textContent = "Өшіру";
    remove.addEventListener("click", () => {
      writeLocalArray(ADMIN_CONTENT_KEY, readLocalArray(ADMIN_CONTENT_KEY).filter((entry) => entry.id !== item.id));
      renderAdminPanel();
    });
    row.append(label, text, edit, remove);
    itemsContainer.append(row);
  });

  const reviews = readSavedReviews();
  const pending = reviews.filter((review) => review.status === "pending" || review.reported);
  reviewsContainer.replaceChildren();
  if (!pending.length) {
    reviewsContainer.append(createTextElement("p", "Қарауға пікір жоқ."));
  }
  pending.forEach((review) => {
    const row = document.createElement("article");
    row.className = "admin-item";
    row.append(
      createTextElement("strong", `${review.reported ? "Шағым түсті · " : ""}${review.name}`),
      createTextElement("p", review.text)
    );
    if (review.status !== "published") {
      const publish = document.createElement("button");
      publish.type = "button";
      publish.className = "text-button";
      publish.textContent = "Жариялау";
      publish.addEventListener("click", () => {
        review.status = "published";
        writeLocalArray(REVIEW_STORAGE_KEY, reviews);
        document.querySelector(".community-intro")?.insertAdjacentElement(
          "afterend",
          createReviewCard(review)
        );
        updatePublishedReviewEmptyState();
        renderAdminPanel();
      });
      row.append(publish);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button";
    remove.textContent = "Өшіру";
    remove.addEventListener("click", () => {
      writeLocalArray(REVIEW_STORAGE_KEY, reviews.filter((entry) => entry.id !== review.id));
      renderAdminPanel();
    });
    row.append(remove);
    reviewsContainer.append(row);
  });
}