(() => {
  "use strict";

  const STORAGE_KEY_BASE = "daybook.v1";
  const BOOK_KEY_BASE = "daybook.bookId";
  const DASH_KEY = "daybook.dashboard";
  const THEME_KEY = "daybook.theme";
  const THEMES = ["amber", "tide", "ocean", "grove", "rose"];
  const THEME_META = {
    amber: "#12101C",
    tide: "#07131F",
    ocean: "#07111F",
    grove: "#0C1410",
    rose: "#1A1014",
  };
  const IDB_NAME = "daybook-db";
  const IDB_STORE = "state";
  const RING = 2 * Math.PI * 52;
  const TZ = "Asia/Kuwait";
  // Cloud snapshots live on the daybook-data branch so sync commits never
  // rebuild / cancel GitHub Pages on main.
  const CLOUD_BRANCH = "daybook-data";
  const CLOUD_BASE =
    `https://raw.githubusercontent.com/ansrkian-gif/my-chit/${CLOUD_BRANCH}/daybook/cloud`;
  // Live sync endpoints are also listed in sync-config.json so they can be
  // updated without waiting on a full app.js cache refresh.
  // Optional live write endpoints. Reads also use GitHub daybook-data files.
  const DEFAULT_SYNC_APIS = [];
  const REPO_API = "https://api.github.com/repos/ansrkian-gif/my-chit";
  let syncApis = DEFAULT_SYNC_APIS.slice();

  const SHARED_CATEGORIES = [
    "Food",
    "Poultry",
    "Groceries",
    "Transport",
    "Shopping",
    "Bills",
    "Health",
    "Fun",
    "House Rent",
    "Hospital and Medicine",
    "Loan repayment",
    "Electricity",
    "Baby care",
    "Laundry",
    "Other",
  ];

  const SUBCATEGORIES = {
    Food: ["Breakfast", "Lunch", "Dinner", "Snacks", "Coffee", "Restaurant", "Other"],
    Poultry: ["Chicken", "Meat", "Eggs", "Mutton", "Fish", "Other"],
    Groceries: ["Vegetables", "Fruits", "Dairy", "Rice", "Oil", "Spices", "Other"],
    Transport: ["Taxi", "Fuel", "Metro", "Bus", "Parking", "Other"],
    Shopping: ["Clothes", "Household", "Electronics", "Other"],
    Bills: ["Phone", "Internet", "Water", "Other"],
    Health: ["Doctor", "Medicine", "Lab", "Other"],
    Fun: ["Movies", "Outing", "Games", "Other"],
    "House Rent": ["Rent", "Maintenance", "Other"],
    "Hospital and Medicine": ["Hospital", "Medicine", "Tests", "Other"],
    "Loan repayment": ["EMI", "Interest", "Principal", "Other"],
    Electricity: ["Bill", "Other"],
    "Baby care": ["Diapers", "Milk", "Clothes", "Other"],
    Laundry: ["Wash", "Iron", "Other"],
    Other: ["Other"],
  };

  const DASHBOARDS = {
    kwd: {
      id: "kwd",
      label: "Kuwait",
      currency: "KWD",
      defaultBudget: 300,
      amountStep: "0.001",
      amountMin: "0.001",
      amountPlaceholder: "0.000",
      categories: SHARED_CATEGORIES,
    },
    inr: {
      id: "inr",
      label: "India",
      currency: "INR",
      defaultBudget: 50000,
      amountStep: "0.01",
      amountMin: "0.01",
      amountPlaceholder: "0.00",
      categories: SHARED_CATEGORIES,
    },
  };

  function normalizeDash(id) {
    return id === "inr" ? "inr" : "kwd";
  }

  function dashConfig(id = activeDash) {
    return DASHBOARDS[normalizeDash(id)];
  }

  function storageKey(id = activeDash) {
    return `${STORAGE_KEY_BASE}.${normalizeDash(id)}`;
  }

  function bookKey(id = activeDash) {
    return `${BOOK_KEY_BASE}.${normalizeDash(id)}`;
  }

  const defaultState = (id = activeDash) => {
    const dash = dashConfig(id);
    return {
      bookId: "",
      dashboard: dash.id,
      budget: dash.defaultBudget,
      currency: dash.currency,
      name: "",
      expenses: [],
      lastSummaryDate: "",
      updatedAt: 0,
      budgetByMonth: {},
    };
  };

  const els = {
    headerDate: document.getElementById("headerDate"),
    monthLabel: document.getElementById("monthLabel"),
    heroSub: document.getElementById("heroSub"),
    remainingAmount: document.getElementById("remainingAmount"),
    remainingMeta: document.getElementById("remainingMeta"),
    spentToday: document.getElementById("spentToday"),
    spentSelectedLabel: document.getElementById("spentSelectedLabel"),
    spentMonth: document.getElementById("spentMonth"),
    dailyLeft: document.getElementById("dailyLeft"),
    meterRing: document.getElementById("meterRing"),
    meterValue: document.getElementById("meterValue"),
    expenseForm: document.getElementById("expenseForm"),
    amountInput: document.getElementById("amountInput"),
    categoryInput: document.getElementById("categoryInput"),
    subcategoryInput: document.getElementById("subcategoryInput"),
    subcategoryList: document.getElementById("subcategoryList"),
    noteInput: document.getElementById("noteInput"),
    payByInput: document.getElementById("payByInput"),
    payByCash: document.getElementById("payByCash"),
    payByOnline: document.getElementById("payByOnline"),
    cardTypeField: document.getElementById("cardTypeField"),
    cardTypeInput: document.getElementById("cardTypeInput"),
    cardDebit: document.getElementById("cardDebit"),
    cardCredit: document.getElementById("cardCredit"),
    dateInput: document.getElementById("dateInput"),
    viewDateInput: document.getElementById("viewDateInput"),
    viewDateMeta: document.getElementById("viewDateMeta"),
    prevDayBtn: document.getElementById("prevDayBtn"),
    nextDayBtn: document.getElementById("nextDayBtn"),
    jumpTodayBtn: document.getElementById("jumpTodayBtn"),
    todayTitle: document.getElementById("todayTitle"),
    todayPanel: document.getElementById("todayPanel"),
    todayList: document.getElementById("todayList"),
    todayCount: document.getElementById("todayCount"),
    historyList: document.getElementById("historyList"),
    dayChart: document.getElementById("dayChart"),
    dayChartSelect: document.getElementById("dayChartSelect"),
    dayChartPanel: document.getElementById("dayChartPanel"),
    dayChartHideBtn: document.getElementById("dayChartHideBtn"),
    categoryChart: document.getElementById("categoryChart"),
    categoryList: document.getElementById("categoryList"),
    dayChartLabel: document.getElementById("dayChartLabel"),
    categoryChartLabel: document.getElementById("categoryChartLabel"),
    chartsSub: document.getElementById("chartsSub"),
    periodChart: document.getElementById("periodChart"),
    periodSub: document.getElementById("periodSub"),
    periodMonthBtn: document.getElementById("periodMonthBtn"),
    periodYearBtn: document.getElementById("periodYearBtn"),
    categoryModal: document.getElementById("categoryModal"),
    categoryModalTitle: document.getElementById("categoryModalTitle"),
    categoryModalLead: document.getElementById("categoryModalLead"),
    categoryModalTotal: document.getElementById("categoryModalTotal"),
    subcategoryBreakdown: document.getElementById("subcategoryBreakdown"),
    currencyPrefix: document.getElementById("currencyPrefix"),
    settingsCurrencyPrefix: document.getElementById("settingsCurrencyPrefix"),
    settingsBtn: document.getElementById("settingsBtn"),
    openAddBtn: document.getElementById("openAddBtn"),
    addModal: document.getElementById("addModal"),
    dashKwdBtn: document.getElementById("dashKwdBtn"),
    dashInrBtn: document.getElementById("dashInrBtn"),
    heroTitle: document.getElementById("heroTitle"),
    showSummaryBtn: document.getElementById("showSummaryBtn"),
    summaryModal: document.getElementById("summaryModal"),
    settingsModal: document.getElementById("settingsModal"),
    editModal: document.getElementById("editModal"),
    editForm: document.getElementById("editForm"),
    editExpenseId: document.getElementById("editExpenseId"),
    editExpenseSummary: document.getElementById("editExpenseSummary"),
    editAmountInput: document.getElementById("editAmountInput"),
    editCurrencyPrefix: document.getElementById("editCurrencyPrefix"),
    editCategoryInput: document.getElementById("editCategoryInput"),
    editSubcategoryInput: document.getElementById("editSubcategoryInput"),
    editSubcategoryList: document.getElementById("editSubcategoryList"),
    editNoteInput: document.getElementById("editNoteInput"),
    editDateInput: document.getElementById("editDateInput"),
    editPayByInput: document.getElementById("editPayByInput"),
    editPayByCash: document.getElementById("editPayByCash"),
    editPayByOnline: document.getElementById("editPayByOnline"),
    editCardTypeField: document.getElementById("editCardTypeField"),
    editCardTypeInput: document.getElementById("editCardTypeInput"),
    editCardDebit: document.getElementById("editCardDebit"),
    editCardCredit: document.getElementById("editCardCredit"),
    summaryDate: document.getElementById("summaryDate"),
    summarySpent: document.getElementById("summarySpent"),
    summaryRemaining: document.getElementById("summaryRemaining"),
    summaryNote: document.getElementById("summaryNote"),
    summaryTitle: document.getElementById("summaryTitle"),
    settingsForm: document.getElementById("settingsForm"),
    budgetInput: document.getElementById("budgetInput"),
    currencyInput: document.getElementById("currencyInput"),
    nameInput: document.getElementById("nameInput"),
    syncLinkInput: document.getElementById("syncLinkInput"),
    copySyncBtn: document.getElementById("copySyncBtn"),
    settingsExportBtn: document.getElementById("settingsExportBtn"),
    ghTokenInput: document.getElementById("ghTokenInput"),
    syncBanner: document.getElementById("syncBanner"),
    bannerCopyBtn: document.getElementById("bannerCopyBtn"),
    prepareHomeBtn: document.getElementById("prepareHomeBtn"),
    restorePanel: document.getElementById("restorePanel"),
    exportFileBtn: document.getElementById("exportFileBtn"),
    importFileBtn: document.getElementById("importFileBtn"),
    topImportBtn: document.getElementById("topImportBtn"),
    refreshAppBtn: document.getElementById("refreshAppBtn"),
    dismissRestoreBtn: document.getElementById("dismissRestoreBtn"),
    importFileInput: document.getElementById("importFileInput"),
    clipboardRestoreBtn: document.getElementById("clipboardRestoreBtn"),
    restorePasteInput: document.getElementById("restorePasteInput"),
    restorePasteBtn: document.getElementById("restorePasteBtn"),
    iosHomeModal: document.getElementById("iosHomeModal"),
    iosPasteInput: document.getElementById("iosPasteInput"),
    iosRestoreBtn: document.getElementById("iosRestoreBtn"),
    settingsImportBtn: document.getElementById("settingsImportBtn"),
    settingsClearTabBtn: document.getElementById("settingsClearTabBtn"),
    settingsRefreshBtn: document.getElementById("settingsRefreshBtn"),
    bannerRefreshBtn: document.getElementById("bannerRefreshBtn"),
    clearTabBtn: document.getElementById("clearTabBtn"),
    syncStatus: document.getElementById("syncStatus"),
    toast: document.getElementById("toast"),
  };

  let activeDash = normalizeDash(localStorage.getItem(DASH_KEY) || "kwd");
  let state = defaultState(activeDash);
  let viewDate = "";
  let dayExpensesOpen = true;
  let periodMode = "month";
  let toastTimer = null;
  let syncTimer = null;
  let booting = true;

  // Legacy single-ledger keys (pre dual-dashboard).
  const LEGACY_STORAGE_KEY = STORAGE_KEY_BASE;
  const LEGACY_BOOK_KEY = BOOK_KEY_BASE;

  function cloneExpenses(list) {
    if (!Array.isArray(list)) return [];
    return list.map((expense) =>
      expense && typeof expense === "object"
        ? {
            ...expense,
            subcategory: String(expense.subcategory || "").trim(),
          }
        : expense
    );
  }

  function expenseSubcategory(expense) {
    const sub = String(expense?.subcategory || "").trim();
    if (sub) return sub;
    const note = String(expense?.note || "").trim();
    if (note) return note;
    return "No subcategory";
  }

  function subcategoryOptions(category) {
    const key = String(category || "Other");
    const preset = SUBCATEGORIES[key] || SUBCATEGORIES.Other;
    const used = new Set(preset);
    for (const expense of state.expenses || []) {
      if ((expense.category || "Other") !== key) continue;
      const sub = String(expense.subcategory || "").trim();
      if (sub) used.add(sub);
    }
    return [...used];
  }

  function payloadMatchesDash(payload, id = activeDash) {
    if (!payload || typeof payload !== "object") return false;
    const dash = dashConfig(id);
    const marked = String(payload.dashboard || payload.d || "").toLowerCase();
    if (marked === "kwd" || marked === "inr") return marked === dash.id;
    const currency = String(payload.currency || payload.c || "").toUpperCase();
    if (currency === "KWD" || currency === "INR") return currency === dash.currency;
    // Legacy Kuwait snapshots had no dashboard marker.
    return dash.id === "kwd";
  }

  function rawPayloadMatchesDash(payload, id = activeDash) {
    if (!payload || typeof payload !== "object") return false;
    return payloadMatchesDash(payload, id);
  }

  function kuwaitExpenseIdSet() {
    try {
      const raw = localStorage.getItem(storageKey("kwd"));
      const parsed = raw ? JSON.parse(raw) : null;
      return new Set(
        (parsed?.expenses || []).map((expense) => expense && expense.id).filter(Boolean)
      );
    } catch {
      return new Set();
    }
  }

  function stripCopiedKuwaitExpenses(expenses) {
    const ids = kuwaitExpenseIdSet();
    const list = cloneExpenses(expenses);
    if (!ids.size) return list;
    return list.filter((expense) => !expense?.id || !ids.has(expense.id));
  }

  function sanitizeIndiaLedger(ledger) {
    if (!ledger || typeof ledger !== "object") return ledger;
    const kwdBudget = Number(
      (() => {
        try {
          const raw = localStorage.getItem(storageKey("kwd"));
          return raw ? JSON.parse(raw)?.budget : 0;
        } catch {
          return 0;
        }
      })()
    );
    const expenses = stripCopiedKuwaitExpenses(ledger.expenses);
    const budgetCopied =
      Number(ledger.budget) === kwdBudget && Number(kwdBudget) > 0;
    return {
      ...ledger,
      dashboard: "inr",
      currency: "INR",
      expenses,
      budget: budgetCopied
        ? dashConfig("inr").defaultBudget
        : readBudget(ledger.budget, dashConfig("inr").defaultBudget),
    };
  }

  function readBudget(value, fallback) {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) return n;
    const fb = Number(fallback);
    return Number.isFinite(fb) && fb > 0 ? fb : 0;
  }

  function normalizeState(parsed, id = activeDash) {
    const dash = dashConfig(id);
    const base = defaultState(id);
    return {
      ...base,
      ...(parsed || {}),
      dashboard: dash.id,
      currency: dash.currency,
      expenses: cloneExpenses(parsed?.expenses),
      updatedAt: Number(parsed?.updatedAt || 0),
      // Empty/missing budget must not collapse a ledger to zero.
      budget: readBudget(parsed?.budget, dash.defaultBudget),
      bookId: String(parsed?.bookId || ""),
      budgetByMonth: normalizeBudgetHistory(parsed?.budgetByMonth || parsed?.h),
    };
  }

  function normalizeBudgetHistory(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    for (const [key, value] of Object.entries(raw)) {
      if (!/^\d{4}-\d{2}$/.test(key)) continue;
      const amount = readBudget(value, 0);
      if (amount > 0) out[key] = amount;
    }
    return out;
  }

  function rememberMonthBudget(ym = monthKey(), budget = state.budget) {
    const month = String(ym || "").slice(0, 7);
    const amount = readBudget(budget, 0);
    if (!/^\d{4}-\d{2}$/.test(month) || amount <= 0) return;
    if (!state.budgetByMonth || typeof state.budgetByMonth !== "object") {
      state.budgetByMonth = {};
    }
    state.budgetByMonth[month] = amount;
  }

  function ensureBudgetHistory() {
    if (!state.budgetByMonth || typeof state.budgetByMonth !== "object") {
      state.budgetByMonth = {};
    }
    const current = readBudget(state.budget, dashConfig().defaultBudget);
    const months = new Set([monthKey(), monthKey(viewDate || toISODate())]);
    for (const expense of state.expenses || []) {
      if (expense?.date) months.add(String(expense.date).slice(0, 7));
    }
    let changed = false;
    for (const ym of months) {
      if (!state.budgetByMonth[ym]) {
        state.budgetByMonth[ym] = current;
        changed = true;
      }
    }
    if (changed && !booting) persistLocal();
  }

  function budgetForMonth(ym) {
    const stored = readBudget(state.budgetByMonth?.[ym], 0);
    if (stored > 0) return stored;
    return readBudget(state.budget, dashConfig().defaultBudget);
  }

  function shiftMonth(ym, delta) {
    const [year, month] = String(ym).split("-").map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }

  function trackedMonths() {
    ensureBudgetHistory();
    const keys = new Set(Object.keys(state.budgetByMonth || {}));
    for (const expense of state.expenses || []) {
      if (expense?.date) keys.add(String(expense.date).slice(0, 7));
    }
    keys.add(monthKey());
    const sorted = [...keys].filter((ym) => /^\d{4}-\d{2}$/.test(ym)).sort();
    if (!sorted.length) return [monthKey()];
    const months = [];
    let cursor = sorted[0];
    const end = sorted[sorted.length - 1] > monthKey() ? sorted[sorted.length - 1] : monthKey();
    while (cursor <= end) {
      months.push(cursor);
      cursor = shiftMonth(cursor, 1);
    }
    return months;
  }

  function spendForMonth(ym) {
    return sum(expensesForMonth(ym));
  }

  function periodDiff(spent, budget) {
    const difference = Number(spent || 0) - Number(budget || 0);
    const pct = budget > 0 ? (difference / budget) * 100 : 0;
    return { difference, pct };
  }

  function formatPct(pct) {
    const n = Number(pct) || 0;
    const rounded = Math.abs(n) >= 10 ? n.toFixed(0) : n.toFixed(1);
    if (n > 0) return `+${rounded}%`;
    if (n < 0) return `${rounded}%`;
    return "0%";
  }

  function otherDash(id = activeDash) {
    return normalizeDash(id) === "inr" ? "kwd" : "inr";
  }

  function bookIdForDash(id = activeDash) {
    const dashId = normalizeDash(id);
    return (
      localStorage.getItem(bookKey(dashId)) ||
      (dashId === "kwd" ? localStorage.getItem(LEGACY_BOOK_KEY) : "") ||
      ""
    );
  }

  /** If both dashboards were pointed at the same cloud book, split them. */
  function repairSharedBooks() {
    try {
      const kwdBook = bookIdForDash("kwd");
      const inrBook = bookIdForDash("inr");
      if (!kwdBook || !inrBook || kwdBook !== inrBook) return;

      const fresh = uid().replaceAll("-", "").slice(0, 12);
      const kwd = loadLocal("kwd");
      let inr = loadLocal("inr");
      const mirrored =
        expenseCount(kwd) > 0 &&
        expenseCount(inr) > 0 &&
        kwd.expenses.every((expense) =>
          inr.expenses.some((other) => expenseKey(expense) === expenseKey(other))
        );

      inr = {
        ...inr,
        bookId: fresh,
        dashboard: "inr",
        currency: "INR",
        expenses: mirrored ? [] : cloneExpenses(inr.expenses),
        updatedAt: Date.now(),
      };
      localStorage.setItem(bookKey("inr"), fresh);
      localStorage.setItem(storageKey("inr"), JSON.stringify(inr));
      localStorage.setItem(`${storageKey("inr")}.initialized`, "1");
      idbSet(`snapshot:inr`, inr);
      idbSet(`book:inr:${fresh}`, inr);
    } catch {
      // ignore
    }
  }

  function migrateLegacyLedger() {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      const kwdRaw = localStorage.getItem(storageKey("kwd"));
      if (!legacyRaw && !kwdRaw) return;

      let legacy = null;
      let kwd = null;
      try {
        legacy = legacyRaw ? normalizeState(JSON.parse(legacyRaw), "kwd") : null;
      } catch {
        legacy = null;
      }
      try {
        kwd = kwdRaw ? normalizeState(JSON.parse(kwdRaw), "kwd") : null;
      } catch {
        kwd = null;
      }

      const best = pickNewer(kwd, legacy, "kwd");
      if (!best) return;

      localStorage.setItem(storageKey("kwd"), JSON.stringify(best));
      if (best.bookId) {
        localStorage.setItem(bookKey("kwd"), best.bookId);
        localStorage.setItem(LEGACY_BOOK_KEY, best.bookId);
      } else {
        const legacyBook = localStorage.getItem(LEGACY_BOOK_KEY);
        if (legacyBook) localStorage.setItem(bookKey("kwd"), legacyBook);
      }
      localStorage.setItem(`${storageKey("kwd")}.initialized`, "1");
      localStorage.setItem(`${LEGACY_STORAGE_KEY}.initialized`, "1");
      // Keep legacy key as a backup of the richest Kuwait ledger.
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(best));
    } catch {
      // ignore
    }
  }

  function loadLocal(id = activeDash) {
    try {
      const raw = localStorage.getItem(storageKey(id));
      if (!raw) return defaultState(id);
      const normalized = normalizeState(JSON.parse(raw), id);
      return normalizeDash(id) === "inr" ? sanitizeIndiaLedger(normalized) : normalized;
    } catch {
      return defaultState(id);
    }
  }

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("no idb"));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb open failed"));
    });
  }

  async function idbGet(key) {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(key, value) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
  }

  function persistLocal({ allowEmpty = false } = {}) {
    if (activeDash === "inr") state = sanitizeIndiaLedger(state);
    const payload = exportPayload();
    const dashId = normalizeDash(payload.dashboard || activeDash);
    const existing = loadLocal(dashId);
    // Never overwrite a rich local ledger with an empty/fresh shell.
    if (
      !allowEmpty &&
      expenseCount(existing) > 0 &&
      expenseCount(payload) === 0 &&
      Number(existing.updatedAt || 0) >= Number(payload.updatedAt || 0)
    ) {
      return existing;
    }
    localStorage.setItem(storageKey(dashId), JSON.stringify(payload));
    localStorage.setItem(bookKey(dashId), payload.bookId);
    localStorage.setItem(DASH_KEY, dashId);
    localStorage.setItem(`${storageKey(dashId)}.initialized`, "1");
    // Durable last-known-good copy used when a truncated backup link fails.
    try {
      localStorage.setItem(`daybook.backup.${dashId}`, JSON.stringify(payload));
      if (payload.bookId) {
        localStorage.setItem(`daybook.backup.book.${payload.bookId}`, JSON.stringify(payload));
      }
    } catch {
      // ignore quota
    }
    // Keep legacy keys pointed at Kuwait so older shortcuts still open KWD data.
    if (dashId === "kwd") {
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(payload));
      localStorage.setItem(LEGACY_BOOK_KEY, payload.bookId);
      localStorage.setItem(`${LEGACY_STORAGE_KEY}.initialized`, "1");
      // Shared legacy IDB snapshot is Kuwait-only.
      idbSet("snapshot", payload);
      idbSet(`book:${payload.bookId}`, payload);
    }
    idbSet(`snapshot:${dashId}`, payload);
    idbSet(`book:${dashId}:${payload.bookId}`, payload);
    if (payload.bookId) idbSet(`export:${payload.bookId}`, payload);
    if (payload.bookId && payload.bookId !== "local") {
      rememberBookForHomescreen(payload.bookId, payload);
    }
    return payload;
  }

  function ensureBookId() {
    const otherBook = bookIdForDash(otherDash());
    if (
      !state.bookId ||
      state.bookId === "local" ||
      (otherBook && state.bookId === otherBook)
    ) {
      const owned =
        localStorage.getItem(bookKey()) ||
        (activeDash === "kwd" ? localStorage.getItem(LEGACY_BOOK_KEY) : "") ||
        "";
      state.bookId =
        owned && owned !== otherBook && owned !== "local"
          ? owned
          : uid().replaceAll("-", "").slice(0, 12);
    }
    localStorage.setItem(bookKey(), state.bookId);
    if (activeDash === "kwd") localStorage.setItem(LEGACY_BOOK_KEY, state.bookId);
    rememberBookForHomescreen(state.bookId);
    return state.bookId;
  }

  function expenseCount(s) {
    return Array.isArray(s?.expenses) ? s.expenses.length : 0;
  }

  function stateScore(s) {
    if (!s) return 0;
    return Number(s.updatedAt || 0) * 1000 + expenseCount(s);
  }

  function expenseKey(expense) {
    if (expense?.id) return `id:${expense.id}`;
    return `fp:${expense?.date || ""}|${expense?.amount || ""}|${expense?.category || ""}|${expense?.note || ""}|${expense?.createdAt || ""}`;
  }

  function mergeExpensePair(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    const aTime = Number(a.createdAt || 0);
    const bTime = Number(b.createdAt || 0);
    const newer = bTime >= aTime ? b : a;
    const older = newer === b ? a : b;
    return {
      ...older,
      ...newer,
      // Keep payment fields if only one side has them.
      payBy: newer.payBy || older.payBy || "cash",
      cardType:
        (newer.payBy || older.payBy) === "online"
          ? newer.cardType || older.cardType || "debit"
          : "",
      subcategory: String(newer.subcategory || older.subcategory || "").trim(),
    };
  }

  function mergeExpenses(aList, bList) {
    const map = new Map();
    for (const expense of [...(aList || []), ...(bList || [])]) {
      if (!expense || typeof expense !== "object") continue;
      const key = expenseKey(expense);
      map.set(key, mergeExpensePair(map.get(key), expense));
    }
    return [...map.values()].sort(
      (a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)
    );
  }

  function mergeLedgers(a, b, dashId = activeDash) {
    if (!a) return b ? normalizeState(b, dashId) : null;
    if (!b) return normalizeState(a, dashId);
    const left = normalizeState(a, dashId);
    const right = normalizeState(b, dashId);
    const newerMeta =
      Number(right.updatedAt || 0) >= Number(left.updatedAt || 0) ? right : left;
    const olderMeta = newerMeta === right ? left : right;
    const merged = normalizeState(
      {
        ...olderMeta,
        ...newerMeta,
        bookId: newerMeta.bookId || olderMeta.bookId || "",
        name: newerMeta.name || olderMeta.name || "",
        budget: readBudget(
          newerMeta.budget,
          readBudget(olderMeta.budget, dashConfig(dashId).defaultBudget)
        ),
        lastSummaryDate: newerMeta.lastSummaryDate || olderMeta.lastSummaryDate || "",
        budgetByMonth: {
          ...normalizeBudgetHistory(olderMeta.budgetByMonth),
          ...normalizeBudgetHistory(newerMeta.budgetByMonth),
        },
        expenses: mergeExpenses(left.expenses, right.expenses),
        updatedAt: Math.max(
          Number(left.updatedAt || 0),
          Number(right.updatedAt || 0)
        ),
      },
      dashId
    );
    return normalizeDash(dashId) === "inr" ? sanitizeIndiaLedger(merged) : merged;
  }

  function pickNewer(a, b, dashId = activeDash) {
    // Keep history from both sides; do not discard older expenses just because
    // a smaller ledger was saved more recently.
    return mergeLedgers(a, b, dashId);
  }

  function toISODate(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (type) => parts.find((p) => p.type === type)?.value;
    return `${get("year")}-${get("month")}-${get("day")}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function shiftISODate(iso, days) {
    const d = parseISODate(iso);
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function daysInMonth(iso) {
    const d = parseISODate(iso);
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  }

  function setViewDate(iso, { syncInputs = true, toggle = false } = {}) {
    const next = iso || toISODate();
    if (toggle && viewDate === next) {
      dayExpensesOpen = !dayExpensesOpen;
    } else {
      dayExpensesOpen = true;
      viewDate = next;
    }
    if (syncInputs) {
      if (els.viewDateInput) els.viewDateInput.value = viewDate;
      if (els.dateInput) els.dateInput.value = viewDate;
    }
    renderAll();
  }

  function monthKey(iso = toISODate()) {
    return iso.slice(0, 7);
  }

  function currencyDecimals(code) {
    return code === "KWD" || code === "BHD" || code === "OMR" ? 3 : 2;
  }

  function formatMoney(amount, withCode = true) {
    const decimals = currencyDecimals(state.currency);
    const n = Number(amount) || 0;
    const formatted = n.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return withCode ? `${state.currency} ${formatted}` : formatted;
  }

  function formatLongDate(iso) {
    return parseISODate(iso).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function formatShortDate(iso) {
    return parseISODate(iso).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  function uid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function expensesForDate(iso) {
    return state.expenses
      .filter((e) => e.date === iso)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function expensesForMonth(ym = monthKey()) {
    return state.expenses.filter((e) => e.date.startsWith(ym));
  }

  function sum(list) {
    return list.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  }

  function daysLeftInMonth(iso = toISODate()) {
    const d = parseISODate(iso);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return Math.max(1, end - d.getDate() + 1);
  }

  function getTotals(iso = toISODate()) {
    const todaySpend = sum(expensesForDate(iso));
    const monthSpend = sum(expensesForMonth(monthKey(iso)));
    const monthBudget = budgetForMonth(monthKey(iso));
    const remaining = monthBudget - monthSpend;
    const usedRatio = monthBudget > 0 ? Math.min(1, Math.max(0, monthSpend / monthBudget)) : 0;
    return { todaySpend, monthSpend, remaining, usedRatio };
  }

  function exportPayload() {
    const dash = dashConfig();
    const expenses =
      dash.id === "inr"
        ? stripCopiedKuwaitExpenses(state.expenses)
        : cloneExpenses(state.expenses);
    return {
      bookId: ensureBookId(),
      dashboard: dash.id,
      budget:
        dash.id === "inr"
          ? sanitizeIndiaLedger({ ...state, expenses }).budget
          : state.budget,
      currency: dash.currency,
      name: state.name,
      expenses,
      lastSummaryDate: state.lastSummaryDate,
      updatedAt: Number(state.updatedAt || 0),
      budgetByMonth: normalizeBudgetHistory(state.budgetByMonth),
    };
  }

  function compactPayload(payload) {
    const full = payload || exportPayload();
    return {
      v: 1,
      b: full.bookId || "",
      d: full.dashboard === "inr" ? "inr" : "kwd",
      u: Number(full.budget || 0),
      c: full.currency || "",
      n: full.name || "",
      s: full.lastSummaryDate || "",
      t: Number(full.updatedAt || 0),
      h: normalizeBudgetHistory(full.budgetByMonth),
      e: (full.expenses || []).map((x) => [
        x.id || "",
        Number(x.amount || 0),
        x.category || "Other",
        x.note || "",
        x.date || "",
        x.payBy === "online" ? 1 : 0,
        x.cardType === "credit" ? 2 : x.cardType === "debit" ? 1 : 0,
        Number(x.createdAt || 0),
        x.subcategory || "",
      ]),
    };
  }

  function expandCompactPayload(compact) {
    if (!compact || typeof compact !== "object") return null;
    if (!Array.isArray(compact.e) && !compact.expenses) return null;
    if (Array.isArray(compact.expenses)) return compact;
    const dash = compact.d === "inr" ? "inr" : "kwd";
    return {
      bookId: compact.b || "",
      dashboard: dash,
      budget: Number(compact.u || 0),
      currency: compact.c || (dash === "inr" ? "INR" : "KWD"),
      name: compact.n || "",
      lastSummaryDate: compact.s || "",
      updatedAt: Number(compact.t || 0),
      budgetByMonth: normalizeBudgetHistory(compact.h),
      expenses: (compact.e || []).map((row) => ({
        id: row[0] || uid(),
        amount: Number(row[1] || 0),
        category: row[2] || "Other",
        note: row[3] || "",
        date: row[4] || "",
        payBy: row[5] === 1 ? "online" : "cash",
        cardType: row[6] === 2 ? "credit" : row[6] === 1 ? "debit" : "",
        createdAt: Number(row[7] || 0),
        subcategory: String(row[8] || "").trim(),
      })),
    };
  }

  function bytesToBase64Url(bytes) {
    let binary = "";
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }

  function base64UrlToBytes(text) {
    const padded = text.replaceAll("-", "+").replaceAll("_", "/");
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    const binary = atob(padded + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function compressBytes(json) {
    if (!globalThis.CompressionStream) {
      return `j.${bytesToBase64Url(new TextEncoder().encode(json))}`;
    }
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"));
    const buffer = await new Response(stream).arrayBuffer();
    return `g.${bytesToBase64Url(new Uint8Array(buffer))}`;
  }

  async function compressPayload(payload, { compact = false } = {}) {
    const body = compact ? compactPayload(payload) : payload || exportPayload();
    const json = JSON.stringify(body);
    const token = await compressBytes(json);
    return compact ? `c${token}` : token;
  }

  async function decompressPayload(token) {
    if (!token) return null;
    const cleaned = String(token).trim();
    // Messengers sometimes append junk or truncate mid-token.
    if (cleaned.length < 8) return null;
    let compact = false;
    let raw = cleaned;
    if (raw.startsWith("c") && (raw[1] === "g" || raw[1] === "j")) {
      compact = true;
      raw = raw.slice(1);
    }
    const dot = raw.indexOf(".");
    const kind = dot > 0 ? raw.slice(0, dot) : "";
    const data = dot > 0 ? raw.slice(dot + 1) : raw;
    if (!data) return null;
    try {
      const bytes = base64UrlToBytes(data);
      let parsed = null;
      if (kind === "j" || !kind) {
        try {
          parsed = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
          if (kind === "j") return null;
        }
      }
      if (!parsed && (kind === "g" || !kind) && globalThis.DecompressionStream) {
        const stream = new Blob([bytes])
          .stream()
          .pipeThrough(new DecompressionStream("gzip"));
        const text = await new Response(stream).text();
        parsed = JSON.parse(text);
      }
      if (!parsed) return null;
      return compact || parsed.v === 1 ? expandCompactPayload(parsed) : parsed;
    } catch {
      return null;
    }
  }

  function buildSyncLink(payloadToken) {
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("dash", activeDash);
    url.searchParams.set("book", ensureBookId());
    // Keep payload in the query string (not hash) so copied/shared links
    // still restore data in messengers that strip #fragments.
    if (payloadToken) url.searchParams.set("d", payloadToken);
    return url.toString();
  }

  function bookOnlyLink() {
    return buildSyncLink(null);
  }

  async function syncLink() {
    const token = await compressPayload(exportPayload());
    return buildSyncLink(token);
  }

  // iPhone Home Screen apps have isolated storage from Chrome/Safari.
  // The icon URL itself must carry a compact packed ledger.
  const HOME_SCREEN_URL_MAX = 2200;
  const isIOS =
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.navigator.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;

  async function homescreenLink() {
    const compactToken = await compressPayload(exportPayload(), { compact: true });
    const compactUrl = buildSyncLink(compactToken);
    if (compactUrl.length <= HOME_SCREEN_URL_MAX) return compactUrl;
    const share = await syncLink();
    if (share.length <= HOME_SCREEN_URL_MAX) return share;
    return bookOnlyLink();
  }

  async function updateAddressBar({ preferHomescreen = true } = {}) {
    const share = await syncLink();
    const shortcut = preferHomescreen ? await homescreenLink() : bookOnlyLink();
    history.replaceState(null, "", shortcut);
    if (els.syncLinkInput) els.syncLinkInput.value = share;
    if (els.syncBanner) els.syncBanner.hidden = true;
    return share;
  }

  function syncIosBanner() {
    if (!els.syncBanner) return;
    const copy = els.syncBanner.querySelector("[data-ios-help]");
    if (!isIOS) {
      if (copy) copy.hidden = true;
      return;
    }
    if (copy) copy.hidden = false;
  }

  function syncRestorePanel() {
    // Import/export stays inside Budget. Do not put it back on the dashboard.
    if (els.restorePanel) els.restorePanel.hidden = true;
    if (els.syncBanner) els.syncBanner.hidden = true;
    if (els.topImportBtn) els.topImportBtn.hidden = true;
    if (els.refreshAppBtn) els.refreshAppBtn.hidden = false;
  }

  async function refreshHomeScreenApp() {
    persistLocal();
    showToast("Checking for Daybook updates…");
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }
    } catch {
      // ignore
    }
    // Bust caches for the next load.
    const next = new URL(location.href);
    next.searchParams.set("refresh", String(Date.now()));
    setTimeout(() => {
      location.replace(next.toString());
    }, 250);
  }

  function dismissRestorePanel() {
    localStorage.setItem("daybook.restoreDismissed", "1");
    syncRestorePanel();
  }

  function openImportPicker() {
    if (!els.importFileInput) {
      showToast("Import not available — hard refresh Daybook");
      return;
    }
    try {
      els.importFileInput.value = "";
      els.importFileInput.click();
    } catch {
      showToast("Use the file chooser under Import Daybook file");
      els.importFileInput.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function mintBookId(avoidIds = []) {
    let next = uid().replaceAll("-", "").slice(0, 12);
    const blocked = new Set(avoidIds.filter(Boolean));
    while (blocked.has(next)) {
      next = uid().replaceAll("-", "").slice(0, 12);
    }
    return next;
  }

  function writeDashLedger(dashId, ledger, { mergeWithExisting = true } = {}) {
    const id = normalizeDash(dashId);
    const incoming = normalizeState(ledger, id);
    const existing = loadLocal(id);
    let next = mergeWithExisting ? mergeLedgers(existing, incoming, id) : incoming;
    next = normalizeState(next, id);
    const otherBook = bookIdForDash(otherDash(id));
    if (!mergeWithExisting) {
      // Replace/clear must mint a fresh book id so old cloud/IDB snapshots
      // for a contaminated book cannot merge themselves back in.
      next.bookId = mintBookId([
        otherBook,
        existing.bookId,
        incoming.bookId,
        bookIdForDash(id),
      ]);
    } else if (!next.bookId || next.bookId === "local" || next.bookId === otherBook) {
      next.bookId =
        (existing.bookId && existing.bookId !== otherBook && existing.bookId !== "local"
          ? existing.bookId
          : "") || mintBookId([otherBook, incoming.bookId]);
    }
    next.dashboard = id;
    next.currency = dashConfig(id).currency;
    next.budget = readBudget(next.budget, dashConfig(id).defaultBudget);
    next.updatedAt = Math.max(Number(next.updatedAt || 0), Date.now());
    localStorage.setItem(storageKey(id), JSON.stringify(next));
    localStorage.setItem(bookKey(id), next.bookId);
    localStorage.setItem(`${storageKey(id)}.initialized`, "1");
    try {
      localStorage.setItem(`daybook.backup.${id}`, JSON.stringify(next));
      localStorage.setItem(`daybook.backup.book.${next.bookId}`, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (id === "kwd") {
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(next));
      localStorage.setItem(LEGACY_BOOK_KEY, next.bookId);
      localStorage.setItem(`${LEGACY_STORAGE_KEY}.initialized`, "1");
      idbSet("snapshot", next);
      idbSet(`book:${next.bookId}`, next);
    }
    idbSet(`snapshot:${id}`, next);
    idbSet(`book:${id}:${next.bookId}`, next);
    idbSet(`export:${next.bookId}`, next);
    return next;
  }

  function isDualBackup(payload) {
    return Boolean(
      payload &&
        typeof payload === "object" &&
        payload.ledgers &&
        typeof payload.ledgers === "object" &&
        (payload.ledgers.kwd || payload.ledgers.inr)
    );
  }

  function backupHasExpenses(payload) {
    if (!payload || typeof payload !== "object") return false;
    if (isDualBackup(payload)) {
      return (
        expenseCount(payload.ledgers.kwd) > 0 || expenseCount(payload.ledgers.inr) > 0
      );
    }
    return expenseCount(payload) > 0;
  }

  let importQuietUntil = 0;

  function pauseCloudPull(ms = 60000) {
    importQuietUntil = Date.now() + ms;
  }

  async function showLedgerAfterImport(stayOn) {
    // Do NOT call loadDashboardLedger here — it re-merges cloud/SW snapshots
    // and can bring contaminated expenses right back after a clean import.
    activeDash = normalizeDash(stayOn);
    localStorage.setItem(DASH_KEY, activeDash);
    state = normalizeState(loadLocal(activeDash), activeDash);
    ensureBookId();
    localStorage.setItem("daybook.restoreDismissed", "1");
    pauseCloudPull();
    await updateAddressBar({ preferHomescreen: true });
    await updateDynamicManifest({ forcePayload: true });
    renderAll();
    syncRestorePanel();
    closeModal("iosHome");
  }

  function detectFileDash(payload, dashHint = "") {
    if (dashHint === "kwd" || dashHint === "inr") return dashHint;
    const marked = String(payload?.dashboard || "").toLowerCase();
    if (marked === "kwd" || marked === "inr") return marked;
    const currency = String(payload?.currency || "").toUpperCase();
    if (currency === "INR") return "inr";
    if (currency === "KWD") return "kwd";
    return "";
  }

  async function applyRestoredPayload(payload, { dash = "", book = "" } = {}) {
    if (!payload || typeof payload !== "object") return false;
    const stayOn = activeDash;

    // New format: both Kuwait and India in one file — replace each non-empty slot.
    if (isDualBackup(payload)) {
      const restored = [];
      for (const id of ["kwd", "inr"]) {
        const ledger = payload.ledgers[id];
        if (!ledger || typeof ledger !== "object") continue;
        if (expenseCount(ledger) === 0) continue;
        writeDashLedger(
          id,
          {
            ...ledger,
            dashboard: id,
            currency: dashConfig(id).currency,
          },
          { mergeWithExisting: false }
        );
        restored.push(
          `${id.toUpperCase()} ${expenseCount(ledger)}`
        );
      }
      await showLedgerAfterImport(stayOn);
      showToast(
        restored.length
          ? `Replaced ${restored.join(" · ")} — tabs stay separate`
          : "Backup had no expenses to restore"
      );
      return restored.length > 0;
    }

    // Old single-ledger file:
    // - If the file clearly belongs to Kuwait or India, restore THAT tab only.
    // - Otherwise restore into the open tab.
    // Always REPLACE (no merge) so contaminated history cannot stick around.
    const fileDash = detectFileDash(payload, normalizeDash(dash || ""));
    const targetDash = fileDash || stayOn;
    const tagged = {
      ...payload,
      dashboard: targetDash,
      currency: dashConfig(targetDash).currency,
      // bookId is reminted inside writeDashLedger(replace) so old cloud mixes stay out.
      bookId: book && book !== "local" ? book : payload.bookId || "",
      expenses: cloneExpenses(payload.expenses),
    };
    writeDashLedger(targetDash, tagged, { mergeWithExisting: false });
    await showLedgerAfterImport(targetDash === stayOn ? stayOn : targetDash);
    const kwdN = expenseCount(loadLocal("kwd"));
    const inrN = expenseCount(loadLocal("inr"));
    showToast(
      `Replaced ${dashConfig(targetDash).label} with ${expenseCount(loadLocal(targetDash))} expenses · KWD ${kwdN} / INR ${inrN}`
    );
    return expenseCount(loadLocal(targetDash)) > 0;
  }

  async function clearActiveDashboard() {
    const id = activeDash;
    const otherBook = bookIdForDash(otherDash(id));
    const blank = {
      ...defaultState(id),
      bookId: mintBookId([otherBook]),
      updatedAt: Date.now(),
    };
    writeDashLedger(id, blank, { mergeWithExisting: false });
    state = blank;
    pauseCloudPull();
    await updateAddressBar({ preferHomescreen: true });
    renderAll();
    syncRestorePanel();
    showToast(`${dashConfig(id).label} tab cleared — Import your correct file now`);
  }

  function extractBackupFromText(raw) {
    const text = String(raw || "").trim();
    if (!text) return null;

    // Raw JSON export
    if (text.startsWith("{")) {
      try {
        return { payload: JSON.parse(text), book: "", dash: "" };
      } catch {
        // continue
      }
    }

    let packed = "";
    let book = "";
    let dash = "";
    try {
      const url = new URL(text.replace(/\s+/g, ""), location.href);
      packed = url.searchParams.get("d") || "";
      book = url.searchParams.get("book") || "";
      dash = url.searchParams.get("dash") || "";
      if (!packed && url.hash.startsWith("#d=")) packed = url.hash.slice(3);
    } catch {
      // ignore
    }

    if (!packed) {
      const match =
        text.match(/[?&]d=([^&\s#]+)/i) ||
        text.match(/#d=([^\s]+)/i) ||
        text.match(/\b((?:c)?[gj]\.[A-Za-z0-9_-]+)/);
      if (match) {
        try {
          packed = decodeURIComponent(match[1]);
        } catch {
          packed = match[1];
        }
      }
    }

    if (!packed && text.includes(".")) {
      packed = text.replace(/^d=/i, "").replace(/\s+/g, "");
    }

    return packed ? { packed, book, dash } : null;
  }

  async function restoreFromPastedLink(raw) {
    const extracted = extractBackupFromText(raw);
    if (!extracted) {
      showToast("Paste the Chrome backup link or exported JSON");
      return false;
    }
    if (extracted.payload) {
      if (!backupHasExpenses(extracted.payload)) {
        showToast("That JSON has no expenses");
        return false;
      }
      return applyRestoredPayload(extracted.payload, {
        book: extracted.payload.bookId || "",
        dash: extracted.payload.dashboard || "",
      });
    }
    const payload = await decompressPayload(extracted.packed);
    if (!payload || !backupHasExpenses(payload)) {
      showToast("Could not read that backup — use Export/Import file instead");
      return false;
    }
    return applyRestoredPayload(payload, {
      book: extracted.book || payload.bookId || "",
      dash: extracted.dash || payload.dashboard || "",
    });
  }

  function buildExportBundle() {
    persistLocal();
    const current = exportPayload();
    const kwd =
      activeDash === "kwd" ? current : normalizeState(loadLocal("kwd"), "kwd");
    const inr =
      activeDash === "inr" ? current : normalizeState(loadLocal("inr"), "inr");
    return {
      version: 2,
      exportedAt: Date.now(),
      active: activeDash,
      ledgers: {
        kwd: {
          ...kwd,
          dashboard: "kwd",
          currency: "KWD",
        },
        inr: {
          ...inr,
          dashboard: "inr",
          currency: "INR",
        },
      },
    };
  }

  async function exportDaybookFile() {
    const bundle = buildExportBundle();
    const json = `${JSON.stringify(bundle, null, 2)}\n`;
    const filename = `daybook-both-${bundle.exportedAt || Date.now()}.json`;
    const file = new File([json], filename, { type: "application/json" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: "Daybook backup",
          text: "Daybook Kuwait + India backup file",
        });
        showToast("Saved Kuwait + India backup");
        return true;
      } catch (err) {
        if (err && err.name === "AbortError") return false;
      }
    }

    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Downloaded Kuwait + India backup file");
    return true;
  }

  async function importDaybookFile(file) {
    if (!file) return false;
    try {
      const text = await file.text();
      const extracted = extractBackupFromText(text);
      if (extracted?.payload) {
        if (!backupHasExpenses(extracted.payload)) {
          showToast("That JSON has no expenses");
          return false;
        }
        return applyRestoredPayload(extracted.payload, {
          book: extracted.payload.bookId || "",
          dash: extracted.payload.dashboard || "",
        });
      }
      if (extracted?.packed) {
        const payload = await decompressPayload(extracted.packed);
        if (payload && backupHasExpenses(payload)) {
          return applyRestoredPayload(payload, {
            book: extracted.book || payload.bookId || "",
            dash: extracted.dash || payload.dashboard || "",
          });
        }
      }
      showToast("That file is not a Daybook backup");
      return false;
    } catch {
      showToast("Could not read that file");
      return false;
    }
  }

  async function restoreFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      return restoreFromPastedLink(text);
    } catch {
      showToast("Clipboard blocked — paste into the box, then tap Restore");
      els.restorePasteInput?.focus();
      return false;
    }
  }

  async function prepareHomescreenIcon() {
    // On iPhone the reliable bridge is a shared JSON file, not Add to Home Screen URL.
    if (isIOS) return exportDaybookFile();
    persistLocal();
    const link = await homescreenLink();
    history.replaceState(null, "", link);
    await updateDynamicManifest({ forcePayload: true });
    if (els.syncLinkInput) els.syncLinkInput.value = link;
    if (els.syncBanner) els.syncBanner.hidden = true;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // ignore
    }
    showToast("URL ready — now tap browser menu → Add to Home Screen");
    return link;
  }

  async function copySyncLink() {
    persistLocal();
    const link = await updateAddressBar({ preferHomescreen: true });
    try {
      await navigator.clipboard.writeText(link);
      showToast("Full backup link copied — open this exact link to restore");
    } catch {
      if (els.syncLinkInput) {
        els.syncLinkInput.focus();
        els.syncLinkInput.select();
      }
      showToast("Select and copy the full backup link from the box");
    }
  }

  async function refreshFromCloud({ render = true } = {}) {
    if (Date.now() < importQuietUntil) return false;
    const dashId = activeDash;
    const bookId = state.bookId || localStorage.getItem(bookKey(dashId)) || "";
    if (!bookId) return false;
    // Never pull the other dashboard's cloud book into this tab.
    const otherBook = bookIdForDash(otherDash(dashId));
    if (otherBook && bookId === otherBook) return false;
    try {
      const remote = await loadFromGithub(bookId, dashId);
      if (!remote) return false;
      if (!payloadMatchesDash(remote, dashId)) return false;
      const changed = applyPayload(remote, { force: false, dashId });
      if (changed && render && !booting) renderAll();
      return changed;
    } catch {
      return false;
    }
  }

  function repairCopiedKuwaitRows() {
    try {
      const raw = localStorage.getItem(storageKey("inr"));
      if (!raw) return false;
      const inr = JSON.parse(raw);
      const next = sanitizeIndiaLedger({
        ...inr,
        expenses: cloneExpenses(inr.expenses),
      });
      const changed =
        expenseCount(next) !== expenseCount(inr) ||
        Number(next.budget) !== Number(inr.budget) ||
        String(inr.currency || "").toUpperCase() !== "INR" ||
        String(inr.dashboard || "").toLowerCase() !== "inr";
      if (!changed) return false;
      next.updatedAt = Date.now();
      localStorage.setItem(storageKey("inr"), JSON.stringify(next));
      localStorage.setItem("daybook.backup.inr", JSON.stringify(next));
      if (next.bookId) {
        localStorage.setItem(`daybook.backup.book.${next.bookId}`, JSON.stringify(next));
      }
      idbSet("snapshot:inr", next);
      if (next.bookId) idbSet(`book:inr:${next.bookId}`, next);
      return true;
    } catch {
      return false;
    }
  }

  function applyPayload(payload, { force = false, dashId = activeDash } = {}) {
    if (!payload || typeof payload !== "object") return false;
    const targetDash = normalizeDash(dashId);
    // Never blend Kuwait and India snapshots, even on a forced Home Screen restore.
    if (!payloadMatchesDash(payload, targetDash)) return false;
    if (targetDash !== activeDash) return false;

    const incoming = normalizeState(
      targetDash === "inr" ? sanitizeIndiaLedger(payload) : payload,
      targetDash
    );
    const localCount = expenseCount(state);
    const incomingCount = expenseCount(incoming);

    // Never replace a richer local book with an empty payload.
    if (!force && localCount > 0 && incomingCount === 0) {
      return false;
    }

    const beforeCount = localCount;
    const beforeUpdated = Number(state.updatedAt || 0);
    const beforeBudget = Number(state.budget || 0);
    const merged = mergeLedgers(state, incoming, targetDash);
    const otherBook = bookIdForDash(otherDash(targetDash));
    let nextBook = state.bookId || "";
    if (
      incoming.bookId &&
      (force || payloadMatchesDash(payload, targetDash) || localCount === 0)
    ) {
      nextBook = incoming.bookId;
    }
    if (otherBook && nextBook === otherBook) {
      nextBook = state.bookId && state.bookId !== otherBook ? state.bookId : "";
    }
    state = {
      ...merged,
      dashboard: targetDash,
      currency: dashConfig(targetDash).currency,
      bookId: nextBook,
      budget: readBudget(
        merged.budget,
        readBudget(beforeBudget, dashConfig(targetDash).defaultBudget)
      ),
    };
    if (targetDash === "inr") state = sanitizeIndiaLedger(state);
    ensureBookId();
    persistLocal({ allowEmpty: force && incomingCount === 0 && localCount === 0 });
    return (
      force ||
      expenseCount(state) !== beforeCount ||
      Number(state.updatedAt || 0) !== beforeUpdated ||
      Number(state.budget || 0) !== beforeBudget
    );
  }

  async function saveState({ quiet = false } = {}) {
    ensureBookId();
    state.updatedAt = Date.now();
    persistLocal();
    await updateAddressBar();
    await updateDynamicManifest();
    queueCloudMirror();
  }

  function queueCloudMirror() {
    clearTimeout(syncTimer);
    // Capture this dashboard's payload now so a later tab switch cannot
    // upload or merge Kuwait data into India (or the reverse).
    const dashId = activeDash;
    const snapshot = exportPayload();
    syncTimer = setTimeout(() => {
      mirrorToGithub(snapshot, dashId).catch(() => {});
    }, 350);
  }

  function setSyncStatus(text) {
    if (els.syncStatus) els.syncStatus.textContent = text;
  }

  async function loadSyncConfig() {
    try {
      const response = await fetch(`./sync-config.json?ts=${Date.now()}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const config = await response.json();
      const list = Array.isArray(config?.syncApis)
        ? config.syncApis.filter((u) => typeof u === "string" && u.startsWith("http"))
        : [];
      if (list.length) syncApis = list;
    } catch {
      // keep defaults
    }
  }

  async function mirrorToGithub(seedPayload, dashId = activeDash) {
    const expectedDash = normalizeDash(dashId);
    let payload = {
      ...(seedPayload || exportPayload()),
      dashboard: expectedDash,
      currency: dashConfig(expectedDash).currency,
    };
    if (expectedDash === activeDash) setSyncStatus("Cloud backup: saving…");
    try {
      // Merge with the latest cloud copy first so a partial device never
      // wipes history that still only exists remotely. Skip during import
      // quiet so a contaminated remote cannot undo a replace import.
      const remote =
        Date.now() < importQuietUntil
          ? null
          : await loadFromGithub(payload.bookId, expectedDash);
      if (
        remote &&
        payloadMatchesDash(remote, expectedDash) &&
        String(remote.bookId || payload.bookId) === String(payload.bookId || "")
      ) {
        const merged = mergeLedgers(remote, payload, expectedDash);
        // Only write back into the live UI when this dashboard is still open.
        if (
          expectedDash === activeDash &&
          expenseCount(merged) > expenseCount(state)
        ) {
          state = {
            ...merged,
            dashboard: expectedDash,
            currency: dashConfig(expectedDash).currency,
            bookId: payload.bookId,
          };
          persistLocal();
          if (!booting) renderAll();
        } else if (expectedDash !== activeDash) {
          // Persist richer cloud merge into the inactive dashboard's slot only.
          const parked = {
            ...merged,
            dashboard: expectedDash,
            currency: dashConfig(expectedDash).currency,
            bookId: payload.bookId,
          };
          localStorage.setItem(storageKey(expectedDash), JSON.stringify(parked));
          localStorage.setItem(bookKey(expectedDash), payload.bookId);
          idbSet(`snapshot:${expectedDash}`, parked);
          idbSet(`book:${expectedDash}:${payload.bookId}`, parked);
        }
        payload = {
          ...merged,
          bookId: payload.bookId,
          dashboard: expectedDash,
          currency: dashConfig(expectedDash).currency,
        };
      }
    } catch {
      // ignore offline merge failures
    }

    try {
      sessionStorage.setItem(`daybook.cloud.${payload.bookId}`, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }

    // Write to every known sync API (first success is enough for status).
    for (const api of syncApis) {
      try {
        const response = await fetch(`${api}/books/${payload.bookId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "Bypass-Tunnel-Reminder": "true",
          },
          body: JSON.stringify(payload),
        });
        if (response.ok) {
          if (expectedDash === activeDash) {
            state.cloudSyncedAt = Date.now();
            setSyncStatus("Cloud backup: saved");
          }
          return true;
        }
      } catch {
        // try next endpoint
      }
    }

    // Fallback: write daybook/cloud/{id}.json on daybook-data via Contents API.
    try {
      const token = (localStorage.getItem("daybook.ghToken") || "").trim();
      if (!token) return false;
      const path = `daybook/cloud/${payload.bookId}.json`;
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(payload, null, 2))));
      let sha;
      try {
        const existing = await fetch(
          `${REPO_API}/contents/${path}?ref=${CLOUD_BRANCH}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
            },
          }
        );
        if (existing.ok) {
          const body = await existing.json();
          sha = body.sha;
        }
      } catch {
        // create new file
      }
      const response = await fetch(`${REPO_API}/contents/${path}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: `chore(daybook): sync ${payload.bookId}`,
          content,
          branch: CLOUD_BRANCH,
          ...(sha ? { sha } : {}),
        }),
      });
      if (response.ok) {
        if (expectedDash === activeDash) {
          state.cloudSyncedAt = Date.now();
          setSyncStatus("Cloud backup: saved");
        }
        // Also notify Actions path for redundancy (writes same branch).
        fetch(`${REPO_API}/dispatches`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            event_type: "daybook-save",
            client_payload: { book_id: payload.bookId, payload },
          }),
        }).catch(() => {});
        return true;
      }
    } catch {
      // fall through
    }
    if (expectedDash === activeDash) {
      setSyncStatus(
        "Cloud backup: offline — your backup link still holds the latest save"
      );
    }
    return false;
  }

  async function loadFromGithub(bookId, dashId = activeDash) {
    if (!bookId) return null;
    const targetDash = normalizeDash(dashId);
    // Never load the other dashboard's cloud book into this one.
    const otherBook = bookIdForDash(otherDash(targetDash));
    if (otherBook && bookId === otherBook) return null;

    let best = null;
    const consider = (raw) => {
      if (!raw || typeof raw !== "object") return;
      if (!payloadMatchesDash(raw, targetDash)) return;
      best = pickNewer(best, normalizeState(raw, targetDash), targetDash);
    };

    for (const api of syncApis) {
      try {
        const live = await fetch(`${api}/books/${bookId}`, {
          headers: { "Bypass-Tunnel-Reminder": "true" },
          cache: "no-store",
        });
        if (live.ok) consider(await live.json());
      } catch {
        // try next
      }
    }
    const urls = [
      `${CLOUD_BASE}/${bookId}.json?ts=${Date.now()}`,
      `https://cdn.jsdelivr.net/gh/ansrkian-gif/my-chit@daybook-data/daybook/cloud/${bookId}.json?ts=${Date.now()}`,
      // Legacy path while older clients still wrote to main.
      `https://raw.githubusercontent.com/ansrkian-gif/my-chit/main/daybook/cloud/${bookId}.json?ts=${Date.now()}`,
    ];
    for (const url of urls) {
      try {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) continue;
        consider(await response.json());
      } catch {
        // try next
      }
    }
    return best;
  }

  function postToServiceWorker(message) {
    const send = (worker) => {
      try {
        worker?.postMessage(message);
      } catch {
        // ignore
      }
    };
    if (navigator.serviceWorker?.controller) {
      send(navigator.serviceWorker.controller);
      return;
    }
    if (navigator.serviceWorker) {
      navigator.serviceWorker.ready
        .then((reg) => send(reg.active))
        .catch(() => {});
    }
  }

  function rememberBookForHomescreen(bookId, payload = null) {
    if (!bookId || bookId === "local") return;
    const dashId = activeDash;
    // Avoid exportPayload() here — it calls ensureBookId() and would recurse.
    const snap = payload || {
      bookId,
      dashboard: dashId,
      budget: state.budget,
      currency: dashConfig(dashId).currency,
      name: state.name,
      expenses: cloneExpenses(state.expenses),
      lastSummaryDate: state.lastSummaryDate,
      updatedAt: Number(state.updatedAt || 0),
    };
    try {
      const path = location.pathname.replace(/\/index\.html$/, "/");
      const cookiePath = path.endsWith("/") ? path : `${path}/`;
      document.cookie =
        `daybook_book=${encodeURIComponent(bookId)}; Path=${cookiePath}; Max-Age=31536000; SameSite=Lax`;
      document.cookie =
        `daybook_book_${dashId}=${encodeURIComponent(bookId)}; Path=${cookiePath}; Max-Age=31536000; SameSite=Lax`;
      document.cookie =
        `daybook_dash=${encodeURIComponent(dashId)}; Path=${cookiePath}; Max-Age=31536000; SameSite=Lax`;
    } catch {
      // ignore
    }
    postToServiceWorker({
      type: "daybook-set-book",
      bookId,
      dash: dashId,
    });
    // Shared with the Home Screen icon even when standalone storage differs.
    postToServiceWorker({
      type: "daybook-set-snapshot",
      bookId,
      dash: dashId,
      payload: snap,
    });
  }

  async function updateDynamicManifest({ forcePayload = false } = {}) {
    try {
      const bookId = ensureBookId();
      const dash = dashConfig();
      rememberBookForHomescreen(bookId);
      const start = new URL(`?dash=${dash.id}&book=${bookId}`, location.href);
      start.hash = "";
      // Prefer embedding the packed ledger so Install/Add to Home Screen
      // opens with December data even in a fresh standalone storage bucket.
      try {
        const token = await compressPayload(exportPayload(), { compact: true });
        const withPayload = new URL(start);
        withPayload.searchParams.set("d", token);
        withPayload.searchParams.set("from", "homescreen");
        if (forcePayload || withPayload.toString().length <= HOME_SCREEN_URL_MAX) {
          start.search = withPayload.search;
        } else {
          start.searchParams.set("from", "homescreen");
        }
      } catch {
        start.searchParams.set("from", "homescreen");
      }
      const scope = new URL("./", location.href);
      const manifest = {
        name: `Daybook · ${dash.label}`,
        short_name: `Daybook ${dash.currency}`,
        description: "Track daily expenses and stay within your budget.",
        id: `${scope.pathname}?dash=${dash.id}&book=${bookId}`,
        start_url: `${start.pathname}${start.search}`,
        scope: scope.pathname,
        display: "standalone",
        background_color: "#12101C",
        theme_color: "#12101C",
        lang: "en",
        icons: [
          {
            src: new URL("icon.svg", location.href).href,
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      };
      const blob = new Blob([JSON.stringify(manifest)], {
        type: "application/manifest+json",
      });
      const url = URL.createObjectURL(blob);
      let link = document.querySelector('link[rel="manifest"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "manifest";
        document.head.appendChild(link);
      }
      link.href = url;
    } catch {
      // ignore
    }
  }

  function showToast(message) {
    els.toast.hidden = false;
    els.toast.textContent = message;
    requestAnimationFrame(() => els.toast.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
      setTimeout(() => {
        els.toast.hidden = true;
      }, 300);
    }, 2400);
  }

  function modalEl(which) {
    if (which === "summary") return els.summaryModal;
    if (which === "edit") return els.editModal;
    if (which === "add") return els.addModal;
    if (which === "iosHome") return els.iosHomeModal;
    if (which === "category") return els.categoryModal;
    return els.settingsModal;
  }

  function syncModalBodyClass() {
    const open =
      !els.summaryModal.hidden ||
      !els.settingsModal.hidden ||
      (els.addModal && !els.addModal.hidden) ||
      (els.editModal && !els.editModal.hidden) ||
      (els.iosHomeModal && !els.iosHomeModal.hidden) ||
      (els.categoryModal && !els.categoryModal.hidden);
    document.body.classList.toggle("modal-open", open);
    document.body.style.overflow = open ? "hidden" : "";
  }

  function openModal(which) {
    const modal = modalEl(which);
    if (!modal) return;
    modal.hidden = false;
    syncModalBodyClass();
    if (which === "settings") {
      updateAddressBar();
    }
    if (which === "add") {
      els.dateInput.value = viewDate || toISODate();
      fillCategoryOptions(els.categoryInput?.value || "Other");
      setTimeout(() => els.amountInput?.focus(), 80);
    }
  }

  function closeModal(which) {
    const modal = modalEl(which);
    if (!modal) return;
    modal.hidden = true;
    syncModalBodyClass();
  }

  function fillSummary(iso = toISODate()) {
    const { todaySpend, remaining, monthSpend } = getTotals(iso);
    const left = daysLeftInMonth(iso);
    const dailyPace = remaining / left;
    const name = state.name.trim();

    els.summaryTitle.textContent = name
      ? `${name}, here’s your day`
      : "How’s your day looking?";
    els.summaryDate.textContent = formatLongDate(iso);
    els.summarySpent.textContent = formatMoney(todaySpend);
    els.summaryRemaining.textContent = formatMoney(remaining);

    const monthBudget = budgetForMonth(monthKey(iso));
    if (monthBudget <= 0) {
      els.summaryNote.textContent = "Set a monthly budget to track what’s left.";
    } else if (remaining < 0) {
      els.summaryNote.textContent = `You’re ${formatMoney(Math.abs(remaining))} over budget this month. Ease up when you can.`;
    } else if (todaySpend === 0) {
      els.summaryNote.textContent = `No spend logged yet today. About ${formatMoney(dailyPace)} per remaining day keeps you on track.`;
    } else if (remaining / monthBudget < 0.2) {
      els.summaryNote.textContent = `Budget is getting tight — roughly ${formatMoney(dailyPace)} left per day for the rest of the month.`;
    } else {
      els.summaryNote.textContent = `You’ve used ${formatMoney(monthSpend)} this month. About ${formatMoney(dailyPace)} per day keeps you inside budget.`;
    }
  }

  function showDailySummary({ force = false } = {}) {
    const today = toISODate();
    fillSummary(today);
    openModal("summary");
    if (!force) {
      state.lastSummaryDate = today;
      saveState({ quiet: true });
    }
  }

  function maybeShowDailyPopup() {
    const today = toISODate();
    if (state.lastSummaryDate !== today) {
      setTimeout(() => showDailySummary(), 450);
    }
  }

  function renderMeter() {
    const selectedSpend = sum(expensesForDate(viewDate));
    const { monthSpend, remaining, usedRatio } = getTotals(viewDate);
    const leftRatio = 1 - usedRatio;
    els.meterValue.style.strokeDasharray = String(RING);
    els.meterValue.style.strokeDashoffset = String(RING * usedRatio);
    els.meterRing.classList.toggle("is-warning", leftRatio < 0.35 && leftRatio >= 0.15);
    els.meterRing.classList.toggle("is-danger", leftRatio < 0.15 || remaining < 0);
    els.remainingAmount.textContent = formatMoney(remaining, false);
    els.remainingMeta.textContent = `of ${formatMoney(budgetForMonth(monthKey(viewDate)))}`;
    els.spentToday.textContent = formatMoney(selectedSpend, false);
    els.spentMonth.textContent = formatMoney(monthSpend, false);
    if (els.dailyLeft) {
      const dailyPace = remaining / daysLeftInMonth(viewDate);
      els.dailyLeft.textContent = formatMoney(dailyPace, false);
    }
    if (els.spentSelectedLabel) {
      els.spentSelectedLabel.textContent =
        viewDate === toISODate() ? "Today" : "This day";
    }
  }

  function renderViewDateMeta() {
    if (!els.viewDateMeta) return;
    const selectedSpend = sum(expensesForDate(viewDate));
    const label =
      viewDate === toISODate()
        ? "Today"
        : viewDate === shiftISODate(toISODate(), -1)
          ? "Yesterday"
          : formatLongDate(viewDate);
    els.viewDateMeta.textContent = `${label} · ${formatMoney(selectedSpend)} spent`;
  }

  function renderToday() {
    if (els.todayPanel) els.todayPanel.hidden = !dayExpensesOpen;
    const items = expensesForDate(viewDate);
    const isToday = viewDate === toISODate();
    if (els.todayTitle) {
      els.todayTitle.textContent = isToday
        ? "Today’s expenses"
        : `Expenses · ${formatShortDate(viewDate)}`;
    }
    els.todayCount.textContent = items.length
      ? `${items.length} entr${items.length === 1 ? "y" : "ies"}`
      : "No entries yet";

    if (!items.length) {
      els.todayList.innerHTML = `<li class="empty">${
        isToday
          ? "Add your first expense for today."
          : "No expenses logged on this day."
      }</li>`;
      return;
    }

    els.todayList.innerHTML = items
      .map(
        (e) => `
      <li class="expense-item">
        <span class="title">${escapeHtml(e.category)}${
          e.subcategory ? ` · ${escapeHtml(e.subcategory)}` : ""
        }${e.note ? ` · ${escapeHtml(e.note)}` : ""}</span>
        <span class="amount">${formatMoney(e.amount)}</span>
        <span class="meta">${formatTime(e.createdAt)} · ${escapeHtml(paymentLabel(e))}</span>
        <span class="item-actions">
          <button type="button" class="edit" data-action="edit" data-id="${e.id}">Edit</button>
          <button type="button" class="delete" data-action="remove" data-id="${e.id}">Remove</button>
        </span>
      </li>`
      )
      .join("");
  }

  function paymentLabel(expense) {
    const payBy = expense?.payBy || "cash";
    if (payBy === "online") {
      const card = expense?.cardType === "credit" ? "Credit card" : "Debit card";
      return `Online · ${card}`;
    }
    return "Cash";
  }

  function selectedPayBy() {
    const value = (els.payByInput?.value || "cash").toLowerCase();
    return value === "online" ? "online" : "cash";
  }

  function selectedCardType() {
    if (selectedPayBy() !== "online") return "";
    const value = (els.cardTypeInput?.value || "debit").toLowerCase();
    return value === "credit" ? "credit" : "debit";
  }

  function setChoiceActive(buttons, activeBtn) {
    buttons.forEach((btn) => {
      if (!btn) return;
      const on = btn === activeBtn;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function syncPayByUi() {
    const payBy = selectedPayBy();
    const online = payBy === "online";
    setChoiceActive([els.payByCash, els.payByOnline], online ? els.payByOnline : els.payByCash);
    if (els.cardTypeField) {
      els.cardTypeField.hidden = !online;
      els.cardTypeField.setAttribute("aria-hidden", online ? "false" : "true");
    }
    if (online) {
      const card = selectedCardType() || "debit";
      if (els.cardTypeInput) els.cardTypeInput.value = card;
      setChoiceActive([els.cardDebit, els.cardCredit], card === "credit" ? els.cardCredit : els.cardDebit);
    }
  }

  function resetPayByFields() {
    if (els.payByInput) els.payByInput.value = "cash";
    if (els.cardTypeInput) els.cardTypeInput.value = "debit";
    syncPayByUi();
  }

  function selectedEditPayBy() {
    const value = (els.editPayByInput?.value || "cash").toLowerCase();
    return value === "online" ? "online" : "cash";
  }

  function selectedEditCardType() {
    if (selectedEditPayBy() !== "online") return "";
    const value = (els.editCardTypeInput?.value || "debit").toLowerCase();
    return value === "credit" ? "credit" : "debit";
  }

  function syncEditPayByUi() {
    const payBy = selectedEditPayBy();
    const online = payBy === "online";
    setChoiceActive(
      [els.editPayByCash, els.editPayByOnline],
      online ? els.editPayByOnline : els.editPayByCash
    );
    if (els.editCardTypeField) {
      els.editCardTypeField.hidden = !online;
      els.editCardTypeField.setAttribute("aria-hidden", online ? "false" : "true");
    }
    if (online) {
      const card = selectedEditCardType() || "debit";
      if (els.editCardTypeInput) els.editCardTypeInput.value = card;
      setChoiceActive(
        [els.editCardDebit, els.editCardCredit],
        card === "credit" ? els.editCardCredit : els.editCardDebit
      );
    }
  }

  function fillEditCategoryOptions(preferred = "Other") {
    if (!els.editCategoryInput) return;
    const categories = dashConfig().categories.slice();
    const current = preferred || els.editCategoryInput.value || "Other";
    if (current && !categories.includes(current)) categories.push(current);
    els.editCategoryInput.innerHTML = categories
      .map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`)
      .join("");
    els.editCategoryInput.value = categories.includes(current) ? current : "Other";
    fillEditSubcategoryOptions(els.editCategoryInput.value);
  }

  function fillEditSubcategoryOptions(category = "Other") {
    if (!els.editSubcategoryList) return;
    els.editSubcategoryList.innerHTML = subcategoryOptions(category)
      .map((name) => `<option value="${escapeHtml(name)}"></option>`)
      .join("");
  }

  function openEditExpense(id) {
    const expense = state.expenses.find((e) => e.id === id);
    if (!expense || !els.editModal) return;
    const dash = dashConfig();
    if (els.editExpenseId) els.editExpenseId.value = expense.id;
    if (els.editExpenseSummary) {
      els.editExpenseSummary.textContent = "Change amount, category, subcategory, payment, or date.";
    }
    if (els.editCurrencyPrefix) els.editCurrencyPrefix.textContent = dash.currency;
    if (els.editAmountInput) {
      els.editAmountInput.step = dash.amountStep;
      els.editAmountInput.min = dash.amountMin;
      els.editAmountInput.placeholder = dash.amountPlaceholder;
      els.editAmountInput.value = String(expense.amount ?? "");
    }
    fillEditCategoryOptions(expense.category || "Other");
    if (els.editSubcategoryInput) els.editSubcategoryInput.value = expense.subcategory || "";
    if (els.editNoteInput) els.editNoteInput.value = expense.note || "";
    if (els.editDateInput) els.editDateInput.value = expense.date || viewDate || toISODate();
    if (els.editPayByInput) {
      els.editPayByInput.value = expense.payBy === "online" ? "online" : "cash";
    }
    if (els.editCardTypeInput) {
      els.editCardTypeInput.value =
        expense.payBy === "online" && expense.cardType === "credit" ? "credit" : "debit";
    }
    syncEditPayByUi();
    openModal("edit");
    els.editAmountInput?.focus();
  }

  async function saveEditedExpense() {
    const id = els.editExpenseId?.value || "";
    const expense = state.expenses.find((e) => e.id === id);
    if (!expense) {
      showToast("Expense not found");
      return;
    }
    const amount = Number(els.editAmountInput?.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid amount");
      return;
    }
    const payBy = selectedEditPayBy();
    expense.amount = amount;
    expense.category = els.editCategoryInput?.value || expense.category || "Other";
    expense.subcategory = String(els.editSubcategoryInput?.value || "").trim();
    expense.note = String(els.editNoteInput?.value || "").trim();
    expense.date = els.editDateInput?.value || expense.date;
    expense.payBy = payBy;
    expense.cardType = payBy === "online" ? selectedEditCardType() : "";
    if (expense.date) viewDate = expense.date;
    dayExpensesOpen = true;
    await saveState();
    closeModal("edit");
    renderAll();
    showToast("Expense updated");
  }

  function renderHistory() {
    const ym = monthKey(viewDate);
    const byDay = new Map();
    for (const e of expensesForMonth(ym)) {
      byDay.set(e.date, (byDay.get(e.date) || 0) + Number(e.amount));
    }
    const days = [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));
    if (!days.length) {
      els.historyList.innerHTML = `<li class="empty">Your month will fill in as you log spend.</li>`;
      return;
    }
    els.historyList.innerHTML = days
      .map(
        ([date, total]) => `
      <li class="history-item${date === viewDate && dayExpensesOpen ? " is-active" : ""}" data-date="${date}" role="button" tabindex="0" aria-pressed="${date === viewDate && dayExpensesOpen ? "true" : "false"}">
        <span class="title">${escapeHtml(formatShortDate(date))}</span>
        <span class="amount">${formatMoney(total)}</span>
        <span class="meta">${
          date === toISODate() ? "Today" : date === viewDate && dayExpensesOpen ? "Selected" : "This month"
        }</span>
      </li>`
      )
      .join("");
  }

  function cssVar(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function applyTheme(theme, { persist = true, render = true } = {}) {
    const next = THEMES.includes(theme) ? theme : "amber";
    document.documentElement.setAttribute("data-theme", next);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_META[next]);
    document.querySelectorAll(".theme-dot").forEach((btn) => {
      const on = btn.getAttribute("data-theme") === next;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (err) {}
    }
    if (render && !booting) renderAll();
  }

  function initTheme() {
    let theme = "amber";
    try {
      theme = localStorage.getItem(THEME_KEY) || theme;
    } catch (err) {}
    applyTheme(theme, { persist: false, render: false });
  }

  function categoryColor(index) {
    const palette = [
      cssVar("--sea-bright", "#F0B27A"),
      cssVar("--coral", "#E36D7A"),
      cssVar("--violet", "#8B7CFF"),
      cssVar("--gold", "#F0C36B"),
      cssVar("--sea", "#C46A4A"),
      cssVar("--chart-6", "#7EB6FF"),
      cssVar("--chart-7", "#F9A8D4"),
    ];
    return palette[index % palette.length];
  }

  function setDayChartOpen(open) {
    const show = Boolean(open);
    if (els.dayChartSelect) els.dayChartSelect.value = show ? "show" : "hide";
    if (els.dayChartPanel) els.dayChartPanel.hidden = !show;
  }

  function hideDayChartDropdown() {
    setDayChartOpen(false);
  }

  function renderDayChart() {
    if (!els.dayChart) return;
    const ym = monthKey(viewDate);
    const totalDays = daysInMonth(viewDate);
    const byDay = new Map();
    for (let day = 1; day <= totalDays; day += 1) {
      const iso = `${ym}-${String(day).padStart(2, "0")}`;
      byDay.set(iso, sum(expensesForDate(iso)));
    }
    const values = [...byDay.values()];
    const max = Math.max(...values, 0);
    const monthLabel = parseISODate(viewDate).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
    });
    if (els.dayChartLabel) els.dayChartLabel.textContent = monthLabel;
    if (els.chartsSub) {
      const dash = dashConfig();
      els.chartsSub.textContent = `${dash.label} · ${monthLabel}. Tap a category to see subcategory spend for the whole month.`;
    }

    if (max <= 0) {
      els.dayChart.innerHTML = `<p class="chart-empty">No spending in this month yet.</p>`;
      return;
    }

    const width = 320;
    const height = 148;
    const padL = 8;
    const padR = 8;
    const padT = 12;
    const padB = 28;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const gap = Math.max(1.5, chartW / totalDays / 4);
    const barW = Math.max(2, chartW / totalDays - gap);

    const bars = [...byDay.entries()]
      .map(([iso, amount], index) => {
        const h = amount <= 0 ? 0 : Math.max(3, (amount / max) * chartH);
        const x = padL + index * (barW + gap);
        const y = padT + chartH - h;
        const active = iso === viewDate;
        const label =
          index === 0 ||
          index === totalDays - 1 ||
          iso === viewDate ||
          (index + 1) % 5 === 0
            ? `<text x="${x + barW / 2}" y="${height - 8}" text-anchor="middle" fill="${
                active ? cssVar("--sea-bright", "#F0B27A") : cssVar("--muted", "#b7adc8")
              }" font-size="9">${index + 1}</text>`
            : "";
        return `
          <rect class="day-bar" data-date="${iso}" x="${x}" y="${y}" width="${barW}" height="${h}"
            rx="2" fill="${active ? cssVar("--sea-bright", "#F0B27A") : cssVar("--violet", "#8B7CFF")}" opacity="${active ? 1 : 0.38}" style="cursor:pointer"></rect>
          ${label}
        `;
      })
      .join("");

    els.dayChart.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="presentation">
        <line x1="${padL}" y1="${padT + chartH}" x2="${width - padR}" y2="${padT + chartH}"
          stroke="rgba(236,226,255,0.16)" />
        ${bars}
      </svg>
    `;
  }

  function formatChartAmount(amount) {
    const n = Number(amount || 0);
    const dash = dashConfig();
    if (dash.currency === "INR") {
      if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
      if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
      return String(Math.round(n));
    }
    if (n >= 100) return n.toFixed(0);
    if (n >= 10) return n.toFixed(1);
    return n.toFixed(3).replace(/\.?0+$/, "") || "0";
  }

  function wrapCategoryLabel(label, maxChars = 10) {
    const text = String(label || "");
    if (text.length <= maxChars) return [text];
    const words = text.split(/\s+/);
    if (words.length === 1) {
      return [text.slice(0, maxChars - 1) + "…"];
    }
    const lines = [];
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxChars && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 2).map((line, index, all) =>
      index === all.length - 1 && line.length > maxChars
        ? `${line.slice(0, maxChars - 1)}…`
        : line
    );
  }

  function renderCategoryChart() {
    if (!els.categoryChart) return;
    const ym = monthKey(viewDate);
    const items = expensesForMonth(ym);
    const monthLabel = parseISODate(viewDate).toLocaleDateString("en-GB", {
      month: "short",
      year: "numeric",
    });
    const dash = dashConfig();
    if (els.categoryChartLabel) {
      els.categoryChartLabel.textContent = `${dash.currency} · ${monthLabel}`;
    }

    if (!items.length) {
      els.categoryChart.innerHTML = `<p class="chart-empty">No category spend in this month yet.</p>`;
      return;
    }

    const byCat = new Map();
    for (const e of items) {
      const key = e.category || "Other";
      byCat.set(key, (byCat.get(key) || 0) + Number(e.amount || 0));
    }
    const rows = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    const max = Math.max(...rows.map(([, v]) => v), 0);
    const total = rows.reduce((acc, [, v]) => acc + v, 0);

    const count = rows.length;
    const width = 360;
    const height = 168;
    const padL = 8;
    const padR = 8;
    const padT = 22;
    const padB = 40;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const gap = Math.max(4, chartW / count / 6);
    const barW = Math.max(10, chartW / count - gap);

    const bars = rows
      .map(([category, amount], index) => {
        const h = max > 0 ? Math.max(4, (amount / max) * chartH) : 0;
        const x = padL + index * (barW + gap) + gap / 2;
        const y = padT + chartH - h;
        const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
        const labelLines = wrapCategoryLabel(category, barW > 36 ? 10 : 7);
        const label = labelLines
          .map(
            (line, lineIndex) =>
              `<text x="${x + barW / 2}" y="${height - 24 + lineIndex * 10}" text-anchor="middle" fill="#d8c4a4" font-size="8">${escapeHtml(line)}</text>`
          )
          .join("");
        return `
          <g class="category-hit" data-category="${escapeHtml(category)}" role="button" tabindex="0">
            <rect class="category-bar" x="${x}" y="${y}" width="${barW}" height="${h}"
              rx="5" fill="${categoryColor(index)}">
              <title>${escapeHtml(category)}: ${formatMoney(amount)} (${pct}%)</title>
            </rect>
            <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="#f6f1ea" font-size="9" font-weight="600">${escapeHtml(formatChartAmount(amount))}</text>
            ${label}
          </g>
        `;
      })
      .join("");

    els.categoryChart.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(dash.label)} category spend for ${escapeHtml(monthLabel)}">
        <line x1="${padL}" y1="${padT + chartH}" x2="${width - padR}" y2="${padT + chartH}"
          stroke="rgba(236,226,255,0.16)" />
        ${bars}
      </svg>
      <p class="chart-total">Month total · ${formatMoney(total)} · tap a category</p>
    `;
  }

  function openCategoryBreakdown(category) {
    const name = String(category || "Other");
    const ym = monthKey(viewDate || toISODate());
    const items = expensesForMonth(ym).filter((e) => (e.category || "Other") === name);
    const monthLabel = parseISODate(viewDate || toISODate()).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
    });
    const total = sum(items);
    const bySub = new Map();
    for (const expense of items) {
      const key = expenseSubcategory(expense);
      const prev = bySub.get(key) || { amount: 0, count: 0 };
      prev.amount += Number(expense.amount || 0);
      prev.count += 1;
      bySub.set(key, prev);
    }
    const rows = [...bySub.entries()].sort((a, b) => b[1].amount - a[1].amount);

    if (els.categoryModalTitle) els.categoryModalTitle.textContent = name;
    if (els.categoryModalLead) {
      els.categoryModalLead.textContent = `${monthLabel} · ${items.length} expense${items.length === 1 ? "" : "s"}`;
    }
    if (els.categoryModalTotal) els.categoryModalTotal.textContent = formatMoney(total);
    if (els.subcategoryBreakdown) {
      if (!rows.length) {
        els.subcategoryBreakdown.innerHTML = `<li class="empty">No spend in this category this month.</li>`;
      } else {
        els.subcategoryBreakdown.innerHTML = rows
          .map(([sub, info]) => {
            const pct = total > 0 ? Math.round((info.amount / total) * 100) : 0;
            return `
              <li class="subcategory-item">
                <span class="title">${escapeHtml(sub)}</span>
                <span class="amount">${formatMoney(info.amount)}</span>
                <span class="meta">${info.count} entr${info.count === 1 ? "y" : "ies"} · ${pct}%</span>
              </li>
            `;
          })
          .join("");
      }
    }
    openModal("category");
  }

  function periodRows() {
    const months = trackedMonths();
    if (periodMode === "year") {
      const byYear = new Map();
      for (const ym of months) {
        const year = ym.slice(0, 4);
        const prev = byYear.get(year) || { key: year, label: year, budget: 0, spent: 0 };
        prev.budget += budgetForMonth(ym);
        prev.spent += spendForMonth(ym);
        byYear.set(year, prev);
      }
      return [...byYear.values()];
    }
    return months.map((ym) => {
      const [year, month] = ym.split("-").map(Number);
      const label = new Date(year, month - 1, 1).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      });
      return {
        key: ym,
        label,
        budget: budgetForMonth(ym),
        spent: spendForMonth(ym),
      };
    });
  }

  function syncPeriodToggle() {
    const isYear = periodMode === "year";
    els.periodMonthBtn?.classList.toggle("is-active", !isYear);
    els.periodYearBtn?.classList.toggle("is-active", isYear);
    els.periodMonthBtn?.setAttribute("aria-pressed", (!isYear).toString());
    els.periodYearBtn?.setAttribute("aria-pressed", isYear.toString());
  }

  function renderPeriodChart() {
    if (!els.periodChart) return;
    syncPeriodToggle();
    const rows = periodRows();
    const max = Math.max(...rows.map((row) => Math.max(row.budget, row.spent)), 0);
    if (els.periodSub) {
      els.periodSub.textContent =
        periodMode === "year"
          ? "Year totals: budget, spend, and percent over or under."
          : "Month totals: budget, spend, and percent over or under.";
    }
    if (!rows.length) {
      els.periodChart.innerHTML = `<p class="chart-empty">Add expenses to see budget versus spend.</p>`;
      return;
    }
    els.periodChart.innerHTML = rows
      .map((row) => {
        const { difference, pct } = periodDiff(row.spent, row.budget);
        const tone = difference > 0 ? "is-over" : difference < 0 ? "is-under" : "is-even";
        const budgetW = max > 0 ? Math.max(4, Math.round((row.budget / max) * 100)) : 0;
        const spendW = max > 0 ? Math.max(4, Math.round((row.spent / max) * 100)) : 0;
        const diffLabel =
          difference > 0
            ? `${formatMoney(difference)} over`
            : difference < 0
              ? `${formatMoney(Math.abs(difference))} under`
              : "On budget";
        return `
          <article class="period-row ${tone}">
            <div class="period-row-head">
              <h3>${escapeHtml(row.label)}</h3>
              <p class="period-pct">${escapeHtml(formatPct(pct))}</p>
            </div>
            <div class="period-bar-line">
              <span>Budget</span>
              <span class="period-track"><span class="period-fill budget" style="width:${budgetW}%"></span></span>
              <span class="period-amt">${escapeHtml(formatMoney(row.budget, false))}</span>
            </div>
            <div class="period-bar-line">
              <span>Spend</span>
              <span class="period-track"><span class="period-fill spend" style="width:${spendW}%"></span></span>
              <span class="period-amt">${escapeHtml(formatMoney(row.spent, false))}</span>
            </div>
            <p class="period-diff">${escapeHtml(diffLabel)} · spend is ${escapeHtml(formatPct(pct))} vs budget</p>
          </article>
        `;
      })
      .join("");
  }

  function renderCharts() {
    renderDayChart();
    renderCategoryChart();
    renderPeriodChart();
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: TZ,
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function fillCategoryOptions(preferred = "Other") {
    if (!els.categoryInput) return;
    const categories = dashConfig().categories.slice();
    const current = preferred || els.categoryInput.value || "Other";
    els.categoryInput.innerHTML = categories
      .map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`)
      .join("");
    els.categoryInput.value = categories.includes(current) ? current : "Other";
    fillSubcategoryOptions(els.categoryInput.value);
  }

  function fillSubcategoryOptions(category = "Other") {
    if (!els.subcategoryList) return;
    els.subcategoryList.innerHTML = subcategoryOptions(category)
      .map((name) => `<option value="${escapeHtml(name)}"></option>`)
      .join("");
  }

  function syncDashboardUi() {
    const dash = dashConfig();
    const isInr = dash.id === "inr";
    els.dashKwdBtn?.classList.toggle("is-active", !isInr);
    els.dashInrBtn?.classList.toggle("is-active", isInr);
    els.dashKwdBtn?.setAttribute("aria-pressed", (!isInr).toString());
    els.dashInrBtn?.setAttribute("aria-pressed", isInr.toString());
    if (els.heroTitle) els.heroTitle.textContent = `Daybook · ${dash.label}`;
    if (els.amountInput) {
      els.amountInput.step = dash.amountStep;
      els.amountInput.min = dash.amountMin;
      els.amountInput.placeholder = dash.amountPlaceholder;
    }
    if (els.budgetInput) {
      els.budgetInput.step = dash.amountStep;
      els.budgetInput.min = "0";
    }
    fillCategoryOptions(els.categoryInput?.value || "Other");
  }

  function renderHeader() {
    const today = toISODate();
    const dash = dashConfig();
    els.headerDate.textContent = formatShortDate(today);
    els.monthLabel.textContent = parseISODate(today).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
    });
    els.heroSub.textContent = state.name.trim()
      ? `${state.name.trim()}, log today’s spend and watch what’s left.`
      : "Log today’s spend. Stay inside your budget.";
    state.currency = dash.currency;
    els.currencyPrefix.textContent = dash.currency;
    els.settingsCurrencyPrefix.textContent = dash.currency;
    if (els.currencyInput) {
      els.currencyInput.value = `${dash.currency} — ${dash.label}`;
    }
    syncDashboardUi();
  }

  function renderAll() {
    if (!viewDate) viewDate = toISODate();
    if (els.viewDateInput && els.viewDateInput.value !== viewDate) {
      els.viewDateInput.value = viewDate;
    }
    renderHeader();
    renderMeter();
    renderViewDateMeta();
    renderToday();
    ensureBudgetHistory();
    renderCharts();
    renderHistory();
    syncRestorePanel();
  }

  function readBackupSnapshot(dashId, bookId = "") {
    const take = (raw) => {
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        (parsed.dashboard || parsed.currency) &&
        !rawPayloadMatchesDash(parsed, dashId)
      ) {
        return null;
      }
      const normalized = normalizeState(parsed, dashId);
      return dashId === "inr" ? sanitizeIndiaLedger(normalized) : normalized;
    };
    try {
      const byDash = take(localStorage.getItem(`daybook.backup.${dashId}`));
      if (byDash) return byDash;
    } catch {
      // ignore
    }
    if (bookId) {
      try {
        const byBook = take(localStorage.getItem(`daybook.backup.book.${bookId}`));
        if (byBook) return byBook;
      } catch {
        // ignore
      }
    }
    return null;
  }

  async function loadDashboardLedger(id, { bookFromUrl = "", packed = "" } = {}) {
    const dashId = normalizeDash(id);
    activeDash = dashId;
    localStorage.setItem(DASH_KEY, dashId);
    repairSharedBooks();
    repairCopiedKuwaitRows();

    const local = loadLocal(dashId);
    const priorCount = expenseCount(local);
    const priorBudget = Number(local.budget || 0);

    // After a replace import/clear, trust the local tab only. Merging IDB/cloud
    // snapshots here was bringing mixed Kuwait/India expenses back.
    if (Date.now() < importQuietUntil && priorCount >= 0 && !packed && !bookFromUrl) {
      state = normalizeState(local, dashId);
      ensureBookId();
      state.currency = dashConfig(dashId).currency;
      state.dashboard = dashId;
      persistLocal({ allowEmpty: priorCount === 0 });
      return;
    }

    const rawIdbSnap = await idbGet(`snapshot:${dashId}`);
    const idbSnap =
      rawIdbSnap && rawPayloadMatchesDash(rawIdbSnap, dashId)
        ? normalizeState(rawIdbSnap, dashId)
        : null;
    const rawLegacySnap = dashId === "kwd" ? await idbGet("snapshot") : null;
    const legacySnap =
      rawLegacySnap && rawPayloadMatchesDash(rawLegacySnap, "kwd")
        ? normalizeState(rawLegacySnap, "kwd")
        : null;
    let legacyLocal = null;
    if (dashId === "kwd") {
      try {
        const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (raw) legacyLocal = normalizeState(JSON.parse(raw), "kwd");
      } catch {
        legacyLocal = null;
      }
    }
    const localBackup = readBackupSnapshot(dashId, bookFromUrl);

    // Prefer same-book snapshots. Never union hard-coded legacy cloud books
    // into a ledger that already has its own expenses.
    const ownedBookEarly = bookIdForDash(dashId);
    const foreignBookEarly = bookIdForDash(otherDash(dashId));
    const sameBookOnly = (snap) => {
      if (!snap || expenseCount(snap) === 0) return null;
      if (!payloadMatchesDash(snap, dashId)) return null;
      const snapBook = String(snap.bookId || "");
      if (foreignBookEarly && snapBook === foreignBookEarly) return null;
      if (ownedBookEarly && snapBook && snapBook !== ownedBookEarly) return null;
      return snap;
    };

    let best = local || defaultState(dashId);
    for (const snap of [idbSnap, legacySnap, legacyLocal, localBackup]) {
      const safe = sameBookOnly(snap);
      if (!safe) continue;
      // Local already has expenses: only adopt a newer same-book snapshot,
      // do not union every historic cache (that re-introduces mixed rows).
      if (expenseCount(best) > 0) {
        if (
          String(safe.bookId || "") === String(best.bookId || ownedBookEarly || "") &&
          Number(safe.updatedAt || 0) > Number(best.updatedAt || 0)
        ) {
          best = normalizeState(safe, dashId);
        }
      } else {
        best = pickNewer(best, safe, dashId) || best;
      }
    }

    const ownedBook = bookIdForDash(dashId);
    const foreignBook = bookIdForDash(otherDash(dashId));
    // Honor ?book= whenever this dashboard is empty, the ids match, or a
    // packed backup payload is present. Never steal the other dashboard's book.
    const urlBookOk =
      Boolean(bookFromUrl) &&
      bookFromUrl !== foreignBook &&
      (!ownedBook ||
        bookFromUrl === ownedBook ||
        expenseCount(best) === 0 ||
        Boolean(packed));

    const storedBook =
      (urlBookOk ? bookFromUrl : "") ||
      ownedBook ||
      (best.bookId && best.bookId !== foreignBook ? best.bookId : "") ||
      "";
    if (storedBook) best.bookId = storedBook;
    else if (!(best.bookId && best.bookId !== foreignBook)) best.bookId = "";

    // Only the active/owned book — never hard-coded historic Kuwait ids
    // (those remain last-chance when the tab is empty).
    const candidateBooks = [storedBook, bookFromUrl, ownedBook, best.bookId].filter(
      (bid, index, all) => bid && bid !== foreignBook && all.indexOf(bid) === index
    );

    for (const candidate of candidateBooks) {
      const rawScoped = await idbGet(`book:${dashId}:${candidate}`);
      const scoped =
        rawScoped && rawPayloadMatchesDash(rawScoped, dashId)
          ? normalizeState(rawScoped, dashId)
          : null;
      const rawLegacyBook = dashId === "kwd" ? await idbGet(`book:${candidate}`) : null;
      const legacyBook =
        rawLegacyBook && rawPayloadMatchesDash(rawLegacyBook, "kwd")
          ? normalizeState(rawLegacyBook, "kwd")
          : null;
      const rawExported = await idbGet(`export:${candidate}`);
      const exported =
        rawExported && rawPayloadMatchesDash(rawExported, dashId)
          ? normalizeState(rawExported, dashId)
          : null;
      const backup = readBackupSnapshot(dashId, candidate);
      for (const snap of [scoped, legacyBook, exported, backup]) {
        if (!snap || expenseCount(snap) === 0) continue;
        if (!payloadMatchesDash(snap, dashId)) continue;
        if (expenseCount(best) > 0) {
          if (
            String(snap.bookId || candidate) === String(best.bookId || candidate) &&
            Number(snap.updatedAt || 0) > Number(best.updatedAt || 0)
          ) {
            best = normalizeState(
              { ...snap, bookId: best.bookId || snap.bookId || candidate },
              dashId
            );
          }
        } else {
          best = pickNewer(best, snap, dashId) || best;
        }
      }
    }

    state = normalizeState(best, dashId);

    let packedOk = false;
    if (packed) {
      try {
        const payload = await decompressPayload(packed);
        if (payload) {
          packedOk = applyPayload(payload, {
            force: expenseCount(state) === 0,
            dashId,
          });
        }
      } catch {
        packedOk = false;
      }
      if (!packedOk && expenseCount(state) === 0) {
        showToast("Backup link looked truncated — restoring from this device");
      }
    }

    // Cloud pull only for the owned/url book — and never during import quiet.
    if (Date.now() >= importQuietUntil) {
      for (const candidate of candidateBooks) {
        if (!candidate) continue;
        try {
          const remote = await loadFromGithub(candidate, dashId);
          if (remote && payloadMatchesDash(remote, dashId)) {
            if (!state.bookId || expenseCount(state) === 0) state.bookId = candidate;
            applyPayload(remote, {
              force: expenseCount(state) === 0,
              dashId,
            });
          }
        } catch {
          // ignore offline / missing remote
        }
      }
    }

    // Last-chance restore: known Kuwait book in cloud if this device went blank.
    if (dashId === "kwd" && expenseCount(state) === 0 && Date.now() >= importQuietUntil) {
      for (const fallbackBook of ["2b1d159a02e1", "051a12d91711"]) {
        if (fallbackBook === bookIdForDash("inr")) continue;
        try {
          const remote = await loadFromGithub(fallbackBook, "kwd");
          if (remote && expenseCount(remote) > 0 && payloadMatchesDash(remote, "kwd")) {
            state.bookId = fallbackBook;
            applyPayload(remote, { force: true, dashId: "kwd" });
            break;
          }
        } catch {
          // ignore
        }
      }
    }

    // If restore somehow emptied a previously rich local ledger, put it back.
    if (expenseCount(state) === 0 && priorCount > 0) {
      state = normalizeState(local, dashId);
    }
    state.budget = readBudget(
      state.budget,
      readBudget(priorBudget, dashConfig(dashId).defaultBudget)
    );

    ensureBookId();
    state.currency = dashConfig(dashId).currency;
    state.dashboard = dashId;
    if (dashId === "inr") {
      repairCopiedKuwaitRows();
      state = sanitizeIndiaLedger(state);
    }
    persistLocal({ allowEmpty: expenseCount(state) === 0 && priorCount === 0 });
  }

  async function switchDashboard(nextId) {
    const target = normalizeDash(nextId);
    if (target === activeDash) return;
    persistLocal();
    queueCloudMirror();
    await loadDashboardLedger(target);
    viewDate = toISODate();
    if (els.dateInput) els.dateInput.value = viewDate;
    if (els.viewDateInput) els.viewDateInput.value = viewDate;
    resetPayByFields();
    hideDayChartDropdown();
    await updateAddressBar();
    await updateDynamicManifest();
    renderAll();
    queueCloudMirror();
    showToast(`${dashConfig().label} dashboard ready`);
  }

  async function addExpense(payload) {
    state.expenses.push({
      id: uid(),
      amount: Number(payload.amount),
      category: payload.category,
      subcategory: String(payload.subcategory || "").trim(),
      note: payload.note.trim(),
      date: payload.date,
      payBy: payload.payBy === "online" ? "online" : "cash",
      cardType: payload.payBy === "online" ? payload.cardType || "debit" : "",
      createdAt: Date.now(),
    });
    viewDate = payload.date || viewDate;
    dayExpensesOpen = true;
    await saveState();
    renderAll();
    showToast("Expense saved · backup link updated");
    if (payload.date === toISODate()) fillSummary();
  }

  async function removeExpense(id) {
    state.expenses = state.expenses.filter((e) => e.id !== id);
    await saveState();
    renderAll();
    showToast("Expense removed · link updated");
  }

  function openSettings() {
    const dash = dashConfig();
    els.budgetInput.value = String(readBudget(state.budget, dash.defaultBudget));
    if (els.currencyInput) els.currencyInput.value = `${dash.currency} — ${dash.label}`;
    els.settingsCurrencyPrefix.textContent = dash.currency;
    els.nameInput.value = state.name;
    if (els.ghTokenInput) {
      els.ghTokenInput.value = localStorage.getItem("daybook.ghToken") || "";
    }
    openModal("settings");
  }

  els.payByCash?.addEventListener("click", () => {
    if (els.payByInput) els.payByInput.value = "cash";
    syncPayByUi();
  });
  els.payByOnline?.addEventListener("click", () => {
    if (els.payByInput) els.payByInput.value = "online";
    if (els.cardTypeInput && !els.cardTypeInput.value) els.cardTypeInput.value = "debit";
    syncPayByUi();
  });
  els.cardDebit?.addEventListener("click", () => {
    if (els.cardTypeInput) els.cardTypeInput.value = "debit";
    syncPayByUi();
  });
  els.cardCredit?.addEventListener("click", () => {
    if (els.cardTypeInput) els.cardTypeInput.value = "credit";
    syncPayByUi();
  });

  els.expenseForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const amount = Number(els.amountInput.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid amount");
      return;
    }
    const payBy = selectedPayBy();
    const cardType = payBy === "online" ? selectedCardType() : "";
    addExpense({
      amount,
      category: els.categoryInput.value,
      subcategory: els.subcategoryInput?.value || "",
      note: els.noteInput.value,
      date: els.dateInput.value || viewDate || toISODate(),
      payBy,
      cardType,
    });
    els.expenseForm.reset();
    els.dateInput.value = viewDate || toISODate();
    els.categoryInput.value = "Other";
    fillCategoryOptions("Other");
    if (els.subcategoryInput) els.subcategoryInput.value = "";
    resetPayByFields();
    closeModal("add");
  });

  els.categoryInput?.addEventListener("change", () => {
    fillSubcategoryOptions(els.categoryInput.value);
  });

  function handleCategoryTap(event) {
    const hit = event.target.closest("[data-category]");
    if (!hit) return;
    openCategoryBreakdown(hit.getAttribute("data-category"));
  }

  els.categoryChart?.addEventListener("click", handleCategoryTap);

  els.todayList.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-action][data-id]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");
    if (action === "edit") openEditExpense(id);
    if (action === "remove") removeExpense(id);
  });

  els.editPayByCash?.addEventListener("click", () => {
    if (els.editPayByInput) els.editPayByInput.value = "cash";
    syncEditPayByUi();
  });
  els.editPayByOnline?.addEventListener("click", () => {
    if (els.editPayByInput) els.editPayByInput.value = "online";
    if (els.editCardTypeInput && !els.editCardTypeInput.value) {
      els.editCardTypeInput.value = "debit";
    }
    syncEditPayByUi();
  });
  els.editCardDebit?.addEventListener("click", () => {
    if (els.editCardTypeInput) els.editCardTypeInput.value = "debit";
    syncEditPayByUi();
  });
  els.editCardCredit?.addEventListener("click", () => {
    if (els.editCardTypeInput) els.editCardTypeInput.value = "credit";
    syncEditPayByUi();
  });

  els.editCategoryInput?.addEventListener("change", () => {
    fillEditSubcategoryOptions(els.editCategoryInput.value);
  });

  els.editForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    saveEditedExpense();
  });

  els.viewDateInput?.addEventListener("change", () => {
    if (!els.viewDateInput.value) return;
    setViewDate(els.viewDateInput.value);
  });

  els.prevDayBtn?.addEventListener("click", () => {
    setViewDate(shiftISODate(viewDate || toISODate(), -1));
  });

  els.nextDayBtn?.addEventListener("click", () => {
    setViewDate(shiftISODate(viewDate || toISODate(), 1));
  });

  els.jumpTodayBtn?.addEventListener("click", () => {
    setViewDate(toISODate());
  });

  els.dayChartSelect?.addEventListener("change", () => {
    setDayChartOpen(els.dayChartSelect.value === "show");
  });
  els.dayChartHideBtn?.addEventListener("click", () => {
    hideDayChartDropdown();
  });

  els.dayChart?.addEventListener("click", (event) => {
    const bar = event.target.closest("[data-date]");
    if (!bar) return;
    setViewDate(bar.getAttribute("data-date"), { toggle: true });
  });

  els.historyList.addEventListener("click", (event) => {
    const row = event.target.closest("[data-date]");
    if (!row) return;
    setViewDate(row.getAttribute("data-date"), { toggle: true });
  });

  els.historyList.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const row = event.target.closest("[data-date]");
    if (!row) return;
    event.preventDefault();
    setViewDate(row.getAttribute("data-date"), { toggle: true });
  });

  els.settingsBtn.addEventListener("click", openSettings);
  els.openAddBtn?.addEventListener("click", () => openModal("add"));
  document.querySelectorAll(".theme-dot").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.getAttribute("data-theme")));
  });
  els.showSummaryBtn.addEventListener("click", () => showDailySummary({ force: true }));
  els.copySyncBtn?.addEventListener("click", () => copySyncLink());
  els.bannerCopyBtn?.addEventListener("click", () => copySyncLink());
  els.settingsExportBtn?.addEventListener("click", () => exportDaybookFile());
  els.settingsImportBtn?.addEventListener("click", () => openImportPicker());
  els.settingsClearTabBtn?.addEventListener("click", () => {
    if (window.confirm(`Clear all expenses on the ${dashConfig().label} tab only?`)) {
      clearActiveDashboard();
    }
  });
  els.settingsRefreshBtn?.addEventListener("click", () => refreshHomeScreenApp());
  els.bannerRefreshBtn?.addEventListener("click", () => refreshHomeScreenApp());
  els.prepareHomeBtn?.addEventListener("click", () => prepareHomescreenIcon());
  els.exportFileBtn?.addEventListener("click", () => exportDaybookFile());
  els.importFileBtn?.addEventListener("click", () => openImportPicker());
  els.topImportBtn?.addEventListener("click", () => openImportPicker());
  els.clearTabBtn?.addEventListener("click", () => {
    if (window.confirm(`Clear all expenses on the ${dashConfig().label} tab only?`)) {
      clearActiveDashboard();
    }
  });
  els.refreshAppBtn?.addEventListener("click", () => refreshHomeScreenApp());
  els.dismissRestoreBtn?.addEventListener("click", () => dismissRestorePanel());
  els.importFileInput?.addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    await importDaybookFile(file);
    event.target.value = "";
  });
  els.clipboardRestoreBtn?.addEventListener("click", () => restoreFromClipboard());
  els.restorePasteBtn?.addEventListener("click", () => {
    restoreFromPastedLink(els.restorePasteInput?.value || "");
  });
  els.iosRestoreBtn?.addEventListener("click", () => {
    restoreFromPastedLink(els.iosPasteInput?.value || "");
  });
  els.dashKwdBtn?.addEventListener("click", () => switchDashboard("kwd"));
  els.dashInrBtn?.addEventListener("click", () => switchDashboard("inr"));
  els.periodMonthBtn?.addEventListener("click", () => {
    periodMode = "month";
    renderPeriodChart();
  });
  els.periodYearBtn?.addEventListener("click", () => {
    periodMode = "year";
    renderPeriodChart();
  });

  els.settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const budget = Number(els.budgetInput.value);
    if (!Number.isFinite(budget) || budget <= 0) {
      showToast("Enter a budget greater than zero");
      return;
    }
    const wasFirstSetup = !state.lastSummaryDate;
    state.budget = budget;
    rememberMonthBudget(monthKey(), budget);
    state.currency = dashConfig().currency;
    state.dashboard = activeDash;
    state.name = els.nameInput.value.trim();
    if (els.ghTokenInput) {
      const token = els.ghTokenInput.value.trim();
      if (token) localStorage.setItem("daybook.ghToken", token);
      else localStorage.removeItem("daybook.ghToken");
    }
    await saveState();
    closeModal("settings");
    renderAll();
    if (wasFirstSetup) {
      setTimeout(() => showDailySummary(), 280);
    } else {
      showToast("Saved · copy your link for other devices");
    }
  });

  document.querySelectorAll("[data-close]").forEach((node) => {
    node.addEventListener("click", () => closeModal(node.getAttribute("data-close")));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeModal("summary");
      closeModal("settings");
      closeModal("add");
      closeModal("edit");
      closeModal("iosHome");
    }
  });

  async function applyHomescreenBootstrap() {
    try {
      if (window.__daybookLaunchGate) await window.__daybookLaunchGate;
    } catch {
      // ignore
    }
    try {
      const raw = sessionStorage.getItem("daybook.bootstrap");
      if (!raw) return null;
      sessionStorage.removeItem("daybook.bootstrap");
      const payload = JSON.parse(raw);
      if (!payload || typeof payload !== "object") return null;
      const requested = new URLSearchParams(location.search).get("dash");
      const payloadDash = payload.dashboard
        ? normalizeDash(payload.dashboard)
        : String(payload.currency || "").toUpperCase() === "INR"
          ? "inr"
          : "kwd";
      if (requested === "kwd" || requested === "inr") {
        if (payloadDash !== requested) return null;
      }
      const dashId = payloadDash;
      const normalized = normalizeState(payload, dashId);
      // Seed standalone Home Screen storage from the Chrome/service-worker snapshot.
      localStorage.setItem(storageKey(dashId), JSON.stringify(normalized));
      if (normalized.bookId && normalized.bookId !== "local") {
        localStorage.setItem(bookKey(dashId), normalized.bookId);
      }
      localStorage.setItem(`${storageKey(dashId)}.initialized`, "1");
      localStorage.setItem(`daybook.backup.${dashId}`, JSON.stringify(normalized));
      if (dashId === "kwd") {
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(normalized));
        if (normalized.bookId) localStorage.setItem(LEGACY_BOOK_KEY, normalized.bookId);
      }
      return normalized;
    } catch {
      return null;
    }
  }

  async function boot() {
    document.documentElement.style.setProperty("--ring", String(RING));
    viewDate = toISODate();
    els.dateInput.value = viewDate;
    if (els.viewDateInput) els.viewDateInput.value = viewDate;
    hideDayChartDropdown();

    migrateLegacyLedger();
    const bootstrapped = await applyHomescreenBootstrap();
    await loadSyncConfig();

    const params = new URLSearchParams(location.search);
    let bookFromUrl = params.get("book") || "";
    if (bookFromUrl === "local") bookFromUrl = bootstrapped?.bookId || "";
    const packed =
      params.get("d") ||
      (location.hash.startsWith("#d=") ? location.hash.slice(3) : "");
    const fromHomescreen =
      params.get("from") === "homescreen" || isStandalone;

    let dashFromUrl = params.get("dash");
    if (!dashFromUrl && bookFromUrl) {
      const kwdBook =
        localStorage.getItem(bookKey("kwd")) || localStorage.getItem(LEGACY_BOOK_KEY) || "";
      const inrBook = localStorage.getItem(bookKey("inr")) || "";
      if (bookFromUrl === inrBook && bookFromUrl !== kwdBook) dashFromUrl = "inr";
      else dashFromUrl = "kwd";
    }
    if (!dashFromUrl && bootstrapped?.dashboard) dashFromUrl = bootstrapped.dashboard;
    dashFromUrl = normalizeDash(dashFromUrl || localStorage.getItem(DASH_KEY) || "kwd");

    // iPhone Home Screen: apply packed URL data BEFORE anything else can mint
    // an empty book into the isolated storage container.
    let earlyPacked = null;
    if (packed) {
      try {
        earlyPacked = await decompressPayload(packed);
        const requestedDash = params.get("dash");
        if (
          earlyPacked &&
          (requestedDash === "kwd" || requestedDash === "inr") &&
          !payloadMatchesDash(earlyPacked, requestedDash)
        ) {
          earlyPacked = null;
        }
        if (earlyPacked && expenseCount(earlyPacked) > 0) {
          const packedDash = normalizeDash(earlyPacked.dashboard || dashFromUrl);
          dashFromUrl = packedDash;
          activeDash = packedDash;
          state = normalizeState(
            packedDash === "inr" ? sanitizeIndiaLedger(earlyPacked) : earlyPacked,
            packedDash
          );
          if (earlyPacked.bookId) state.bookId = earlyPacked.bookId;
          ensureBookId();
          persistLocal({ allowEmpty: false });
          bookFromUrl = state.bookId || bookFromUrl;
        }
      } catch {
        earlyPacked = null;
      }
    }

    await loadDashboardLedger(dashFromUrl, {
      bookFromUrl: bookFromUrl || bootstrapped?.bookId || "",
      packed: "",
    });
    if (earlyPacked) {
      applyPayload(earlyPacked, { force: true, dashId: dashFromUrl });
    }
    if (bootstrapped && payloadMatchesDash(bootstrapped, dashFromUrl)) {
      applyPayload(bootstrapped, {
        force: expenseCount(state) === 0 || fromHomescreen,
        dashId: dashFromUrl,
      });
    }
    // Final safety net: pull SW snapshot directly if this profile is still empty.
    if (expenseCount(state) === 0 && "caches" in window) {
      try {
        const cache = await caches.open("daybook-book-v1");
        const hit = await cache.match(
          dashFromUrl === "inr" ? "./daybook-snap-inr.json" : "./daybook-snap-kwd.json"
        );
        if (hit) {
          const snap = await hit.json();
          if (
            snap &&
            expenseCount(snap) > 0 &&
            payloadMatchesDash(snap, dashFromUrl)
          ) {
            applyPayload(snap, { force: expenseCount(state) === 0, dashId: dashFromUrl });
          }
        }
      } catch {
        // ignore
      }
    }
    if (dashFromUrl === "inr") {
      repairCopiedKuwaitRows();
      state = sanitizeIndiaLedger(normalizeState(loadLocal("inr"), "inr"));
      persistLocal({ allowEmpty: expenseCount(state) === 0 });
    }
    await updateAddressBar();
    await updateDynamicManifest();
    hideDayChartDropdown();
    renderAll();
    syncRestorePanel();
    booting = false;
    if (fromHomescreen && expenseCount(state) > 0) {
      showToast(`Home Screen restored · ${state.expenses.length} expenses`);
    }

    // Push latest local snapshot to cloud so other opens can fetch it.
    queueCloudMirror();
    if (els.syncBanner) els.syncBanner.hidden = true;

    const initKey = `${storageKey()}.initialized`;
    const hasData =
      state.expenses.length > 0 ||
      !!state.name ||
      (state.budget > 0 && state.updatedAt > 0 && localStorage.getItem(initKey));
    const isFirstRun = !localStorage.getItem(initKey) && !hasData;

    // If INR is empty but Kuwait still has expenses, tip the user to switch tabs.
    if (activeDash === "inr" && expenseCount(state) === 0) {
      try {
        const kwdRaw = localStorage.getItem(storageKey("kwd"));
        const kwd = kwdRaw ? JSON.parse(kwdRaw) : null;
        if (expenseCount(kwd) > 0) {
          showToast("Your saved expenses are on the KWD tab");
        }
      } catch {
        // ignore
      }
    }

    if (isFirstRun && expenseCount(state) === 0 && !(isIOS && isStandalone)) {
      state.budget = readBudget(state.budget, dashConfig().defaultBudget);
      await saveState({ quiet: true });
      setTimeout(openSettings, 250);
      showToast("Set your budget, then export your Daybook file after saving");
    } else if (isIOS && isStandalone && expenseCount(state) === 0) {
      showToast("Empty month — add expenses, or open Budget to import a Daybook file");
    } else {
      maybeShowDailyPopup();
      if (state.expenses.length) {
        showToast(
          `${dashConfig().label} restored · ${state.expenses.length} expenses · budget ${formatMoney(state.budget)}`
        );
      } else {
        showToast("Empty month — add expenses, then export your Daybook file");
      }
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      persistLocal();
      queueCloudMirror();
      return;
    }
    hideDayChartDropdown();
    // Re-open / return to shortcut → pull latest cloud data.
    refreshFromCloud({ render: true }).then((changed) => {
      if (changed) showToast("Updated from your Daybook link");
    });
  });

  window.addEventListener("pageshow", () => {
    hideDayChartDropdown();
  });

  window.addEventListener("focus", () => {
    if (booting) return;
    refreshFromCloud({ render: true });
  });

  window.addEventListener("online", () => {
    refreshFromCloud({ render: true });
    queueCloudMirror();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "daybook-sw-updated") {
        showToast("Daybook updated — reloading");
        setTimeout(() => location.reload(), 500);
      }
    });
    navigator.serviceWorker
      .register("./sw.js?v=38", { updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {});
        rememberBookForHomescreen(
          state.bookId || localStorage.getItem(bookKey()) || ""
        );
        if (expenseCount(state) > 0) {
          rememberBookForHomescreen(ensureBookId(), exportPayload());
        }
      })
      .catch(() => {});
  }

  // Show Import immediately, before async boot finishes.
  initTheme();
  syncRestorePanel();
  syncPayByUi();
  syncDashboardUi();
  boot();
})();
