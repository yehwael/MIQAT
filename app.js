let appState = {
  lang: getPreferredLang(),
  theme: getPreferredTheme(),
  accent: getPreferredAccent(),
  token: null,
  user: null,
  supervisingUser: null,
  adminUsersCache: [],
  inspectedClient: null,
  workspace: {
    profile: {
      uiPrefs: {
        agendaLayout: "grid",
        sectionOrder: ["greeting", "focus", "kpi", "agenda", "categories"],
        hiddenSections: [],
        hiddenKpis: []
      }
    },
    categories: [],
    tasks: [],
    focusLogs: [],
    activityLogs: []
  },
  agendaFilter: "all",
  tasksPaneView: "active",
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  alarms: (() => {
    return normalizeAlarms(safeJsonParse(safeStorageGet("miqat_alarms", "[]"), []));
  })(),
  firedAlarms: new Set(),
  extractedAiTasks: [],
  isBackgroundSyncing: false
};

let timerObj = {
  mode: "pomodoro",
  running: false,
  remainingSec: 25 * 60,
  initialSec: 25 * 60,
  elapsedSec: 0,
  targetEndMs: null,
  startedAtMs: null,
  pausedRemainingSec: 25 * 60,
  accumulatedElapsedSec: 0,
  hasStarted: false,
  clockBasis: "local",
  selectedTaskId: "",
  updatedAt: new Date().toISOString(),
  handle: null
};

let focusWakeLock = null;
let cloudPushDebounceHandle = null;
let lastProfileSyncSnapshot = null;
let isApplyingRemoteState = false;
let cloudPushInFlight = false;
let cloudPushRequested = false;
let syncWorkspaceInFlight = false;
let syncWorkspaceRequested = false;
let lastCloudPullTs = 0;

let tourState = {
  active: false,
  index: 0,
  steps: []
};

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

document.addEventListener("DOMContentLoaded", () => {
  window.scrollTo(0, 0);
  const sess = getSession();
  if (!sess) {
    window.location.replace("login.html");
    return;
  }

  appState.token = sess.token;
  appState.user = sess.user;
  toggleDrawer(false);
  window.addEventListener("resize", closeMobileDrawer, { passive: true });

  applyTheme(appState.theme);
  applyAccentColor(appState.accent, appState.theme);
  applyLanguage(appState.lang);
  attachGlobalButtonRipples();

  loadWorkspaceFromCache(appState.user.userId);
  initWorkspaceView();
  restoreNotifyRuntimeState();
  restoreFocusTimerState();
  renderNotifyControls();
  refreshClockNumbers();
  silentCloudPull(false);
  startClockLoop();
  initMobileSwipeDrawer();
  setupCloseGuard();

  setInterval(() => {
    if (document.visibilityState === "visible" && !appState.isBackgroundSyncing) {
      silentCloudPull(false);
    }
  }, 20000);
  setInterval(() => {
    if (document.visibilityState === "visible") reconcileTaskCollections();
  }, 60000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      silentCloudPull(false);
      if (timerObj.running) requestFocusWakeLock();
    } else {
      releaseFocusWakeLock();
    }
  });

  window.addEventListener("focus", () => {
    if (!appState.isBackgroundSyncing) silentCloudPull(false);
  });

  window.addEventListener("online", () => silentCloudPull(false));

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const categoryEditButton = target.closest("[data-action='edit-category']");
    if (categoryEditButton) {
      editCategory(categoryEditButton.dataset.id || "");
      return;
    }
    const categoryRemoveButton = target.closest("[data-action='remove-category']");
    if (categoryRemoveButton) {
      removeCategory(categoryRemoveButton.dataset.id || "");
      return;
    }
    const customTypeButton = target.closest("[data-action='remove-custom-type']");
    if (customTypeButton) {
      removeCustomTaskType(customTypeButton.dataset.value || "");
      return;
    }
    const alarmButton = target.closest("[data-action='delete-alarm']");
    if (alarmButton) {
      deleteCustomAlarm(alarmButton.dataset.id || "");
      return;
    }
    const calendarDayButton = target.closest("[data-action='open-calendar-day']");
    if (calendarDayButton) {
      openTaskModalOnDate(calendarDayButton.dataset.date || "");
      return;
    }
    const removeAiTaskButton = target.closest("[data-action='remove-ai-task']");
    if (removeAiTaskButton) {
      const index = Number(removeAiTaskButton.dataset.index);
      if (Number.isInteger(index) && index >= 0) {
        appState.extractedAiTasks.splice(index, 1);
        renderSmartAiPreview();
      }
      return;
    }
    const taskColorButton = target.closest("[data-action='select-task-color']");
    if (taskColorButton) {
      selectTaskColor(taskColorButton.dataset.color || "");
      return;
    }
    const categoryColorButton = target.closest("[data-action='select-category-color']");
    if (categoryColorButton) {
      selectCategoryColor(categoryColorButton.dataset.color || "");
      return;
    }
    const accentColorButton = target.closest("[data-action='set-accent-color']");
    if (accentColorButton) {
      setAccentColor(accentColorButton.dataset.color || "", true);
      return;
    }
    const reauthButton = target.closest("[data-action='logout-user']");
    if (reauthButton) {
      logoutUser();
      return;
    }
    const guideButton = target.closest("[data-guide-action]");
    if (guideButton) {
      closeInteractiveGuide();
      switch (guideButton.dataset.guideAction) {
        case "layout": enterLiveLayoutEdit(); break;
        case "ai-import": openTaskModal(null); enterModalMode("ai"); break;
        case "manual-task": openTaskModal(null); enterModalMode("manual"); break;
        case "focus": switchView("focus"); break;
        case "break": triggerBreakModal("micro"); break;
        case "break-sound": playSoftBreakSound("micro"); break;
        case "categories": switchView("categories"); break;
        case "theme-soft-light": setTheme("soft-light"); break;
        case "theme-dim": setTheme("dim"); break;
        case "theme-soft-dark": setTheme("soft-dark"); break;
        case "profile": switchView("profile"); break;
      }
      return;
    }
    const inspectButton = target.closest("[data-action='inspect-client']");
    if (inspectButton) {
      inspectClient(inspectButton.dataset.id || "");
      return;
    }
    const liveClientButton = target.closest("[data-action='enter-client-live']");
    if (liveClientButton) {
      enterClientLiveMode(liveClientButton.dataset.id || "");
    }
  });
  document.addEventListener("change", event => {
    const target = event.target instanceof HTMLInputElement ? event.target : null;
    if (!target) return;
    if (target.matches("[data-color-picker='task']")) selectTaskColor(target.value);
    if (target.matches("[data-color-picker='category']")) selectCategoryColor(target.value);
  });
  document.addEventListener("submit", event => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (form && form.matches("[data-action='save-client-account']")) {
      event.preventDefault();
      saveClientAccountCreds(event, form.dataset.id || "");
    }
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get("tour") === "1") {
    history.replaceState({}, "", "index.html");
    setTimeout(startGuidedTour, 550);
  } else {
    setTimeout(maybeShowPermissionsPrompt, 900);
  }
  setTimeout(() => window.scrollTo(0, 0), 60);
});

function reloadToHome(e) {
  if (e) e.preventDefault();
  window.miqatAllowUnload = true;
  window.location.href = "index.html";
}

function setStatusDot(state) {
  ["statusDotLive", "mobileStatusDot"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("syncing", "offline");
    if (state === "syncing") el.classList.add("syncing");
    if (state === "offline") el.classList.add("offline");
  });
}

function normalizeWorkspace(ws) {
  const base = ws && typeof ws === "object" && !Array.isArray(ws)
    ? ws
    : { profile: {}, categories: [], tasks: [], focusLogs: [], activityLogs: [] };
  const now = new Date().toISOString();
  if (!Array.isArray(base.deletedIds)) base.deletedIds = [];
  base.deletedIds = base.deletedIds.filter(d =>
    d && d.id && Number.isFinite(Date.parse(d.deletedAt))
  );
  if (!base.profile || typeof base.profile !== "object" || Array.isArray(base.profile)) base.profile = {};
  if (!base.profile.updatedAt) base.profile.updatedAt = now;
  if (!base.profile.notify || typeof base.profile.notify !== "object" || Array.isArray(base.profile.notify)) {
    base.profile.notify = {
      enabled: true,
      microEveryMin: 20,
      microDurationSec: 20,
      restEveryMin: 50,
      restDurationMin: 5,
      dailyLimitHours: 8,
      strictMode: false
    };
  }
  if (!Array.isArray(base.profile.customTypes)) base.profile.customTypes = [];
  base.profile.customTypes = base.profile.customTypes.filter(value => typeof value === "string");
  if (!base.profile.uiPrefs || typeof base.profile.uiPrefs !== "object" || Array.isArray(base.profile.uiPrefs)) {
    base.profile.uiPrefs = {
      agendaLayout: "grid",
      sectionOrder: ["greeting", "focus", "kpi", "agenda", "categories"],
      kpiOrder: ["today", "important", "completion", "focusMins"],
      hiddenSections: [],
      hiddenKpis: []
    };
  }
  if (!Array.isArray(base.profile.uiPrefs.sectionOrder)) {
    base.profile.uiPrefs.sectionOrder = ["greeting", "focus", "kpi", "agenda", "categories"];
    base.profile.uiPrefs.v = 2;
  } else {
    if (!base.profile.uiPrefs.sectionOrder.includes("greeting")) {
      base.profile.uiPrefs.sectionOrder.unshift("greeting");
    }
    if ((base.profile.uiPrefs.v || 1) < 2) {
      const filtered = base.profile.uiPrefs.sectionOrder.filter(x => x !== "focus");
      const gIdx = filtered.indexOf("greeting");
      filtered.splice(gIdx + 1, 0, "focus");
      base.profile.uiPrefs.sectionOrder = filtered;
      base.profile.uiPrefs.v = 2;
    }
  }
  if (!Array.isArray(base.profile.uiPrefs.kpiOrder)) {
    base.profile.uiPrefs.kpiOrder = ["today", "important", "completion", "focusMins"];
  }
  if (!Array.isArray(base.profile.uiPrefs.hiddenSections)) base.profile.uiPrefs.hiddenSections = [];
  if (!Array.isArray(base.profile.uiPrefs.hiddenKpis)) base.profile.uiPrefs.hiddenKpis = [];
  if (!base.profile.uiPrefs.agendaLayout) base.profile.uiPrefs.agendaLayout = "grid";

  if (!base.profile.notify) {
    base.profile.notify = {
      enabled: true,
      microEveryMin: 20,
      microDurationSec: 20,
      restEveryMin: 50,
      restDurationMin: 5,
      dailyLimitHours: 8,
      strictMode: false
    };
  }
  if (!base.notifyStats || base.notifyStats.date !== todayISO()) {
    base.notifyStats = { date: todayISO(), breaksDone: 0, activeSec: 0 };
  }

  if (!Array.isArray(base.categories) || !base.categories.length) {
    base.categories = [
      { id: "cat_daily", nameAr: "المهام اليومية", nameEn: "Daily Tasks", color: "#4F46E5" },
      { id: "cat_work", nameAr: "العمل والمشاريع", nameEn: "Work & Projects", color: "#0D9488" },
      { id: "cat_personal", nameAr: "شخصي وصحة", nameEn: "Personal & Health", color: "#D97706" }
    ];
  }
  if (!Array.isArray(base.tasks)) base.tasks = [];
  if (!Array.isArray(base.focusLogs)) base.focusLogs = [];
  if (!Array.isArray(base.activityLogs)) base.activityLogs = [];
  base.activityLogs = base.activityLogs.filter(item => item && typeof item === "object" && !Array.isArray(item));
  ["tasks", "categories", "focusLogs"].forEach(key => {
    base[key] = base[key].filter(item => item && typeof item === "object" && !Array.isArray(item));
    base[key].forEach(item => {
      if (!item.id) item.id = key + "_" + Date.now() + "_" + Math.floor(Math.random() * 9999);
      item.id = String(item.id);
      if (!item.updatedAt) item.updatedAt = now;
      item.updatedAt = String(item.updatedAt);
      if (key === "categories") {
        item.nameAr = String(item.nameAr || item.nameEn || "تصنيف");
        item.nameEn = String(item.nameEn || item.nameAr || "Category");
        item.color = safeHexColor(item.color, "#4F46E5");
      } else if (key === "tasks") {
        item.title = String(item.title || "");
        item.notes = String(item.notes || "");
        item.date = String(item.date || "");
        item.time = String(item.time || "");
        item.categoryId = String(item.categoryId || "");
        item.type = String(item.type || "");
        item.typeLabel = String(item.typeLabel || "");
        item.priority = String(item.priority || "");
        item.duration = Number(item.duration) || 0;
        item.color = item.color ? safeHexColor(item.color, "") : "";
        item.completed = Boolean(item.completed || item.status === "done");
        item.skipped = Boolean(item.skipped || item.status === "skipped");
        item.isImportant = Boolean(item.isImportant);
        item.status = item.skipped ? "skipped" : item.completed ? "done" : "todo";
      } else {
        item.taskTitle = String(item.taskTitle || "");
        item.minutes = Number(item.minutes) || 0;
        item.date = String(item.date || "");
        item.timestamp = String(item.timestamp || "");
      }
    });
  });
  base.activityLogs.forEach(item => {
    item.id = String(item.id || "");
    item.action = String(item.action || "");
    item.details = String(item.details || "");
    item.timestamp = String(item.timestamp || "");
  });
  base.categories.forEach(item => { item.id = String(item.id || ""); });
  base.focusLogs.forEach(item => {
    item.id = String(item.id || "");
    item.updatedAt = String(item.updatedAt || now);
  });
  if (!base.timerState || typeof base.timerState !== "object" || Array.isArray(base.timerState)) {
    base.timerState = {
      mode: "pomodoro",
      running: false,
      initialSec: (Number(base.profile.defaultFocus) || 25) * 60,
      targetEndMs: null,
      startedAtMs: null,
      pausedRemainingSec: (Number(base.profile.defaultFocus) || 25) * 60,
      accumulatedElapsedSec: 0,
      hasStarted: false,
      clockBasis: "local",
      selectedTaskId: "",
      updatedAt: now
    };
  } else {
    base.timerState.initialSec = Number(base.timerState.initialSec) || 1500;
    const remaining = Number(base.timerState.pausedRemainingSec);
    base.timerState.pausedRemainingSec = Number.isFinite(remaining) ? Math.max(0, remaining) : base.timerState.initialSec;
    const elapsed = Number(base.timerState.accumulatedElapsedSec);
    base.timerState.accumulatedElapsedSec = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
    if (typeof base.timerState.hasStarted !== "boolean") {
      base.timerState.hasStarted = Boolean(
        base.timerState.running ||
        base.timerState.accumulatedElapsedSec > 0 ||
        base.timerState.pausedRemainingSec < base.timerState.initialSec
      );
    }
    if (base.timerState.clockBasis !== "server") base.timerState.clockBasis = "local";
  }
  return base;
}

function safeHexColor(value, fallback = "#4F46E5") {
  const color = String(value || "");
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

function normalizeAlarms(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(alarm => alarm && typeof alarm === "object" && !Array.isArray(alarm)).map(alarm => ({
    ...alarm,
    id: String(alarm.id || ("alarm_" + Date.now() + "_" + Math.floor(Math.random() * 9999))),
    time: String(alarm.time || ""),
    label: String(alarm.label || ""),
    sound: String(alarm.sound || ""),
    updatedAt: String(alarm.updatedAt || new Date().toISOString())
  }));
}

function loadWorkspaceFromCache(userId) {
  const raw = safeStorageGet("miqat_ws_" + userId);
  if (raw) {
    try {
      appState.workspace = normalizeWorkspace(JSON.parse(raw));
      rememberProfileSyncSnapshot();
      return true;
    } catch (e) {}
  }
  appState.workspace = normalizeWorkspace(null);
  rememberProfileSyncSnapshot();
  return false;
}

function rememberProfileSyncSnapshot() {
  const profile = { ...(appState.workspace.profile || {}) };
  delete profile.updatedAt;
  lastProfileSyncSnapshot = JSON.stringify(profile);
}

function saveWorkspaceToCache(userId, ws) {
  safeStorageSet("miqat_ws_" + userId, JSON.stringify(ws));
}

function recordDeletedId(id, type) {
  if (!id) return;
  if (!Array.isArray(appState.workspace.deletedIds)) appState.workspace.deletedIds = [];
  const now = new Date().toISOString();
  const idx = appState.workspace.deletedIds.findIndex(d =>
    d.id === id && (!d.type || d.type === type)
  );
  if (idx >= 0) appState.workspace.deletedIds[idx] = { id, type, deletedAt: now };
  else appState.workspace.deletedIds.push({ id, type, deletedAt: now });
}

function scheduleCloudPush(delay = 800) {
  if (cloudPushDebounceHandle) clearTimeout(cloudPushDebounceHandle);
  cloudPushDebounceHandle = setTimeout(() => {
    cloudPushDebounceHandle = null;
    syncWorkspace();
  }, delay);
}

function initWorkspaceView() {
  bindTaskActionDelegation("dashboardAgendaContainer");
  bindTaskActionDelegation("allTasksContainer");
  const adminBtn = document.getElementById("navAdminBtn");
  if (adminBtn) {
    const isAdmin = appState.user && appState.user.role === "admin" && !appState.supervisingUser;
    adminBtn.style.display = isAdmin ? "flex" : "none";
  }

  const defMins = Number(appState.workspace.profile?.defaultFocus) || 25;
  if (!safeStorageGet("miqat_focus_runtime_" + (appState.user?.userId || ""))) {
    applyTimerPreset(defMins);
  }

  const nCfg = appState.workspace.profile?.notify;
  if (nCfg && !safeStorageGet("miqat_notify_runtime_" + (appState.user?.userId || ""))) {
    notifyRuntime.microRemSec = (nCfg.microEveryMin || 20) * 60;
    notifyRuntime.restRemSec = (nCfg.restEveryMin || 50) * 60;
  }
  renderAll();
}

function bindTaskActionDelegation(containerId) {
  const container = document.getElementById(containerId);
  if (!container || container.dataset.taskActionsBound === "true") return;
  container.dataset.taskActionsBound = "true";
  container.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target.closest("[data-action]") : null;
    if (!target || !container.contains(target)) return;
    const action = target.dataset.action;
    if (!["toggle-task", "remove-task", "focus-task", "edit-task", "skip-task"].includes(action)) return;
    event.stopPropagation();
    const id = target.dataset.id || "";
    if (action === "toggle-task") toggleTaskDone({ currentTarget: target }, id);
    else if (action === "remove-task") removeTask(id);
    else if (action === "focus-task") focusTaskNow(id);
    else if (action === "edit-task") openTaskModal(id);
    else if (action === "skip-task") skipTask(id);
  });
}

function logActivity(action, details) {
  if (!appState.workspace.activityLogs) appState.workspace.activityLogs = [];
  appState.workspace.activityLogs.unshift({
    id: "act_" + Date.now() + "_" + Math.floor(Math.random() * 999),
    timestamp: new Date().toISOString(),
    action,
    details
  });
  if (appState.workspace.activityLogs.length > 200) {
    appState.workspace.activityLogs = appState.workspace.activityLogs.slice(0, 200);
  }
}

function formatFocusMinutes(value) {
  const minutes = Number(value) || 0;
  return appState.lang === "ar" ? `${minutes} دقيقة` : `${minutes}m`;
}

function localizeActivityAction(action) {
  const labels = {
    UI_CUSTOMIZE: ["تخصيص الواجهة", "Layout Updated"],
    TASK_EDIT: ["تعديل مهمة", "Task Edited"],
    TASK_ADD: ["إضافة مهمة", "Task Added"],
    TASK_DONE: ["إتمام مهمة", "Task Completed"],
    TASK_REOPEN: ["إعادة فتح مهمة", "Task Reopened"],
    TASK_DELETE: ["حذف مهمة", "Task Deleted"],
    SMART_IMPORT: ["استيراد ذكي", "Smart Import"],
    EXPORT: ["تصدير", "Export"],
    FOCUS_LOG: ["جلسة تركيز", "Focus Session"],
    ALARM_SET: ["ضبط منبه", "Alarm Set"],
    ALERT_PRE60: ["تنبيه قبل ساعة", "One-Hour Alert"],
    ALERT_PRE30: ["تنبيه قبل 30 دقيقة", "30-Minute Alert"],
    ALERT_PRE10: ["تنبيه قبل 10 دقائق", "10-Minute Alert"],
    ALERT_FIRED: ["انطلاق تنبيه", "Alert Triggered"],
    NOTIFY_SETTINGS: ["إعدادات الاستراحات", "Break Settings"],
    NOTIFY_BREAK_DONE: ["إتمام استراحة", "Break Completed"],
    CATEGORY_EDIT: ["تعديل تصنيف", "Category Edited"],
    CATEGORY_ADD: ["إضافة تصنيف", "Category Added"],
    CATEGORY_DELETE: ["حذف تصنيف", "Category Deleted"],
    CUSTOM_TYPE_ADD: ["إضافة نوع مخصص", "Custom Type Added"],
    SETTINGS: ["الإعدادات", "Settings"],
    PROFILE_SAVE: ["حفظ الملف الشخصي", "Profile Saved"],
    ADMIN_EDIT: ["تعديل إداري", "Admin Edit"],
    ONBOARDING: ["إعداد الحساب", "Account Setup"],
    LOGIN: ["تسجيل الدخول", "Sign In"],
    REGISTER: ["إنشاء حساب", "Account Created"]
  };
  const pair = labels[String(action || "")];
  return pair ? pair[appState.lang === "ar" ? 0 : 1] : translateUiText(action || "", appState.lang);
}

function localizeActivityDetails(details) {
  const value = String(details || "");
  if (appState.lang !== "en") {
    const languageMatch = value.match(/^تغيير اللغة إلى: (ar|en)$/);
    if (languageMatch) return `تغيير اللغة إلى ${languageMatch[1] === "ar" ? "العربية" : "الإنجليزية"}`;
    const themeMatch = value.match(/^تغيير وضع القراءة إلى: (.*)$/);
    if (themeMatch) {
      const themes = {
        "soft-light": "نهاري هادئ",
        "warm-dim": "متوسط دافئ",
        "soft-dark": "داكن مريح"
      };
      return `تغيير وضع القراءة إلى: ${themes[themeMatch[1]] || themeMatch[1]}`;
    }
    return translateUiText(value, "ar");
  }
  const rules = [
    [/^إضافة موعد: (.*)$/, (_, title) => `Added event: ${title}`],
    [/^تعديل موعد: (.*)$/, (_, title) => `Edited event: ${title}`],
    [/^حذف موعد: (.*)$/, (_, title) => `Deleted event: ${title}`],
    [/^إتمام: (.*)$/, (_, title) => `Completed: ${title}`],
    [/^إعادة فتح: (.*)$/, (_, title) => `Reopened: ${title}`],
    [/^استيراد ذكي لعدد (\d+) موعد$/, (_, count) => `Smart-imported ${count} events`],
    [/^تسجيل (\d+) دقيقة تركيز \((.*)\)$/, (_, minutes, title) => `Logged ${minutes} focus minutes (${title})`],
    [/^ضبط منبه على (.*)$/, (_, alarm) => `Set alarm for ${alarm}`],
    [/^تحديث تخطيط لوحة القيادة$/, () => "Updated dashboard layout"],
    [/^تصدير ملف الجدول$/, () => "Exported schedule file"],
    [/^تغيير اللغة إلى: (ar|en)$/, (_, lang) => `Language changed to ${lang === "ar" ? "Arabic" : "English"}`],
    [/^تغيير وضع القراءة إلى: (.*)$/, (_, theme) => `Reading theme changed to ${theme}`],
    [/^تغيير لون النظام إلى: (.*)$/, (_, color) => `Accent color changed to ${color}`],
    [/^تحديث إعدادات الراحة \(قصيرة كل (\d+)د، طويلة كل (\d+)د\)$/, (_, shortEvery, longEvery) => `Updated break settings (short every ${shortEvery} min, long every ${longEvery} min)`],
    [/^إتمام استراحة رئيسية$/, () => "Completed a long break"],
    [/^إتمام استراحة قصيرة$/, () => "Completed a short break"],
    [/^تعديل تصنيف: (.*)$/, (_, name) => `Edited category: ${name}`],
    [/^إضافة تصنيف: (.*)$/, (_, name) => `Added category: ${name}`],
    [/^حذف تصنيف: (.*)$/, (_, name) => `Deleted category: ${name}`],
    [/^إضافة نوع مخصص: (.*)$/, (_, name) => `Added custom type: ${name}`],
    [/^تحديث الملف الشخصي \((.*)\)$/, (_, name) => `Updated profile (${name})`],
    [/^تنبيه قبل ساعة: (.*)$/, (_, title) => `One-hour reminder: ${title}`],
    [/^تأكيد قبل 30 دقيقة: (.*)$/, (_, title) => `30-minute reminder: ${title}`],
    [/^تنبيه صوتي قبل 10 دقائق: (.*)$/, (_, title) => `10-minute alarm: ${title}`],
    [/^انطلاق تنبيه: (.*)$/, (_, title) => `Alert started: ${title}`]
  ];
  for (const [pattern, render] of rules) {
    const match = value.match(pattern);
    if (match) return render(...match);
  }
  return translateUiText(value, "en");
}

async function syncWorkspace() {
  if (!appState.user || !appState.token || isApplyingRemoteState) return;
  if (syncWorkspaceInFlight || cloudPushInFlight || appState.isBackgroundSyncing) {
    syncWorkspaceRequested = true;
    return;
  }
  syncWorkspaceInFlight = true;
  try {
  if (!appState.workspace.profile) appState.workspace.profile = {};
  const profile = { ...appState.workspace.profile };
  delete profile.updatedAt;
  const profileSnapshot = JSON.stringify(profile);
  if (lastProfileSyncSnapshot !== null && profileSnapshot !== lastProfileSyncSnapshot) {
    appState.workspace.profile.updatedAt = new Date(synchronizedNowMs()).toISOString();
  }
  lastProfileSyncSnapshot = profileSnapshot;
  saveWorkspaceToCache(appState.user.userId, appState.workspace);
  renderAll();
  setStatusDot("syncing");

  if (appState.supervisingUser) {
    try {
      const res = await cloudPost({
        action: "admin_update_user_workspace",
        adminUserId: appState.supervisingUser.adminUserBackup.userId,
        token: appState.token,
        targetUserId: appState.user.userId,
        workspace: appState.workspace,
        alarms: appState.alarms,
        note: "تعديل مباشر من المشرف"
      });
      setStatusDot(res.success ? "ok" : "offline");
    } catch (e) {
      setStatusDot("offline");
    }
    return;
  }

  const pendingKey = "miqat_cloud_pending_" + appState.user.userId;
  safeStorageSet(pendingKey, "1");
  try {
    const res = await cloudPost({
      action: "sync_push",
      userId: appState.user.userId,
      token: appState.token,
      workspace: appState.workspace,
      alarms: appState.alarms
    });
    if (res.success && res.workspace) {
      const pushedWorkspace = normalizeWorkspace(res.workspace);
      const mergedWorkspace = mergeWorkspaceSnapshot(pushedWorkspace, normalizeWorkspace(appState.workspace));
      const pushedAlarms = normalizeAlarms(res.alarms);
      const mergedAlarms = mergeAlarmSnapshots(pushedAlarms, appState.alarms, mergedWorkspace.deletedIds);
      const hasNewerLocalChanges =
        JSON.stringify(mergedWorkspace) !== JSON.stringify(pushedWorkspace) ||
        JSON.stringify(mergedAlarms) !== JSON.stringify(pushedAlarms);
      appState.workspace = mergedWorkspace;
      rememberProfileSyncSnapshot();
      if (Array.isArray(res.alarms)) {
        appState.alarms = mergedAlarms;
        safeStorageSet("miqat_alarms", JSON.stringify(appState.alarms));
      }
      saveWorkspaceToCache(appState.user.userId, appState.workspace);
      if (appState.workspace.timerState) applyRemoteTimerState(appState.workspace.timerState);
      renderAll();
      if (hasNewerLocalChanges) {
        safeStorageSet(pendingKey, "1");
        setTimeout(() => syncWorkspace(), 0);
      } else {
        safeStorageRemove(pendingKey);
      }
    } else {
      safeStorageSet(pendingKey, "1");
    }
    setStatusDot(res.success ? "ok" : "offline");
  } catch (e) {
    safeStorageSet(pendingKey, "1");
    setStatusDot("offline");
  }
  } finally {
    syncWorkspaceInFlight = false;
    if (syncWorkspaceRequested) {
      syncWorkspaceRequested = false;
      setTimeout(syncWorkspace, 0);
    }
    if (cloudPushRequested) {
      cloudPushRequested = false;
      setTimeout(pushCloudNow, 0);
    }
  }
}

async function pushCloudNow() {
  if (!appState.user || !appState.token || isApplyingRemoteState) return;
  const userId = appState.user.userId;
  const pendingKey = "miqat_cloud_pending_" + userId;
  saveWorkspaceToCache(userId, appState.workspace);
  safeStorageSet(pendingKey, "1");
  if (syncWorkspaceInFlight || appState.isBackgroundSyncing) {
    cloudPushRequested = true;
    return;
  }
  if (cloudPushInFlight) {
    cloudPushRequested = true;
    return;
  }
  cloudPushInFlight = true;
  try {
    if (!appState.workspace.profile) appState.workspace.profile = {};
    const profile = { ...appState.workspace.profile };
    delete profile.updatedAt;
    const profileSnapshot = JSON.stringify(profile);
    if (lastProfileSyncSnapshot !== null && profileSnapshot !== lastProfileSyncSnapshot) {
      appState.workspace.profile.updatedAt = new Date(synchronizedNowMs()).toISOString();
    }
    lastProfileSyncSnapshot = profileSnapshot;
    saveWorkspaceToCache(userId, appState.workspace);
    safeStorageSet(pendingKey, "1");
    setStatusDot("syncing");

    if (appState.supervisingUser) {
      const res = await cloudPost({
        action: "admin_update_user_workspace",
        adminUserId: appState.supervisingUser.adminUserBackup.userId,
        token: appState.token,
        targetUserId: userId,
        workspace: appState.workspace,
        alarms: appState.alarms,
        note: "تعديل مباشر من المشرف"
      });
      if (!res.success) throw new Error(res.message || "Workspace push failed");
      safeStorageRemove(pendingKey);
      setStatusDot("ok");
      return;
    }

    const pushedWorkspace = JSON.parse(JSON.stringify(appState.workspace));
    const pushedAlarms = JSON.parse(JSON.stringify(appState.alarms));
    const res = await cloudPost({
      action: "sync_push",
      userId,
      token: appState.token,
      workspace: pushedWorkspace,
      alarms: pushedAlarms
    });
    if (!res.success || !res.workspace) {
      throw new Error(res.message || "Workspace push failed");
    }

    const beforeTasks = snapshotFingerprint(appState.workspace.tasks);
    const beforeTimerState = snapshotFingerprint(appState.workspace.timerState);
    let cloudAlarms = [];
    isApplyingRemoteState = true;
    try {
      const cloudWorkspace = normalizeWorkspace(res.workspace);
      const mergedWorkspace = mergeWorkspaceSnapshot(cloudWorkspace, normalizeWorkspace(appState.workspace));
      cloudAlarms = normalizeAlarms(res.alarms);
      const mergedAlarms = mergeAlarmSnapshots(cloudAlarms, appState.alarms, mergedWorkspace.deletedIds);
      appState.workspace = mergedWorkspace;
      if (Array.isArray(res.alarms)) appState.alarms = mergedAlarms;
      rememberProfileSyncSnapshot();
      saveWorkspaceToCache(userId, appState.workspace);
      if (Array.isArray(res.alarms)) safeStorageSet("miqat_alarms", JSON.stringify(appState.alarms));
    } finally {
      isApplyingRemoteState = false;
    }

    if (beforeTasks !== snapshotFingerprint(appState.workspace.tasks)) {
      refreshTaskCollections();
      renderCalendarPane();
      lucide.createIcons();
    }
    if (beforeTimerState !== snapshotFingerprint(appState.workspace.timerState)) {
      applyRemoteTimerState(appState.workspace.timerState);
    }
    const cloudWorkspaceSnapshot = normalizeWorkspace(res.workspace);
    const mergedAgainstCloud = mergeWorkspaceSnapshot(cloudWorkspaceSnapshot, normalizeWorkspace(appState.workspace));
    const newerLocalChanges =
      snapshotFingerprint(mergedAgainstCloud) !== snapshotFingerprint(cloudWorkspaceSnapshot) ||
      snapshotFingerprint(mergeAlarmSnapshots(cloudAlarms, appState.alarms, appState.workspace.deletedIds)) !==
        snapshotFingerprint(cloudAlarms);
    if (newerLocalChanges) {
      safeStorageSet(pendingKey, "1");
      cloudPushRequested = true;
    } else {
      safeStorageRemove(pendingKey);
    }
    setStatusDot("ok");
  } catch (e) {
    safeStorageSet(pendingKey, "1");
    setStatusDot("offline");
  } finally {
    cloudPushInFlight = false;
    if (cloudPushRequested) {
      cloudPushRequested = false;
      setTimeout(pushCloudNow, 0);
    }
    if (syncWorkspaceRequested) {
      syncWorkspaceRequested = false;
      setTimeout(syncWorkspace, 0);
    }
  }
}

function mergeWorkspaceSnapshot(cloud, local) {
  const merged = { ...cloud };
  const deletedMap = new Map();
  [...(cloud.deletedIds || []), ...(local.deletedIds || [])].forEach(deletion => {
    if (!deletion || !deletion.id || !deletion.deletedAt) return;
    const key = `${deletion.type || ""}:${deletion.id}`;
    const previous = deletedMap.get(key);
    if (!previous || Date.parse(deletion.deletedAt) > Date.parse(previous.deletedAt)) {
      deletedMap.set(key, deletion);
    }
  });
  merged.deletedIds = [...deletedMap.values()];

  const newer = (candidate, existing) => {
    if (!existing) return true;
    const candidateAt = Date.parse(candidate?.updatedAt || "") || 0;
    const existingAt = Date.parse(existing?.updatedAt || "") || 0;
    return candidateAt > existingAt;
  };
  ["profile", "timerState", "layout", "preferences"].forEach(key => {
    if (newer(local[key], cloud[key])) merged[key] = local[key];
  });
  ["tasks", "categories", "focusLogs"].forEach(key => {
    const byId = new Map();
    [...(cloud[key] || []), ...(local[key] || [])].forEach(item => {
      if (!item?.id) return;
      const current = byId.get(String(item.id));
      if (newer(item, current)) byId.set(String(item.id), item);
    });
    const type = { tasks: "task", categories: "category", focusLogs: "focusLog" }[key];
    merged[key] = [...byId.values()].filter(item => {
      const deletion = merged.deletedIds.find(entry =>
        entry.id === item.id && (!entry.type || entry.type === type)
      );
      return !deletion || Date.parse(deletion.deletedAt) < (Date.parse(item.updatedAt || "") || 0);
    });
  });
  const logs = new Map();
  [...(cloud.activityLogs || []), ...(local.activityLogs || [])].forEach(log => {
    if (log?.id) logs.set(String(log.id), log);
  });
  merged.activityLogs = [...logs.values()]
    .sort((a, b) => Date.parse(b.timestamp || "") - Date.parse(a.timestamp || ""))
    .slice(0, 200);
  return merged;
}

function mergeAlarmSnapshots(cloudAlarms, localAlarms, deletedIds) {
  const byId = new Map();
  [...(cloudAlarms || []), ...(localAlarms || [])].forEach(alarm => {
    if (!alarm?.id) return;
    const current = byId.get(String(alarm.id));
    if (!current || (Date.parse(alarm.updatedAt || "") || 0) > (Date.parse(current.updatedAt || "") || 0)) {
      byId.set(String(alarm.id), alarm);
    }
  });
  return [...byId.values()].filter(alarm => {
    const deletion = (deletedIds || []).find(entry =>
      entry.id === alarm.id && (!entry.type || entry.type === "alarm")
    );
    return !deletion || Date.parse(deletion.deletedAt) < (Date.parse(alarm.updatedAt || "") || 0);
  });
}

async function silentCloudPull(logLogin = false) {
  if (!appState.user || !appState.token || appState.isBackgroundSyncing) return;
  if (cloudPushInFlight || syncWorkspaceInFlight) return;
  const pendingKey = "miqat_cloud_pending_" + appState.user.userId;
  if (safeStorageGet(pendingKey) === "1") {
    await pushCloudNow();
    if (cloudPushInFlight || syncWorkspaceInFlight || safeStorageGet(pendingKey) === "1") return;
  }
  const now = Date.now();
  if (now - lastCloudPullTs < 8000) return;
  lastCloudPullTs = now;
  appState.isBackgroundSyncing = true;
  const previous = {
    tasks: snapshotFingerprint(appState.workspace.tasks),
    categories: snapshotFingerprint(appState.workspace.categories),
    profile: snapshotFingerprint(appState.workspace.profile),
    uiPrefs: snapshotFingerprint(appState.workspace.profile?.uiPrefs),
    customTypes: snapshotFingerprint(appState.workspace.profile?.customTypes),
    timerState: snapshotFingerprint(appState.workspace.timerState),
    focusLogs: snapshotFingerprint(appState.workspace.focusLogs),
    alarms: snapshotFingerprint(appState.alarms),
    user: snapshotFingerprint(appState.user),
    lang: appState.lang
  };
  try {
    const data = await cloudPost({
      action: "sync_pull",
      userId: appState.user.userId,
      token: appState.token,
      logLogin
    });
    if (data.success && data.workspace) {
      isApplyingRemoteState = true;
      try {
        const cloudWorkspace = normalizeWorkspace(data.workspace);
        const localWorkspace = normalizeWorkspace(appState.workspace);
        const localProfileIsNewer =
          (Date.parse(localWorkspace.profile.updatedAt || "") || 0) >
          (Date.parse(cloudWorkspace.profile.updatedAt || "") || 0);
        const mergedWorkspace = mergeWorkspaceSnapshot(cloudWorkspace, localWorkspace);
        const cloudAlarms = normalizeAlarms(data.alarms);
        const mergedAlarms = mergeAlarmSnapshots(cloudAlarms, appState.alarms, mergedWorkspace.deletedIds);
        appState.workspace = mergedWorkspace;
        rememberProfileSyncSnapshot();
        if (data.user) {
          const profileName = localProfileIsNewer
            ? localWorkspace.profile.displayName
            : mergedWorkspace.profile.displayName;
          appState.user = {
            ...data.user,
            name: profileName || data.user.name || appState.user.name
          };
          saveSession(appState.token, appState.user);
        }
        if (Array.isArray(data.alarms)) {
          appState.alarms = mergedAlarms;
          safeStorageSet("miqat_alarms", JSON.stringify(appState.alarms));
        }

        const prof = appState.workspace.profile;
        if (prof.theme && prof.theme !== appState.theme) {
          appState.theme = prof.theme;
          safeStorageSet("miqat_theme", prof.theme);
          applyTheme(prof.theme);
        }
        if (prof.accent && prof.accent !== appState.accent) {
          appState.accent = prof.accent;
          safeStorageSet("miqat_accent", prof.accent);
          applyAccentColor(prof.accent, appState.theme);
        }
        if (prof.lang && prof.lang !== appState.lang) {
          appState.lang = prof.lang;
          safeStorageSet("miqat_lang", prof.lang);
          applyLanguage(prof.lang);
        }
        if (typeof prof.soundEnabled === "boolean") setSoundEnabled(prof.soundEnabled);
        saveWorkspaceToCache(appState.user.userId, appState.workspace);
      } finally {
        isApplyingRemoteState = false;
      }

      appState.isBackgroundSyncing = false;
      const current = {
        tasks: snapshotFingerprint(appState.workspace.tasks),
        categories: snapshotFingerprint(appState.workspace.categories),
        profile: snapshotFingerprint(appState.workspace.profile),
        uiPrefs: snapshotFingerprint(appState.workspace.profile?.uiPrefs),
        customTypes: snapshotFingerprint(appState.workspace.profile?.customTypes),
        timerState: snapshotFingerprint(appState.workspace.timerState),
        focusLogs: snapshotFingerprint(appState.workspace.focusLogs),
        alarms: snapshotFingerprint(appState.alarms),
        user: snapshotFingerprint(appState.user)
      };
      const tasksChanged = previous.tasks !== current.tasks;
      const categoriesChanged = previous.categories !== current.categories;
      const profileChanged = previous.profile !== current.profile;
      const userChanged = previous.user !== current.user;
      const alarmsChanged = previous.alarms !== current.alarms;
      const focusLogsChanged = previous.focusLogs !== current.focusLogs;
      const languageChanged = previous.lang !== appState.lang;
      const categoriesOrTypesChanged =
        categoriesChanged || previous.customTypes !== current.customTypes;

      if (previous.timerState !== current.timerState) {
        applyRemoteTimerState(appState.workspace.timerState);
      }
      if (profileChanged && previous.uiPrefs !== current.uiPrefs) {
        applyUiCustomization();
      }
      if (profileChanged || userChanged) {
        updateSidebarUserDisplay();
        renderDashboardStats();
      }
      if (categoriesOrTypesChanged && !document.querySelector(".modal-backdrop.open")) {
        populateCategoryDropdowns();
        populateTaskTypeDropdowns();
        if (document.getElementById("view-categories")?.classList.contains("active")) {
          renderCategoriesPane();
        }
      }
      if (tasksChanged || categoriesChanged || languageChanged || previous.customTypes !== current.customTypes) {
        refreshTaskCollections();
        renderImportantEventsSection();
      }
      if (tasksChanged || categoriesChanged) {
        renderCalendarPane();
      }
      if (focusLogsChanged && document.getElementById("view-focus")?.classList.contains("active")) {
        renderFocusLogsBox();
      }
      if (alarmsChanged) renderAlarmsBox();

      const changed = tasksChanged || categoriesChanged || profileChanged || userChanged ||
        alarmsChanged || focusLogsChanged || previous.timerState !== current.timerState;
      if (changed) {
        lucide.createIcons();
        setStatusDot("ok");
      }
    } else {
      // Keep user logged in locally even if cloud token expired; only explicit sign-out clears session
      setStatusDot("offline");
    }
  } catch (e) {
    setStatusDot("offline");
  } finally {
    appState.isBackgroundSyncing = false;
    if (cloudPushRequested) {
      cloudPushRequested = false;
      setTimeout(pushCloudNow, 0);
    }
    if (syncWorkspaceRequested) {
      syncWorkspaceRequested = false;
      setTimeout(syncWorkspace, 0);
    }
  }
}

function snapshotFingerprint(value) {
  const canonicalize = input => {
    if (Array.isArray(input)) {
      const values = input.map(canonicalize);
      if (values.every(item => item && typeof item === "object" && !Array.isArray(item) && item.id)) {
        values.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }
      return values;
    }
    if (input && typeof input === "object") {
      return Object.keys(input).sort().reduce((result, key) => {
        result[key] = canonicalize(input[key]);
        return result;
      }, {});
    }
    return input;
  };
  return JSON.stringify(canonicalize(value));
}

async function logoutUser() {
  window.miqatAllowUnload = true;
  const sess = getSession();
  if (sess && sess.token && sess.user) {
    try {
      await Promise.race([
        cloudPost({
          action: "logout",
          keepalive: true,
          userId: sess.user.userId,
          token: sess.token
        }),
        new Promise(resolve => setTimeout(resolve, 5000))
      ]);
    } catch (e) {}
  }
  clearSession();
  window.location.replace("login.html");
}

let hasUnsavedProfileChanges = false;

function markProfileDirty() {
  hasUnsavedProfileChanges = true;
  const b = document.getElementById("profUnsavedBadge");
  if (b) b.style.display = "inline-flex";
}

function clearProfileDirty() {
  hasUnsavedProfileChanges = false;
  const b = document.getElementById("profUnsavedBadge");
  if (b) b.style.display = "none";
}

function switchView(viewId) {
  if (hasUnsavedProfileChanges && viewId !== "profile") {
    const confirmMessage = appState.lang === "en"
      ? "You have unsaved account changes. Leave without saving?"
      : "لديك تغييرات غير محفوظة في بيانات الحساب. هل أنت متأكد من المغادرة بدون حفظ؟";
    if (!confirm(confirmMessage)) {
      return;
    }
    clearProfileDirty();
  }
  document.querySelectorAll(".view-pane").forEach(v => v.classList.remove("active"));
  const pane = document.getElementById("view-" + viewId);
  if (pane) pane.classList.add("active");

  document.querySelectorAll(".nav-link, .bottom-nav-btn").forEach(n => {
    n.classList.toggle("active", n.getAttribute("data-view") === viewId);
  });

  const titleKeys = {
    dashboard: "navDashboard",
    calendar: "navCalendar",
    tasks: "navTasks",
    focus: "navFocus",
    categories: "navCategories",
    profile: "navProfile",
    admin: "navAdmin"
  };
  const titleEl = document.getElementById("activeViewTitle");
  if (titleEl && DICT[appState.lang][titleKeys[viewId]]) {
    titleEl.textContent = DICT[appState.lang][titleKeys[viewId]];
  }
  toggleDrawer(false);
  if (viewId === "dashboard") renderDashboardPane();
  else if (viewId === "calendar") renderCalendarPane();
  else if (viewId === "tasks") renderTasksPane();
  else if (viewId === "focus") renderFocusPane();
  else if (viewId === "categories") renderCategoriesPane();
  else if (viewId === "profile") renderProfilePane();
  else if (viewId === "admin") loadAdminUsersList();
  lucide.createIcons();
}

function toggleDrawer(open) {
  if (window.innerWidth > 900) open = false;
  const sidebar = document.getElementById("sidebarPanel");
  const backdrop = document.getElementById("mobileDrawerOverlay");
  sidebar?.classList.toggle("mobile-open", Boolean(open));
  backdrop?.classList.toggle("mobile-open", Boolean(open));
}

function closeMobileDrawer() {
  toggleDrawer(false);
}

function toggleSidebarOrDrawer() {
  if (window.innerWidth <= 900) {
    const isOpen = document.getElementById("sidebarPanel").classList.contains("mobile-open");
    toggleDrawer(!isOpen);
  } else {
    document.getElementById("workspaceShell").classList.toggle("sidebar-collapsed");
  }
}

function initMobileSwipeDrawer() {
  let startX = 0;
  let startY = 0;
  let tracking = false;

  document.addEventListener("touchstart", (e) => {
    if (window.innerWidth > 900 || e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    if (!tracking || window.innerWidth > 900 || e.changedTouches.length !== 1) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 55 || Math.abs(dy) > Math.abs(dx) * 0.75) return;

    const isRtl = document.documentElement.dir === "rtl";
    const isOpen = document.getElementById("sidebarPanel").classList.contains("mobile-open");

    if (isRtl) {
      // RTL: sidebar is on the right -> swipe left (dx < -55) from right edge opens; swipe right (dx > 55) closes
      if (!isOpen && dx < -55 && startX > window.innerWidth - 70) {
        toggleDrawer(true);
      } else if (isOpen && dx > 55) {
        toggleDrawer(false);
      }
    } else {
      // LTR: sidebar is on the left -> swipe right (dx > 55) from left edge opens; swipe left (dx < -55) closes
      if (!isOpen && dx > 55 && startX < 70) {
        toggleDrawer(true);
      } else if (isOpen && dx < -55) {
        toggleDrawer(false);
      }
    }
  }, { passive: true });
}

function renderAll() {
  updateSidebarUserDisplay();
  applyUiCustomization();
  populateCategoryDropdowns();
  populateTaskTypeDropdowns();
  renderDashboardPane();
  renderImportantEventsSection();
  renderCalendarPane();
  renderTasksPane();
  renderFocusPane();
  renderCategoriesPane();
  renderProfilePane();
  lucide.createIcons();
}

function updateSidebarUserDisplay() {
  if (!appState.user) return;
  const displayName = appState.workspace.profile?.displayName || appState.user.name;
  appState.user.name = displayName;
  document.getElementById("sidebarUserName").textContent = displayName;
  document.getElementById("sidebarUserPhone").textContent = appState.user.phone || "";
  document.getElementById("avatarInitial").textContent = (displayName || "م").charAt(0).toUpperCase();
}

// ==========================================
// LIVE VISUAL LAYOUT EDITOR (DIRECT ON DASHBOARD)
// ==========================================
let isEditingLayout = false;
let layoutBackupSnapshot = null;

function enterLiveLayoutEdit() {
  isEditingLayout = true;
  layoutBackupSnapshot = JSON.stringify(appState.workspace.profile.uiPrefs);
  switchView("dashboard");
  document.getElementById("view-dashboard").classList.add("dash-edit-mode");
  applyUiCustomization();
  initLiveDragAndDrop();
  lucide.createIcons();
  toast("اسحب الأقسام أو البطاقات أو استخدم الأسهم لإعادة الترتيب");
}

function exitLiveLayoutEdit(save) {
  isEditingLayout = false;
  document.getElementById("view-dashboard").classList.remove("dash-edit-mode");
  if (!save && layoutBackupSnapshot) {
    appState.workspace.profile.uiPrefs = safeJsonParse(layoutBackupSnapshot, appState.workspace.profile.uiPrefs);
    applyUiCustomization();
    toast("تم إلغاء التعديلات");
  } else if (save) {
    logActivity("UI_CUSTOMIZE", "تحديث تخطيط لوحة القيادة");
    syncWorkspace();
    toast("تم حفظ تخطيط الواجهة");
  }
  layoutBackupSnapshot = null;
}

function applyUiCustomization() {
  const prefs = appState.workspace.profile?.uiPrefs || {};
  const stack = document.getElementById("dashboardSectionsStack");
  const order = prefs.sectionOrder || ["greeting", "focus", "kpi", "agenda", "categories"];
  const kpiOrder = prefs.kpiOrder || ["today", "important", "completion", "focusMins"];
  const hiddenSec = prefs.hiddenSections || [];
  const hiddenKpis = prefs.hiddenKpis || [];

  order.forEach(secId => {
    const el = document.getElementById("dashSec-" + secId);
    if (el && stack) {
      stack.appendChild(el);
      const isHidden = hiddenSec.includes(secId);
      el.classList.toggle("is-hidden-in-edit", isHidden);
      el.style.display = (!isEditingLayout && isHidden) ? "none" : "";
      const visBtn = document.getElementById("visBtn-" + secId);
      if (visBtn) visBtn.textContent = isHidden ? "إظهار" : "👁";
    }
  });

  const kpiRow = document.getElementById("kpiRowContainer");
  kpiOrder.forEach(k => {
    const card = document.getElementById("kpiCard-" + k);
    if (card && kpiRow) {
      kpiRow.appendChild(card);
      const isHidden = hiddenKpis.includes(k);
      card.classList.toggle("is-hidden-in-edit", isHidden);
      card.style.display = (!isEditingLayout && isHidden) ? "none" : "";
      const kv = document.getElementById("kpiVis-" + k);
      if (kv) kv.textContent = isHidden ? "إظهار" : "👁";
    }
  });

  const layout = prefs.agendaLayout === "stack" ? "agenda-stack" : "agenda-grid";
  const agBox = document.getElementById("dashboardAgendaContainer");
  const tasksBox = document.getElementById("allTasksContainer");
  if (agBox) agBox.className = layout;
  if (tasksBox) tasksBox.className = layout;

  const icon = document.getElementById("agendaLayoutIcon");
  if (icon) icon.setAttribute("data-lucide", prefs.agendaLayout === "stack" ? "layout-grid" : "list");

  const gridBtn = document.getElementById("setLayoutGridBtn");
  const stackBtn = document.getElementById("setLayoutStackBtn");
  if (gridBtn && stackBtn) {
    gridBtn.className = prefs.agendaLayout !== "stack" ? "btn btn-primary" : "btn btn-secondary";
    stackBtn.className = prefs.agendaLayout === "stack" ? "btn btn-primary" : "btn btn-secondary";
  }
}

function toggleAgendaLayout() {
  if (window.matchMedia("(max-width: 768px)").matches) return;
  const prefs = appState.workspace.profile.uiPrefs;
  prefs.agendaLayout = prefs.agendaLayout === "stack" ? "grid" : "stack";
  applyUiCustomization();
  if (!isEditingLayout) syncWorkspace();
}

function setUiLayout(mode) {
  if (window.matchMedia("(max-width: 768px)").matches) return;
  appState.workspace.profile.uiPrefs.agendaLayout = mode;
  applyUiCustomization();
  syncWorkspace();
}

function toggleSectionVisibility(secId) {
  const hidden = appState.workspace.profile.uiPrefs.hiddenSections;
  const idx = hidden.indexOf(secId);
  if (idx > -1) hidden.splice(idx, 1);
  else hidden.push(secId);
  applyUiCustomization();
  if (!isEditingLayout) syncWorkspace();
}

function moveSection(secId, delta) {
  const order = appState.workspace.profile.uiPrefs.sectionOrder;
  const idx = order.indexOf(secId);
  const target = idx + delta;
  if (idx === -1 || target < 0 || target >= order.length) return;
  [order[idx], order[target]] = [order[target], order[idx]];
  applyUiCustomization();
  if (!isEditingLayout) syncWorkspace();
}

function moveKpi(kpiId, delta) {
  const order = appState.workspace.profile.uiPrefs.kpiOrder;
  const idx = order.indexOf(kpiId);
  const target = idx + delta;
  if (idx === -1 || target < 0 || target >= order.length) return;
  [order[idx], order[target]] = [order[target], order[idx]];
  applyUiCustomization();
  if (!isEditingLayout) syncWorkspace();
}

function toggleKpiVisibility(kpiId) {
  const hidden = appState.workspace.profile.uiPrefs.hiddenKpis;
  const idx = hidden.indexOf(kpiId);
  if (idx > -1) hidden.splice(idx, 1);
  else hidden.push(kpiId);
  applyUiCustomization();
  if (!isEditingLayout) syncWorkspace();
}

function resetUiCustomization() {
  appState.workspace.profile.uiPrefs = {
    agendaLayout: "grid",
    sectionOrder: ["greeting", "focus", "kpi", "agenda", "categories"],
    kpiOrder: ["today", "important", "completion", "focusMins"],
    hiddenSections: [],
    hiddenKpis: []
  };
  applyUiCustomization();
  if (!isEditingLayout) syncWorkspace();
  toast(appState.lang === "ar" ? "تمت استعادة الترتيب الافتراضي" : "Default layout restored");
}

function initLiveDragAndDrop() {
  let draggedSec = null;
  let draggedKpi = null;

  document.querySelectorAll("#dashboardSectionsStack .dash-section-block").forEach(el => {
    el.ondragstart = (e) => {
      if (!isEditingLayout) return;
      if (e.target.closest(".stat-card")) return;
      draggedSec = el.getAttribute("data-sec");
      e.dataTransfer.effectAllowed = "move";
    };
    el.ondragover = (e) => {
      if (!isEditingLayout || !draggedSec) return;
      e.preventDefault();
    };
    el.ondrop = (e) => {
      if (!isEditingLayout || !draggedSec) return;
      e.preventDefault();
      const targetSec = el.getAttribute("data-sec");
      if (!targetSec || targetSec === draggedSec) return;
      const order = appState.workspace.profile.uiPrefs.sectionOrder;
      const fromIdx = order.indexOf(draggedSec);
      const toIdx = order.indexOf(targetSec);
      if (fromIdx > -1 && toIdx > -1) {
        order.splice(fromIdx, 1);
        order.splice(toIdx, 0, draggedSec);
        applyUiCustomization();
      }
      draggedSec = null;
    };
  });

  document.querySelectorAll("#kpiRowContainer .stat-card").forEach(card => {
    card.ondragstart = (e) => {
      if (!isEditingLayout) return;
      e.stopPropagation();
      draggedKpi = card.getAttribute("data-kpi");
      e.dataTransfer.effectAllowed = "move";
    };
    card.ondragover = (e) => {
      if (!isEditingLayout || !draggedKpi) return;
      e.preventDefault();
    };
    card.ondrop = (e) => {
      if (!isEditingLayout || !draggedKpi) return;
      e.preventDefault();
      e.stopPropagation();
      const targetKpi = card.getAttribute("data-kpi");
      if (!targetKpi || targetKpi === draggedKpi) return;
      const order = appState.workspace.profile.uiPrefs.kpiOrder;
      const fromIdx = order.indexOf(draggedKpi);
      const toIdx = order.indexOf(targetKpi);
      if (fromIdx > -1 && toIdx > -1) {
        order.splice(fromIdx, 1);
        order.splice(toIdx, 0, draggedKpi);
        applyUiCustomization();
      }
      draggedKpi = null;
    };
  });
}

// ==========================================
// DASHBOARD & AGENDA CARDS (SQUARE GRID)
// ==========================================
function findCategory(id) {
  return appState.workspace.categories.find(c => c.id === id) || {
    nameAr: "عام", nameEn: "General", color: "#64748B"
  };
}

function getAllTaskTypes() {
  const custom = (appState.workspace.profile?.customTypes || []).map(ct => ({
    id: "custom_" + ct,
    ar: ct,
    en: ct,
    isCustom: true
  }));
  return [...BUILTIN_TASK_TYPES, ...custom];
}

function getTaskTypeLabel(t) {
  if (t.typeLabel) return t.typeLabel;
  const found = getAllTaskTypes().find(x => x.id === t.type);
  if (found) return appState.lang === "ar" ? found.ar : found.en;
  return t.type || (appState.lang === "ar" ? "عام" : "General");
}

function populateTaskTypeDropdowns() {
  const allTypes = getAllTaskTypes();
  const mSel = document.getElementById("mTypeSelect");
  if (mSel) {
    const prev = mSel.value;
    mSel.innerHTML = allTypes.map(tp =>
      `<option value="${escapeHtml(tp.id)}">${escapeHtml(appState.lang === "ar" ? tp.ar : tp.en)}</option>`
    ).join("") + `<option value="other">${appState.lang === "ar" ? "أخرى — كتابة نوع مخصص..." : "Other — Custom type..."}</option>`;
    if (prev && [...mSel.options].some(o => o.value === prev)) mSel.value = prev;
  }

  const fSel = document.getElementById("filterTypeSelect");
  if (fSel) {
    const prevF = fSel.value || "all";
    const allLabel = appState.lang === "ar" ? "كل الأنواع" : "All Types";
    const allOpt = `<option value="all">${allLabel}</option>`;
    fSel.innerHTML = allOpt + allTypes.map(tp =>
      `<option value="${escapeHtml(tp.id)}">${escapeHtml(appState.lang === "ar" ? tp.ar : tp.en)}</option>`
    ).join("");
    fSel.value = [...fSel.options].some(o => o.value === prevF) ? prevF : "all";
    fSel.setAttribute("aria-label", allLabel);
  }
}

function setAgendaFilter(f) {
  appState.agendaFilter = f;
  ["All", "Today", "Tomorrow", "Week"].forEach(name => {
    const btn = document.getElementById("btnAg" + name);
    if (btn) btn.className = f === name.toLowerCase() ? "btn btn-secondary" : "btn btn-ghost";
  });
  renderDashboardPane();
  lucide.createIcons();
}

function getTaskDeadlineTimestamp(task) {
  const rawDeadline = typeof task.deadline === "string" ? task.deadline.trim() : "";
  if (rawDeadline) {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDeadline);
    if (dateOnly) {
      return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 23, 59, 59).getTime();
    }
    const parsedDeadline = Date.parse(rawDeadline);
    if (Number.isFinite(parsedDeadline)) return parsedDeadline;
  }
  const dateTime = /^(\d{4})-(\d{2})-(\d{2})$/.exec(task.date || "");
  const time = /^(\d{2}):(\d{2})$/.exec(task.time || "");
  if (!dateTime || !time) return null;
  const timestamp = new Date(
    Number(dateTime[1]),
    Number(dateTime[2]) - 1,
    Number(dateTime[3]),
    Number(time[1]),
    Number(time[2])
  ).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function isTaskOverdue(task, now = Date.now()) {
  if (task.completed || task.skipped || task.status === "skipped") return false;
  const deadline = getTaskDeadlineTimestamp(task);
  return deadline !== null && deadline < now;
}

function isTaskArchived(task, now = Date.now()) {
  if (task.skipped || task.status === "skipped") return true;
  if (!task.completed) return false;
  const completedAt = Date.parse(task.completedAt || "");
  const completedForDay = Number.isFinite(completedAt) && now - completedAt >= 24 * 60 * 60 * 1000;
  const deadline = getTaskDeadlineTimestamp(task);
  return completedForDay || (deadline !== null && deadline < now);
}

function getUpcomingTasks() {
  const now = Date.now();
  return appState.workspace.tasks.filter(task => !isTaskArchived(task, now));
}

function getTasksPaneItems() {
  const now = Date.now();
  const isDoneView = appState.tasksPaneView === "done";
  const q = (document.getElementById("searchTaskInput")?.value || "").trim().toLowerCase();
  const cat = document.getElementById("filterCatSelect")?.value || "all";
  const typ = document.getElementById("filterTypeSelect")?.value || "all";
  return appState.workspace.tasks
    .filter(task => {
      if (isTaskArchived(task, now) !== isDoneView) return false;
      const matchText = (task.title || "").toLowerCase().includes(q) || (task.notes || "").toLowerCase().includes(q);
      const matchCat = cat === "all" || task.categoryId === cat;
      const matchType = typ === "all" || task.type === typ || ("custom_" + (task.typeLabel || "")) === typ;
      return matchText && matchCat && matchType;
    })
    .sort((a, b) => ((a.date || "") + (a.time || "")).localeCompare((b.date || "") + (b.time || "")));
}

function renderTaskCollectionInPlace(container, tasks, emptyText) {
  if (!container) return;
  let changed = false;
  const existingRows = new Map();
  container.querySelectorAll("[data-task-id]").forEach(row => existingRows.set(row.dataset.taskId, row));
  const desiredIds = new Set(tasks.map(task => String(task.id)));

  existingRows.forEach((row, id) => {
    if (!desiredIds.has(id)) {
      row.remove();
      changed = true;
    }
  });

  if (!tasks.length) {
    const existingEmpty = container.querySelector("[data-task-empty]");
    if (!existingEmpty || existingEmpty.dataset.emptyLang !== appState.lang) {
      container.innerHTML = `<div data-task-empty data-empty-lang="${appState.lang}" style="grid-column:1/-1; text-align:center; padding:2rem; color:var(--text-muted);">${escapeHtml(emptyText)}</div>`;
      changed = true;
    }
    if (changed) lucide.createIcons();
    return;
  }

  const empty = container.querySelector("[data-task-empty]");
  if (empty) {
    empty.remove();
    changed = true;
  }

  tasks.forEach((task, index) => {
    const id = String(task.id);
    let row = existingRows.get(id);
    if (row && row.dataset.taskSnapshot !== taskCardFingerprint(task)) {
      row.insertAdjacentHTML("afterend", buildAgendaCardHTML(task, index));
      row.remove();
      row = [...container.querySelectorAll("[data-task-id]")].find(candidate => candidate.dataset.taskId === id);
      changed = true;
    } else if (!row) {
      const html = buildAgendaCardHTML(task, index);
      const anchor = container.children[index] || null;
      if (anchor) anchor.insertAdjacentHTML("beforebegin", html);
      else container.insertAdjacentHTML("beforeend", html);
      row = [...container.querySelectorAll("[data-task-id]")].find(candidate => candidate.dataset.taskId === id);
      changed = true;
    }
    const currentAtIndex = container.children[index];
    if (row && currentAtIndex !== row) {
      container.insertBefore(row, currentAtIndex || null);
      changed = true;
    }
  });
  if (changed) lucide.createIcons();
}

function renderDashboardCategoryBars() {
  const barsEl = document.getElementById("dashCategoryBars");
  if (!barsEl) return;
  const tasks = appState.workspace.tasks;
  const counts = appState.workspace.categories.map(category => ({
    id: category.id,
    count: tasks.filter(task => task.categoryId === category.id).length
  }));
  const fingerprint = snapshotFingerprint({ categories: appState.workspace.categories, counts, lang: appState.lang });
  if (barsEl.dataset.snapshot === fingerprint) return;
  barsEl.dataset.snapshot = fingerprint;
  barsEl.innerHTML = appState.workspace.categories.map(category => {
    const count = counts.find(item => item.id === category.id)?.count || 0;
    const percent = tasks.length ? Math.round((count / tasks.length) * 100) : 0;
    const title = appState.lang === "ar" ? category.nameAr : category.nameEn;
    return `
      <div>
        <div style="display:flex;justify-content:space-between;font-size:0.83rem;font-weight:600;margin-bottom:4px;">
          <span>${escapeHtml(title)}</span>
          <span class="mono">${count} (${percent}%)</span>
        </div>
        <div style="height:7px;background:var(--bg-subtle);border-radius:99px;overflow:hidden;">
          <div style="width:${percent}%;height:100%;background:${safeHexColor(category.color)};border-radius:99px;transition:width 0.6s var(--spring-ease);"></div>
        </div>
      </div>
    `;
  }).join("");
}

function taskCardFingerprint(task) {
  return snapshotFingerprint({
    task,
    category: findCategory(task.categoryId),
    lang: appState.lang,
    overdue: isTaskOverdue(task),
    archived: isTaskArchived(task)
  });
}

function refreshTaskCollections() {
  renderDashboardStats();
  const tdy = todayISO();
  const tmr = tomorrowISO();
  const weekEndDate = new Date();
  weekEndDate.setDate(weekEndDate.getDate() + 7);
  const weekEnd = toLocalISO(weekEndDate);
  let agendaTasks = getUpcomingTasks().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (appState.agendaFilter === "today") agendaTasks = agendaTasks.filter(task => task.date === tdy);
  if (appState.agendaFilter === "tomorrow") agendaTasks = agendaTasks.filter(task => task.date === tmr);
  if (appState.agendaFilter === "week") agendaTasks = agendaTasks.filter(task => task.date >= tdy && task.date <= weekEnd);
  renderTaskCollectionInPlace(
    document.getElementById("dashboardAgendaContainer"),
    agendaTasks,
    appState.lang === "ar" ? "لا توجد مواعيد في هذا النطاق — اضغط «إضافة موعد» للبدء" : "No scheduled items here"
  );
  renderTaskCollectionInPlace(
    document.getElementById("allTasksContainer"),
    getTasksPaneItems(),
    appState.lang === "ar" ? "لا توجد عناصر مطابقة" : "No matching items"
  );
  renderDashboardCategoryBars();
  updateTasksPaneTabs();
}

function setTasksPaneView(view) {
  appState.tasksPaneView = view === "done" ? "done" : "active";
  renderTasksPane();
}

function updateTasksPaneTabs() {
  const active = appState.tasksPaneView !== "done";
  const activeButton = document.getElementById("tasksActiveTab");
  const doneButton = document.getElementById("tasksDoneTab");
  if (activeButton) {
    activeButton.className = active ? "btn btn-primary" : "btn btn-secondary";
    activeButton.setAttribute("aria-selected", String(active));
  }
  if (doneButton) {
    doneButton.className = active ? "btn btn-secondary" : "btn btn-primary";
    doneButton.setAttribute("aria-selected", String(!active));
  }
}

function renderDashboardPane() {
  const tdy = todayISO();
  const tmr = tomorrowISO();
  const wkEndObj = new Date();
  wkEndObj.setDate(wkEndObj.getDate() + 7);
  const wkEnd = toLocalISO(wkEndObj);

  renderDashboardStats();

  let list = getUpcomingTasks().filter(t => !t.isImportant);
  list.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (appState.agendaFilter === "today") list = list.filter(t => t.date === tdy);
  if (appState.agendaFilter === "tomorrow") list = list.filter(t => t.date === tmr);
  if (appState.agendaFilter === "week") list = list.filter(t => t.date >= tdy && t.date <= wkEnd);

  const container = document.getElementById("dashboardAgendaContainer");
  renderTaskCollectionInPlace(
    container,
    list,
    appState.lang === "ar" ? "لا توجد مواعيد في هذا النطاق — اضغط «إضافة موعد» للبدء" : "No scheduled items here"
  );
  renderDashboardCategoryBars();
}

function renderDashboardStats() {
  const allTasks = appState.workspace.tasks;
  const tasks = allTasks.filter(task => !task.skipped && task.status !== "skipped" && !isTaskArchived(task));
  const tdy = todayISO();
  const tmr = tomorrowISO();
  const todayList = tasks.filter(t => t.date === tdy);
  const todayDone = todayList.filter(t => t.completed).length;
  const tmrList = tasks.filter(t => t.date === tmr);
  const impList = tasks.filter(t => (t.priority === "urgent" || t.type === "quiz" || t.type === "exam") && !t.completed);
  const doneCount = allTasks.filter(t => t.completed || t.skipped || t.status === "skipped").length;
  const totalFocus = appState.workspace.focusLogs.reduce((s, x) => s + (x.minutes || 0), 0);

  const greetTitle = document.getElementById("dashGreetingTitle");
  const greetGoal = document.getElementById("dashGreetingGoal");
  const progTxt = document.getElementById("dashTodayProgressText");
  const progBar = document.getElementById("dashTodayProgressBar");
  if (greetTitle && appState.user) {
    const hr = new Date().getHours();
    const hello = appState.lang === "ar"
      ? (hr < 12 ? "صباح الخير" : hr < 18 ? "مساء الخير" : "مساء النور")
      : (hr < 12 ? "Good Morning" : hr < 18 ? "Good Afternoon" : "Good Evening");
    greetTitle.textContent = appState.lang === "ar"
      ? `${hello}، ${appState.user.name}`
      : `${hello}, ${appState.user.name}`;
  }
  if (greetGoal) {
    const goal = appState.workspace.profile?.goal;
    greetGoal.textContent = goal || (appState.lang === "ar" ? "نظّم يومك وابدأ بمهامك الأهم" : "Organize your day and focus on what matters");
  }
  if (progTxt && progBar) {
    const tPct = todayList.length ? Math.round((todayDone / todayList.length) * 100) : 0;
    progTxt.textContent = `${todayDone} / ${todayList.length}`;
    progBar.style.width = tPct + "%";
  }

  document.getElementById("kpiTodayCount").textContent = todayList.length;
  document.getElementById("kpiTomorrowHint").textContent =
    appState.lang === "ar" ? `غداً: ${tmrList.length} مواعيد` : `Tomorrow: ${tmrList.length} items`;
  document.getElementById("kpiQuizCount").textContent = impList.length;

  const pct = allTasks.length ? Math.round((doneCount / allTasks.length) * 100) : 0;
  document.getElementById("kpiDonePercent").textContent = pct + "%";
  document.getElementById("kpiDoneRatio").textContent =
    appState.lang === "ar" ? `${doneCount} من ${allTasks.length} مكتمل` : `${doneCount} of ${allTasks.length} done`;
  document.getElementById("kpiFocusMins").textContent = formatFocusMinutes(totalFocus);

  document.getElementById("navTodayBadge").textContent = todayList.length;
  document.getElementById("navPendingBadge").textContent =
    appState.workspace.tasks.filter(t => !t.completed && !t.skipped && t.status !== "skipped").length;

}

function buildAgendaCardHTML(t, idx = 0) {
  const cat = findCategory(t.categoryId);
  const catLabel = appState.lang === "ar" ? cat.nameAr : cat.nameEn;
  const cardColor = t.color || cat.color;
  const tdy = todayISO();
  const tmr = tomorrowISO();
  const isArchived = isTaskArchived(t);

  let dateDisplay = t.date;
  if (t.date === tdy) dateDisplay = (appState.lang === "ar" ? "اليوم • " : "Today • ") + t.date;
  else if (t.date === tmr) dateDisplay = (appState.lang === "ar" ? "غداً • " : "Tomorrow • ") + t.date;

  const isOverdue = isTaskOverdue(t);
  const prioMap = {
    urgent: { label: appState.lang === "ar" ? "عاجل" : "Urgent", bg: "var(--danger-soft)", col: "var(--danger)" },
    high: { label: appState.lang === "ar" ? "مرتفعة" : "High", bg: "var(--warning-soft)", col: "var(--warning)" }
  };
  const prioBadge = prioMap[t.priority];

  const typeLabel = getTaskTypeLabel(t);
  const delay = Math.min(idx * 0.04, 0.3);

  return `
    <div class="agenda-card cascade-item ${t.isImportant ? "is-important-agenda" : ""} ${t.completed ? "task-completed is-done" : ""} ${t.skipped || t.status === "skipped" ? "is-done task-skipped" : ""} ${isArchived ? "is-archived" : ""}" id="task_row_${escapeHtml(t.id)}" data-task-row="${escapeHtml(t.id)}" data-task-id="${escapeHtml(t.id)}" data-task-snapshot="${escapeHtml(taskCardFingerprint(t))}" style="border-top-color:${safeHexColor(cardColor)}; border-inline-start-color:${safeHexColor(cardColor)}; animation-delay:${delay}s;">
      <div style="display:flex; gap:10px; align-items:flex-start; flex:1; min-width:0;">
        <button type="button" class="check-circle ${t.completed ? "checked" : ""}" data-action="toggle-task" data-id="${escapeHtml(t.id)}" aria-label="${appState.lang === "ar" ? "إتمام" : "Complete"}" aria-pressed="${t.completed}">
          ${t.completed ? '<i data-lucide="check" style="width:14px;height:14px;"></i>' : ""}
        </button>
        <div style="min-width:0; flex:1;">
          <div class="agenda-name" style="font-weight:700; font-size:0.95rem; word-break:break-word;">${t.isImportant ? '<span class="important-badge-pulse" style="margin-inline-end:6px;">⭐ موعد مهم</span>' : ''}${escapeHtml(t.title)}</div>
          ${t.notes ? `<div style="font-size:0.8rem; color:var(--text-secondary); margin-top:4px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${escapeHtml(t.notes)}</div>` : ""}
        </div>
      </div>

      <div>
        <div class="agenda-tags" style="margin-bottom:0.65rem;">
          <span class="chip" style="background:${safeHexColor(cardColor)}22;color:${safeHexColor(cardColor)};">${escapeHtml(catLabel)}</span>
          <span class="chip" style="background:var(--bg-subtle);">${escapeHtml(typeLabel)}</span>
          ${prioBadge ? `<span class="chip" style="background:${prioBadge.bg};color:${prioBadge.col};">${prioBadge.label}</span>` : ""}
          ${isOverdue ? `<span class="chip task-overdue-warning" data-task-overdue>${appState.lang === "ar" ? "تنبيه: انتهى الموعد النهائي" : "Warning: Deadline passed"}</span>` : ""}
          <span class="mono" style="display:inline-flex;align-items:center;gap:4px;">
            <i data-lucide="calendar" style="width:12px;height:12px;"></i> ${escapeHtml(dateDisplay)}
          </span>
          <span class="mono" style="display:inline-flex;align-items:center;gap:4px;">
            <i data-lucide="${t.alertEnabled === false ? "bell-off" : "bell"}" style="width:12px;height:12px;color:${t.alertEnabled === false ? "var(--text-muted)" : "var(--warning)"};"></i> ${escapeHtml(format12Hour(t.time, appState.lang))}
          </span>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:4px; border-top:1px solid var(--border-subtle); padding-top:0.5rem;">
          ${isOverdue ? `<button type="button" class="btn btn-ghost task-skip-button" style="padding:5px 8px; min-height:34px;" data-action="skip-task" data-id="${escapeHtml(t.id)}">${appState.lang === "ar" ? "تخطي المهمة" : "Skip task"}</button>` : ""}
          <button type="button" class="btn btn-ghost" style="padding:5px 8px; min-height:34px;" data-action="focus-task" data-id="${escapeHtml(t.id)}" title="بدء التركيز" aria-label="بدء التركيز">
            <i data-lucide="play" style="width:15px;height:15px;color:var(--success);"></i>
          </button>
          <button type="button" class="btn btn-ghost" style="padding:5px 8px; min-height:34px;" data-action="edit-task" data-id="${escapeHtml(t.id)}" title="تعديل" aria-label="تعديل">
            <i data-lucide="edit-3" style="width:15px;height:15px;"></i>
          </button>
          <button type="button" class="btn btn-ghost" style="padding:5px 8px; min-height:34px;" data-action="remove-task" data-id="${escapeHtml(t.id)}" title="حذف">
            <i data-lucide="trash-2" style="width:15px;height:15px;color:var(--danger);"></i>
          </button>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// CALENDAR & TASKS PANE
// ==========================================
function stepCalendarMonth(delta) {
  appState.calMonth += delta;
  if (appState.calMonth > 11) { appState.calMonth = 0; appState.calYear++; }
  if (appState.calMonth < 0) { appState.calMonth = 11; appState.calYear--; }
  renderCalendarPane();
  lucide.createIcons();
}

function jumpCalendarToday() {
  const now = new Date();
  appState.calYear = now.getFullYear();
  appState.calMonth = now.getMonth();
  renderCalendarPane();
  lucide.createIcons();
}

function renderCalendarPane() {
  const mAr = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const mEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const dAr = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  const dEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  document.getElementById("calMonthHeading").textContent =
    `${appState.lang === "ar" ? mAr[appState.calMonth] : mEn[appState.calMonth]} ${appState.calYear}`;

  const headHtml = (appState.lang === "ar" ? dAr : dEn).map(d => `<div class="cal-head-cell">${d}</div>`).join("");
  const firstDay = new Date(appState.calYear, appState.calMonth, 1).getDay();
  const totalDays = new Date(appState.calYear, appState.calMonth + 1, 0).getDate();
  const tdy = todayISO();

  let cellsHtml = "";
  for (let i = 0; i < firstDay; i++) cellsHtml += `<div class="cal-day-box muted"></div>`;

  for (let d = 1; d <= totalDays; d++) {
    const mm = String(appState.calMonth + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    const iso = `${appState.calYear}-${mm}-${dd}`;
    const events = appState.workspace.tasks.filter(t => t.date === iso);

    const pills = events.map(ev => {
      const cat = findCategory(ev.categoryId);
      const col = ev.color || cat.color;
      return `<div class="cal-pill" style="background:${safeHexColor(col)};" title="${escapeHtml(ev.time)} ${escapeHtml(ev.title)}">${escapeHtml(ev.time)} ${escapeHtml(ev.title)}</div>`;
    }).join("");

    cellsHtml += `
      <div class="cal-day-box ${iso === tdy ? "is-today" : ""}" data-action="open-calendar-day" data-date="${iso}" role="button" tabindex="0" aria-label="${appState.lang === "ar" ? "إضافة موعد بتاريخ" : "Add event on"} ${iso}">
        <div class="cal-num mono">${d}</div>
        ${pills}
      </div>
    `;
  }

  document.getElementById("calendarMatrix").innerHTML = headHtml + cellsHtml;
}

function renderTasksPane() {
  renderTaskCollectionInPlace(
    document.getElementById("allTasksContainer"),
    getTasksPaneItems(),
    appState.lang === "ar" ? "لا توجد عناصر مطابقة" : "No matching items"
  );
  updateTasksPaneTabs();
}

// ==========================================
// ADD / EDIT EVENT MODAL (2-CHOICE + SMART AI)
// ==========================================
function renderColorSwatches() {
  const taskRow = document.getElementById("taskColorSwatches");
  if (taskRow) {
    const selected = document.getElementById("mTaskColorInput")?.value || "";
    const isCustomTask = selected && !SWATCH_COLORS.some(c => c.toLowerCase() === selected.toLowerCase());
    taskRow.innerHTML = `
      <button type="button" class="quick-pill ${!selected ? "active" : ""}" data-action="select-task-color" data-color="">لون التصنيف</button>
    ` + SWATCH_COLORS.map(c => `
      <button type="button" class="color-swatch ${selected.toLowerCase() === c.toLowerCase() ? "active" : ""}" style="background:${c};" data-action="select-task-color" data-color="${escapeHtml(c)}" aria-label="اختيار اللون ${escapeHtml(c)}"></button>
    `).join("") + `
      <label class="color-swatch ${isCustomTask ? "active" : ""}" title="اختر لوناً مخصصاً" style="background:${isCustomTask ? selected : "var(--bg-subtle)"}; border:2px dashed ${isCustomTask ? "var(--text-primary)" : "var(--border-strong)"}; color:${isCustomTask ? "#fff" : "var(--text-primary)"}; display:grid; place-items:center; overflow:hidden; position:relative; font-weight:800; font-size:0.95rem;">
        <span style="pointer-events:none; line-height:1;">${isCustomTask ? "✓" : "+"}</span>
        <input type="color" value="${selected || "#4F46E5"}" data-color-picker="task" aria-label="اختر لون المهمة" style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;" />
      </label>
    `;
  }

  const catRow = document.getElementById("catSwatchRow");
  if (catRow) {
    const cVal = document.getElementById("catColorField")?.value || "#4F46E5";
    const isCustomCat = !SWATCH_COLORS.some(c => c.toLowerCase() === cVal.toLowerCase());
    catRow.innerHTML = SWATCH_COLORS.map(c => `
      <button type="button" class="color-swatch ${cVal.toLowerCase() === c.toLowerCase() ? "active" : ""}" style="background:${c};" data-action="select-category-color" data-color="${escapeHtml(c)}" aria-label="اختيار اللون ${escapeHtml(c)}"></button>
    `).join("") + `
      <label class="color-swatch ${isCustomCat ? "active" : ""}" title="اختر لوناً مخصصاً" style="background:${isCustomCat ? cVal : "var(--bg-subtle)"}; border:2px dashed ${isCustomCat ? "var(--text-primary)" : "var(--border-strong)"}; color:${isCustomCat ? "#fff" : "var(--text-primary)"}; display:grid; place-items:center; overflow:hidden; position:relative; font-weight:800; font-size:0.95rem;">
        <span style="pointer-events:none; line-height:1;">${isCustomCat ? "✓" : "+"}</span>
        <input type="color" value="${cVal}" data-color-picker="category" aria-label="اختر لون التصنيف" style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;" />
      </label>
    `;
  }
}

function selectCategoryColor(hex) {
  document.getElementById("catColorField").value = hex;
  renderColorSwatches();
}

function selectTaskColor(hex) {
  document.getElementById("mTaskColorInput").value = hex;
  renderColorSwatches();
}

function showModalChooser() {
  document.getElementById("modalModeChooser").style.display = "block";
  document.getElementById("modalManualPane").style.display = "none";
  document.getElementById("modalAiPane").style.display = "none";
  lucide.createIcons();
}

function enterModalMode(mode) {
  document.getElementById("modalModeChooser").style.display = "none";
  const isManualLike = mode === "manual" || mode === "important";
  document.getElementById("modalManualPane").style.display = isManualLike ? "block" : "none";
  document.getElementById("modalAiPane").style.display = mode === "ai" ? "block" : "none";
  const impCheck = document.getElementById("mIsImportantCheck");
  if (mode === "important") {
    if (impCheck) impCheck.checked = true;
    const prio = document.getElementById("mPrioritySelect");
    if (prio) prio.value = "urgent";
    document.getElementById("taskModalHeading").textContent = "إضافة موعد مهم (عداد تنازلي)";
  } else if (mode === "manual") {
    document.getElementById("taskModalHeading").textContent = "إضافة موعد / مهمة";
  }
  if (mode === "ai") refreshAiPromptTemplate();
  lucide.createIcons();
}

function openImportantEventModal() {
  openTaskModal(null);
  enterModalMode("important");
}

function onTaskTypeChange() {
  const val = document.getElementById("mTypeSelect").value;
  document.getElementById("customTypeBox").style.display = val === "other" ? "block" : "none";
}

function setModalQuickDate(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  document.getElementById("mDateInput").value = toLocalISO(d);
}

function setModalQuickTime(hhmm) {
  document.getElementById("mTimeInput").value = hhmm;
  updateFriendlyTimeBadge();
}

function updateFriendlyTimeBadge() {
  const val = document.getElementById("mTimeInput").value;
  const badge = document.getElementById("mTimeFriendlyBadge");
  if (badge) badge.textContent = format12Hour(val, appState.lang);
}

function openTaskModal(id = null) {
  populateCategoryDropdowns();
  populateTaskTypeDropdowns();
  document.getElementById("editTaskIdField").value = id || "";
  document.getElementById("customTypeBox").style.display = "none";
  document.getElementById("mCustomTypeInput").value = "";
  document.getElementById("smartAiPreviewWrap").style.display = "none";

  if (id) {
    const t = appState.workspace.tasks.find(x => x.id === id);
    if (!t) return;
    document.getElementById("modalBackToChoiceWrap").style.display = "none";
    document.getElementById("taskModalHeading").textContent = "تعديل الموعد";
    enterModalMode("manual");

    document.getElementById("mTitleInput").value = t.title;
    document.getElementById("mCatSelect").value = t.categoryId;
    const mType = document.getElementById("mTypeSelect");
    if ([...mType.options].some(o => o.value === t.type)) {
      mType.value = t.type;
    } else if (t.typeLabel) {
      mType.value = "other";
      document.getElementById("customTypeBox").style.display = "block";
      document.getElementById("mCustomTypeInput").value = t.typeLabel;
    }
    document.getElementById("mDateInput").value = t.date;
    document.getElementById("mTimeInput").value = t.time;
    document.getElementById("mDurationInput").value = t.duration || 60;
    document.getElementById("mPrioritySelect").value = t.priority || "high";
    document.getElementById("mAlertEnabledCheck").checked = t.alertEnabled !== false;
    document.getElementById("mReminderOffsetSelect").value = String(t.reminderOffset || 0);
    document.getElementById("mTaskColorInput").value = t.color || "";
    document.getElementById("mNotesInput").value = t.notes || "";
    const impCheck = document.getElementById("mIsImportantCheck");
    if (impCheck) impCheck.checked = Boolean(t.isImportant);
    const delBtn = document.getElementById("mDeleteTaskBtn");
    if (delBtn) delBtn.style.display = "inline-flex";
  } else {
    document.getElementById("modalBackToChoiceWrap").style.display = "block";
    document.getElementById("taskModalHeading").textContent = "إضافة موعد / مهمة";
    document.getElementById("mTitleInput").value = "";
    document.getElementById("mDateInput").value = todayISO();
    document.getElementById("mTimeInput").value = "10:30";
    document.getElementById("mDurationInput").value = 60;
    document.getElementById("mPrioritySelect").value = "high";
    document.getElementById("mAlertEnabledCheck").checked = true;
    document.getElementById("mReminderOffsetSelect").value = "0";
    document.getElementById("mTaskColorInput").value = "";
    document.getElementById("mNotesInput").value = "";
    const impCheck = document.getElementById("mIsImportantCheck");
    if (impCheck) impCheck.checked = false;
    const delBtn = document.getElementById("mDeleteTaskBtn");
    if (delBtn) delBtn.style.display = "none";
    showModalChooser();
  }

  updateFriendlyTimeBadge();
  renderColorSwatches();
  document.getElementById("taskModal").classList.add("open");
}

function openTaskModalOnDate(iso) {
  openTaskModal(null);
  enterModalMode("manual");
  document.getElementById("mDateInput").value = iso;
}

function closeTaskModal() {
  document.getElementById("taskModal").classList.remove("open");
}

function deleteTaskFromModal() {
  const id = document.getElementById("editTaskIdField")?.value;
  if (!id) return;
  closeTaskModal();
  removeTask(id);
}

function handleSaveTask(e) {
  e.preventDefault();
  const id = document.getElementById("editTaskIdField").value;
  let typeVal = document.getElementById("mTypeSelect").value;
  let typeLabel = "";

  if (typeVal === "other") {
    const customText = document.getElementById("mCustomTypeInput").value.trim();
    if (!customText) {
      toast("يرجى كتابة اسم النوع المخصص", "warning");
      return;
    }
    typeLabel = customText;
    typeVal = "custom_" + customText;
    if (document.getElementById("mSaveCustomTypeCheck").checked) {
      if (!appState.workspace.profile.customTypes.includes(customText)) {
        appState.workspace.profile.customTypes.push(customText);
      }
    }
  }

  const obj = {
    id: id || "t_" + Date.now(),
    title: document.getElementById("mTitleInput").value.trim(),
    categoryId: document.getElementById("mCatSelect").value,
    type: typeVal,
    typeLabel: typeLabel || undefined,
    date: document.getElementById("mDateInput").value,
    time: document.getElementById("mTimeInput").value,
    duration: Number(document.getElementById("mDurationInput").value) || 45,
    priority: document.getElementById("mPrioritySelect").value,
    color: document.getElementById("mTaskColorInput").value || "",
    alertEnabled: document.getElementById("mAlertEnabledCheck").checked,
    reminderOffset: Number(document.getElementById("mReminderOffsetSelect").value) || 0,
    isImportant: Boolean(document.getElementById("mIsImportantCheck")?.checked),
    notes: document.getElementById("mNotesInput").value.trim(),
    completed: false,
    status: "todo",
    completedAt: null,
    updatedAt: new Date().toISOString()
  };

  if (id) {
    const idx = appState.workspace.tasks.findIndex(x => x.id === id);
    if (idx > -1) {
      const previousTask = appState.workspace.tasks[idx];
      obj.completed = previousTask.completed;
      obj.skipped = Boolean(previousTask.skipped || previousTask.status === "skipped");
      obj.status = previousTask.status || (obj.completed ? "done" : "todo");
      obj.completedAt = previousTask.completedAt || null;
      if (previousTask.deadline) obj.deadline = previousTask.deadline;
      appState.workspace.tasks[idx] = obj;
    }
    logActivity("TASK_EDIT", `تعديل موعد: ${obj.title}`);
  } else {
    appState.workspace.tasks.push(obj);
    logActivity("TASK_ADD", `إضافة موعد: ${obj.title}`);
  }

  closeTaskModal();
  saveWorkspaceToCache(appState.user.userId, appState.workspace);
  safeStorageSet("miqat_cloud_pending_" + appState.user.userId, "1");
  refreshTaskViews();
  pushCloudNow();
  toast(appState.lang === "ar" ? "تم حفظ الموعد بنجاح" : "Event saved");
}

function toggleTaskDone(event, id) {
  const t = appState.workspace.tasks.find(x => x.id === id);
  if (!t) return;
  const becomingDone = !t.completed;
  const updatedAt = new Date().toISOString();
  t.completed = becomingDone;
  t.status = becomingDone ? "done" : "todo";
  t.completedAt = becomingDone ? updatedAt : null;
  t.skipped = false;
  t.updatedAt = updatedAt;
  if (!becomingDone) appState.tasksPaneView = "active";

  if (becomingDone && event) {
    const rect = event.currentTarget.getBoundingClientRect();
    burstTaskConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  logActivity(becomingDone ? "TASK_DONE" : "TASK_REOPEN", `${becomingDone ? "إتمام" : "إعادة فتح"}: ${t.title}`);
  updateTaskCardState(t, becomingDone);
  refreshTaskCollections();
  saveWorkspaceToCache(appState.user.userId, appState.workspace);
  pushCloudNow();
}

function updateTaskCardState(task, completed) {
  document.querySelectorAll("[data-task-id]").forEach(row => {
    if (row.dataset.taskId !== String(task.id)) return;
    const skipped = task.skipped || task.status === "skipped";
    const archived = isTaskArchived(task);
    row.classList.toggle("is-done", completed || skipped);
    row.classList.toggle("task-completed", completed);
    row.classList.toggle("task-skipped", skipped);
    row.classList.toggle("is-archived", archived);
    if (!completed) {
      row.style.display = "";
      row.style.opacity = "";
    }
    row.classList.toggle("just-completed", completed);
    const tagContainer = row.querySelector(".agenda-tags");
    const overdueTag = row.querySelector("[data-task-overdue]");
    const isOverdue = isTaskOverdue(task);
    if (isOverdue && !overdueTag && tagContainer) {
      tagContainer.insertAdjacentHTML("beforeend", `<span class="chip task-overdue-warning" data-task-overdue>${appState.lang === "ar" ? "تنبيه: انتهى الموعد النهائي" : "Warning: Deadline passed"}</span>`);
    } else if (!isOverdue && overdueTag) {
      overdueTag.remove();
    }
    let skipButton = row.querySelector("[data-action='skip-task']");
    if (isOverdue && !skipButton) {
      const actions = row.querySelector("[data-action='remove-task']")?.parentElement;
      if (actions) {
        actions.insertAdjacentHTML("afterbegin", `<button type="button" class="btn btn-ghost task-skip-button" style="padding:5px 8px; min-height:34px;" data-action="skip-task" data-id="${escapeHtml(task.id)}">${appState.lang === "ar" ? "تخطي المهمة" : "Skip task"}</button>`);
      }
    } else if (!isOverdue && skipButton) {
      skipButton.remove();
    }
    const button = row.querySelector("[data-action='toggle-task']");
    if (button) {
      button.classList.toggle("checked", completed);
      button.setAttribute("aria-pressed", String(completed));
      button.innerHTML = completed ? '<i data-lucide="check" style="width:14px;height:14px;"></i>' : "";
    }
    row.dataset.taskSnapshot = taskCardFingerprint(task);
  });
  lucide.createIcons();
}

function refreshTaskViews() {
  refreshTaskCollections();
  renderImportantEventsSection();
  renderCalendarPane();
  lucide.createIcons();
}

function skipTask(id) {
  const task = appState.workspace.tasks.find(item => item.id === id);
  if (!task || !isTaskOverdue(task)) return;
  task.skipped = true;
  task.status = "skipped";
  task.updatedAt = new Date().toISOString();
  logActivity("TASK_SKIP", `تخطي موعد: ${task.title}`);
  refreshTaskCollections();
  saveWorkspaceToCache(appState.user.userId, appState.workspace);
  pushCloudNow();
}

function removeTask(id) {
  const t = appState.workspace.tasks.find(x => x.id === id);
  appState.workspace.tasks = appState.workspace.tasks.filter(x => x.id !== id);
  recordDeletedId(id, "task");
  logActivity("TASK_DELETE", `حذف موعد: ${t ? t.title : id}`);
  saveWorkspaceToCache(appState.user.userId, appState.workspace);
  safeStorageSet("miqat_cloud_pending_" + appState.user.userId, "1");
  refreshTaskViews();
  pushCloudNow();
  toast(appState.lang === "ar" ? "تم حذف الموعد" : "Item removed");
}

// SMART AI IMPORT HANDLERS
function runSmartAiExtract() {
  const raw = document.getElementById("smartAiTextInput").value.trim();
  if (!raw) {
    toast("الصق النص أو الرسالة أولاً", "warning");
    return;
  }
  const extracted = smartParseScheduleText(raw, appState.workspace.categories);
  if (!extracted.length) {
    toast("لم يتم التعرف على مواعيد واضحة في النص", "warning");
    return;
  }
  appState.extractedAiTasks = extracted;
  renderSmartAiPreview();
}

function renderSmartAiPreview() {
  const wrap = document.getElementById("smartAiPreviewWrap");
  const list = document.getElementById("smartAiPreviewList");
  const countEl = document.getElementById("smartAiPreviewCount");

  wrap.style.display = "block";
  countEl.textContent = `المواعيد المستخرجة (${appState.extractedAiTasks.length}):`;

  list.innerHTML = appState.extractedAiTasks.map((t, idx) => {
    const cat = findCategory(t.categoryId);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:0.55rem 0.75rem; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-inline-start:3px solid ${safeHexColor(cat.color)}; border-radius:9px; font-size:0.8rem;">
        <div style="min-width:0; flex:1;">
          <div style="font-weight:700;">${t.isImportant ? '⭐ ' : ''}${escapeHtml(t.title)}</div>
          <div class="mono" style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(t.date)} • ${escapeHtml(format12Hour(t.time, appState.lang))} • ${escapeHtml(cat.nameAr)} • ${t.isImportant ? '<span style="color:var(--danger);font-weight:700;">موعد مهم (عداد تنازلي بالأعلى)</span>' : '<span style="color:var(--accent-text);font-weight:600;">مهمة (في جدول المهام بالأسفل)</span>'}</div>
        </div>
        <button type="button" class="btn btn-ghost" style="padding:4px; min-height:28px; color:var(--danger);" data-action="remove-ai-task" data-index="${idx}" aria-label="حذف">×</button>
      </div>
    `;
  }).join("");
}

function confirmSmartAiImport() {
  if (!appState.extractedAiTasks.length) return;
  const count = appState.extractedAiTasks.length;
  const nowIso = new Date().toISOString();
  appState.extractedAiTasks.forEach((task, i) => {
    task.id = task.id || "t_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 9999);
    task.isImportant = Boolean(task.isImportant);
    task.updatedAt = nowIso;
  });
  appState.workspace.tasks.push(...appState.extractedAiTasks);
  logActivity("SMART_IMPORT", `استيراد ذكي لعدد ${count} عنصر`);
  appState.extractedAiTasks = [];
  document.getElementById("smartAiTextInput").value = "";
  closeTaskModal();
  saveWorkspaceToCache(appState.user.userId, appState.workspace);
  safeStorageSet("miqat_cloud_pending_" + appState.user.userId, "1");
  refreshTaskViews();
  pushCloudNow();
  burstTaskConfetti(window.innerWidth / 2, window.innerHeight / 2);
  toast(`تم استيراد ${count} موعد وتصنيفها تلقائياً!`);
}

function handleImportFileUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    document.getElementById("smartAiTextInput").value = ev.target.result;
    runSmartAiExtract();
  };
  reader.readAsText(file);
}

function refreshAiPromptTemplate() {
  const catsList = appState.workspace.categories.map(c => `{"id":"${c.id}","name":"${c.nameAr}"}`).join(", ");
  const typesList = BUILTIN_TASK_TYPES.map(t => t.id).join(", ");
  const prompt = `حوّل القائمة التالية إلى JSON فقط بهذه الصيغة لنظام ميقات:
{"tasks":[{"title":"العنوان","type":"${typesList}","categoryId":"اختر id من التصنيفات","date":"YYYY-MM-DD","time":"HH:MM","duration":60,"priority":"urgent|high|medium|low","isImportant":false,"notes":""}]}
قواعد التصنيف:
- إذا كان العنصر (مهمة / مذاكرة / واجب / متابعة يومية) اجعل "isImportant": false (يظهر في جدول المهام بالأسفل).
- إذا كان العنصر (موعد مهم / امتحان نهائي / مناسبة / خطوبة / هدف بعداد تنازلي) اجعل "isImportant": true (يظهر في قسم المواعيد المهمة بالعداد التنازلي في الأعلى).
تصنيفاتي: [${catsList}]
تاريخ اليوم: ${todayISO()}`;
  const box = document.getElementById("aiPromptCodeBox");
  if (box) box.value = prompt;
}

function copyAiPrompt() {
  refreshAiPromptTemplate();
  const box = document.getElementById("aiPromptCodeBox");
  navigator.clipboard.writeText(box.value).then(() => {
    toast("تم نسخ البرومبت! الصقه مع جدولك في أي أداة ذكاء اصطناعي");
  });
}

function downloadExportJson() {
  const payload = JSON.stringify({
    exportedAt: new Date().toISOString(),
    app: "MIQAT",
    categories: appState.workspace.categories,
    tasks: appState.workspace.tasks
  }, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `MIQAT_Schedule_${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  logActivity("EXPORT", "تصدير ملف الجدول");
  syncWorkspace();
  toast("تم تنزيل ملف الجدول");
}

// ==========================================
// FOCUS STUDIO & ALARMS
// ==========================================
function switchTimerMode(mode) {
  pauseFocusTimer(false);
  timerObj.mode = mode;
  timerObj.clockBasis = "server";
  document.getElementById("btnModePomo").className = mode === "pomodoro" ? "btn btn-secondary" : "btn btn-ghost";
  document.getElementById("btnModeStop").className = mode === "stopwatch" ? "btn btn-secondary" : "btn btn-ghost";
  document.getElementById("presetRow").style.display = mode === "pomodoro" ? "flex" : "none";
  resetFocusTimer();
}

function applyTimerPreset(mins) {
  pauseFocusTimer(false);
  timerObj.clockBasis = "server";
  timerObj.hasStarted = false;
  timerObj.remainingSec = mins * 60;
  timerObj.initialSec = mins * 60;
  timerObj.pausedRemainingSec = mins * 60;
  timerObj.elapsedSec = 0;
  timerObj.accumulatedElapsedSec = 0;
  refreshClockNumbers();
  saveFocusTimerState(true);
}

function focusTaskNow(id) {
  switchView("focus");
  document.getElementById("focusTaskDropdown").value = id;
  startFocusTimer();
}

function synchronizedNowMs() {
  const offsetMs = Number(window.miqatServerOffsetMs);
  return Date.now() + (Number.isFinite(offsetMs) ? offsetMs : 0);
}

function timerClockNowMs() {
  return timerObj.clockBasis === "server" ? synchronizedNowMs() : Date.now();
}

function saveFocusTimerState(pushCloud = false) {
  if (!appState.user) return;
  try {
    if (pushCloud && timerObj.clockBasis !== "server") {
      const offsetMs = Number(window.miqatServerOffsetMs);
      const adjustment = Number.isFinite(offsetMs) ? offsetMs : 0;
      if (timerObj.targetEndMs !== null) timerObj.targetEndMs += adjustment;
      if (timerObj.startedAtMs !== null) timerObj.startedAtMs += adjustment;
      timerObj.clockBasis = "server";
    }
    updateFocusTimerControls();
    const stateObj = {
      mode: timerObj.mode,
      running: timerObj.running,
      hasStarted: timerObj.hasStarted,
      clockBasis: timerObj.clockBasis,
      initialSec: timerObj.initialSec,
      targetEndMs: timerObj.running && timerObj.mode === "pomodoro" ? timerObj.targetEndMs : null,
      startedAtMs: timerObj.running && timerObj.mode === "stopwatch" ? timerObj.startedAtMs : null,
      pausedRemainingSec: timerObj.mode === "pomodoro" ? timerObj.pausedRemainingSec : timerObj.initialSec,
      accumulatedElapsedSec: timerObj.mode === "stopwatch" ? timerObj.accumulatedElapsedSec : 0,
      selectedTaskId: document.getElementById("focusTaskDropdown")?.value || timerObj.selectedTaskId || "",
      updatedAt: pushCloud || !timerObj.updatedAt
        ? new Date(synchronizedNowMs()).toISOString()
        : timerObj.updatedAt
    };
    timerObj.updatedAt = stateObj.updatedAt;
    safeStorageSet("miqat_focus_runtime_" + appState.user.userId, JSON.stringify(stateObj));
    if (appState.workspace) {
      appState.workspace.timerState = stateObj;
    }
    if (pushCloud) {
      pushCloudNow();
    }
  } catch (e) {}
}

function restoreFocusTimerState() {
  try {
    const state = appState.workspace?.timerState;
    if (state) applyRemoteTimerState(state);
  } catch (e) {}
}

function applyRemoteTimerState(saved) {
  if (!saved) return;
  timerObj.mode = saved.mode === "stopwatch" ? "stopwatch" : "pomodoro";
  const initialSec = Number(saved.initialSec);
  timerObj.initialSec = Number.isFinite(initialSec) && initialSec > 0 ? initialSec : 1500;
  const pausedRemainingSec = Number(saved.pausedRemainingSec);
  timerObj.pausedRemainingSec = Number.isFinite(pausedRemainingSec)
    ? Math.max(0, pausedRemainingSec)
    : timerObj.initialSec;
  const accumulatedElapsedSec = Number(saved.accumulatedElapsedSec);
  timerObj.accumulatedElapsedSec = Number.isFinite(accumulatedElapsedSec)
    ? Math.max(0, accumulatedElapsedSec)
    : 0;
  timerObj.running = Boolean(saved.running);
  timerObj.hasStarted = typeof saved.hasStarted === "boolean"
    ? saved.hasStarted
    : timerObj.running || timerObj.accumulatedElapsedSec > 0 || timerObj.pausedRemainingSec < timerObj.initialSec;
  timerObj.clockBasis = saved.clockBasis === "server" ? "server" : "local";
  timerObj.targetEndMs = timerObj.running && timerObj.mode === "pomodoro" && saved.targetEndMs != null && Number.isFinite(Number(saved.targetEndMs))
    ? Number(saved.targetEndMs)
    : null;
  timerObj.startedAtMs = timerObj.running && timerObj.mode === "stopwatch" && saved.startedAtMs != null && Number.isFinite(Number(saved.startedAtMs))
    ? Number(saved.startedAtMs)
    : null;
  timerObj.selectedTaskId = String(saved.selectedTaskId || "");
  timerObj.updatedAt = saved.updatedAt || "";
  const currentTime = timerObj.clockBasis === "server" ? synchronizedNowMs() : Date.now();

  if (timerObj.mode === "pomodoro") {
    timerObj.remainingSec = timerObj.running && timerObj.targetEndMs !== null
      ? Math.max(0, Math.ceil((timerObj.targetEndMs - currentTime) / 1000))
      : timerObj.pausedRemainingSec;
  } else {
    timerObj.elapsedSec = timerObj.running && timerObj.startedAtMs !== null
      ? Math.max(0, Math.floor((currentTime - timerObj.startedAtMs) / 1000))
      : timerObj.accumulatedElapsedSec;
  }

  const dropdown = document.getElementById("focusTaskDropdown");
  if (dropdown) dropdown.value = timerObj.selectedTaskId;
  if (timerObj.running) requestFocusWakeLock();
  else releaseFocusWakeLock();
  refreshClockNumbers();
  updateFocusTimerControls();
  const savedState = { ...saved };
  if (appState.workspace) appState.workspace.timerState = savedState;
  if (appState.user) {
    safeStorageSet("miqat_focus_runtime_" + appState.user.userId, JSON.stringify(savedState));
  }
}

async function requestFocusWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try {
    if (!focusWakeLock) focusWakeLock = await navigator.wakeLock.request("screen");
  } catch (e) {}
}

async function releaseFocusWakeLock() {
  if (!focusWakeLock) return;
  try { await focusWakeLock.release(); } catch (e) {}
  focusWakeLock = null;
}

function updateLiveFocusNotification(force = false) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready.then((reg) => {
      if (!timerObj.running) {
        reg.getNotifications({ tag: "miqat-focus-live" }).then((list) => list.forEach((n) => n.close())).catch(() => {});
        return;
      }
      const now = Date.now();
      if (!force && window._lastFocusNotifTs && (now - window._lastFocusNotifTs) < 950) return;
      window._lastFocusNotifTs = now;
      const sec = timerObj.mode === "pomodoro" ? timerObj.remainingSec : timerObj.elapsedSec;
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      const clock = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      const tid = document.getElementById("focusTaskDropdown")?.value;
      const tObj = appState.workspace?.tasks?.find((x) => x.id === tid);
      const label = tObj ? tObj.title : (appState.lang === "ar" ? "جلسة تركيز جارية" : "Focus session running");
      reg.showNotification(`⏱️ ميقات — ${clock}`, {
        body: label,
        icon: "./miqat-logo.png",
        tag: "miqat-focus-live",
        renotify: false,
        silent: true,
        requireInteraction: true,
        actions: [
          { action: "pause", title: "إيقاف مؤقت" },
          { action: "open", title: "فتح ميقات" }
        ]
      }).catch(() => {});
    }).catch(() => {});
  } catch (e) {}
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "MIQAT_PAUSE_FOCUS") {
      pauseFocusTimer();
    }
  });
}

function startFocusTimer() {
  if (timerObj.running) return;
  if ("Notification" in window && Notification.permission === "default") {
    try { Notification.requestPermission().catch(() => {}); } catch (e) {}
  }
  timerObj.running = true;
  timerObj.hasStarted = true;
  timerObj.clockBasis = "server";
  const now = synchronizedNowMs();
  if (timerObj.mode === "pomodoro") {
    timerObj.targetEndMs = now + (timerObj.pausedRemainingSec * 1000);
  } else {
    timerObj.startedAtMs = now - (timerObj.accumulatedElapsedSec * 1000);
  }
  updateFocusTimerControls();
  requestFocusWakeLock();
  saveFocusTimerState(true);
  updateLiveFocusNotification(true);
}

function tickFocusTimerOneSecond() {
  if (!timerObj.running) return;
  const now = timerClockNowMs();
  if (timerObj.mode === "pomodoro") {
    timerObj.remainingSec = Math.max(0, Math.ceil((timerObj.targetEndMs - now) / 1000));
    if (timerObj.remainingSec === 0) {
      pauseFocusTimer();
      triggerChimeSound();
      sendMiqatNotification("ميقات — انتهت جلسة التركيز", {
        body: appState.lang === "ar" ? "انتهى وقت الجلسة! أحسنت" : "Focus session complete!",
        icon: "./miqat-logo.png"
      });
      toast(appState.lang === "ar" ? "انتهى وقت الجلسة! أحسنت 👏" : "Session complete!");
    }
  } else {
    timerObj.elapsedSec = Math.max(0, Math.floor((now - timerObj.startedAtMs) / 1000));
  }
  refreshClockNumbers();
  updateLiveFocusNotification(false);
}

function pauseFocusTimer(pushCloud = true) {
  const now = timerClockNowMs();
  if (timerObj.mode === "pomodoro" && timerObj.running && timerObj.targetEndMs !== null) {
    timerObj.pausedRemainingSec = Math.max(0, Math.ceil((timerObj.targetEndMs - now) / 1000));
  }
  if (timerObj.mode === "stopwatch" && timerObj.running && timerObj.startedAtMs !== null) {
    timerObj.accumulatedElapsedSec = Math.max(0, Math.floor((now - timerObj.startedAtMs) / 1000));
  }
  timerObj.running = false;
  timerObj.targetEndMs = null;
  timerObj.startedAtMs = null;
  if (timerObj.handle) clearInterval(timerObj.handle);
  updateFocusTimerControls();
  releaseFocusWakeLock();
  saveFocusTimerState(pushCloud);
  updateLiveFocusNotification(true);
}

function resetFocusTimer() {
  pauseFocusTimer(false);
  timerObj.clockBasis = "server";
  timerObj.hasStarted = false;
  timerObj.remainingSec = timerObj.initialSec;
  timerObj.elapsedSec = 0;
  timerObj.pausedRemainingSec = timerObj.initialSec;
  timerObj.accumulatedElapsedSec = 0;
  timerObj.targetEndMs = null;
  timerObj.startedAtMs = null;
  refreshClockNumbers();
  updateFocusTimerControls();
  saveFocusTimerState(true);
}

function updateFocusTimerControls() {
  const startButtons = document.querySelectorAll("[data-focus-timer-action='start']");
  const pauseButtons = document.querySelectorAll("[data-focus-timer-action='pause']");
  startButtons.forEach(button => { button.disabled = timerObj.running; });
  pauseButtons.forEach(button => { button.disabled = !timerObj.running; });
  const stateText = document.getElementById("focusStateText");
  if (!stateText) return;
  if (timerObj.running) {
    stateText.textContent = appState.lang === "ar" ? "جلسة التركيز قيد التشغيل..." : "Focus session running...";
  } else if (timerObj.hasStarted) {
    stateText.textContent = appState.lang === "ar" ? "متوقف مؤقتاً" : "Paused";
  } else {
    stateText.textContent = appState.lang === "ar" ? "جاهز للبدء" : "Ready";
  }
}

function refreshClockNumbers() {
  const sec = timerObj.mode === "pomodoro" ? timerObj.remainingSec : timerObj.elapsedSec;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const text = h > 0
    ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  document.getElementById("studioMainClock").textContent = text;
  document.getElementById("dashMiniClock").textContent = text;

  const tank = document.getElementById("focusWaterTank");
  if (tank) {
    let pct = 100;
    if (timerObj.mode === "pomodoro") {
      pct = timerObj.initialSec > 0 ? Math.max(0, Math.min(100, (timerObj.remainingSec / timerObj.initialSec) * 100)) : 0;
    } else {
      pct = Math.min(100, ((timerObj.elapsedSec % 1500) / 1500) * 100);
    }
    tank.style.height = pct.toFixed(1) + "%";
  }
}

function recordFocusSession() {
  pauseFocusTimer();
  const mins = Math.max(1, Math.round(timerObj.elapsedSec / 60));
  const tid = document.getElementById("focusTaskDropdown").value;
  const tObj = appState.workspace.tasks.find(x => x.id === tid);
  const title = tObj ? tObj.title : (appState.lang === "ar" ? "جلسة تركيز حرة" : "General Focus");

  appState.workspace.focusLogs.unshift({
    id: "fl_" + Date.now(),
    taskTitle: title,
    minutes: mins,
    date: todayISO(),
    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    updatedAt: new Date().toISOString()
  });

  logActivity("FOCUS_LOG", `تسجيل ${mins} دقيقة تركيز (${title})`);
  resetFocusTimer();
  syncWorkspace();
  toast(appState.lang === "ar" ? `تم تسجيل ${mins} دقيقة في سجلك` : `Logged ${mins} mins`);
}

function renderFocusPane() {
  const sel = document.getElementById("focusTaskDropdown");
  const curr = sel.value;
  sel.innerHTML = `<option value="">${appState.lang === "ar" ? "-- جلسة تركيز عامة --" : "-- General Focus --"}</option>` +
    appState.workspace.tasks.filter(t => !t.completed).map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.title)}</option>`).join("");
  if (curr) sel.value = curr;
  sel.onchange = () => {
    timerObj.selectedTaskId = sel.value;
    saveFocusTimerState(true);
  };

  renderFocusLogsBox();

  renderAlarmsBox();
  renderNotifyControls();
  updateFocusTimerControls();
}

function renderFocusLogsBox() {
  const box = document.getElementById("focusLogsBox");
  if (!box) return;
  box.innerHTML = appState.workspace.focusLogs.length
    ? appState.workspace.focusLogs.map(l => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:0.65rem 0.85rem;background:var(--bg-subtle);border-radius:10px;font-size:0.85rem;">
          <div>
            <div style="font-weight:700;">${escapeHtml(l.taskTitle)}</div>
            <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(l.date)} • ${escapeHtml(l.timestamp)}</div>
          </div>
          <span class="chip mono" style="background:var(--success-soft);color:var(--success);">+${escapeHtml(formatFocusMinutes(l.minutes))}</span>
        </div>
      `).join("")
    : `<div style="text-align:center;color:var(--text-muted);font-size:0.85rem;padding:1rem;">${
        appState.lang === "ar" ? "لا توجد جلسات مسجلة بعد" : "No sessions logged yet"
      }</div>`;
  updateFocusTimerControls();
}

function createCustomAlarm() {
  const time = document.getElementById("alarmTimeField").value;
  const label = document.getElementById("alarmNoteField").value.trim() || "تنبيه ميقات";
  const sound = document.getElementById("alarmSoundSelect")?.value || getSelectedAlarmSound();
  if (!time) return;
  appState.alarms.push({ id: "al_" + Date.now(), time, label, sound, updatedAt: new Date().toISOString() });
  if ("Notification" in window && Notification.permission === "default") {
    try { Notification.requestPermission().catch(() => {}); } catch (e) {}
  }
  safeStorageSet("miqat_alarms", JSON.stringify(appState.alarms));
  document.getElementById("alarmNoteField").value = "";
  logActivity("ALARM_SET", `ضبط منبه على ${time} (${label})`);
  syncWorkspace();
  toast(`تم ضبط المنبه على ${format12Hour(time, appState.lang)}`);
}

function changeAlarmSoundPreference(val) {
  const chosen = setSelectedAlarmSound(val);
  const s1 = document.getElementById("alarmSoundSelect");
  const s2 = document.getElementById("setAlarmSoundSelect");
  if (s1) s1.value = chosen;
  if (s2) s2.value = chosen;
  playRingtone(chosen, true);
}

function previewSelectedAlarmSound() {
  const sel = document.getElementById("alarmSoundSelect")?.value || getSelectedAlarmSound();
  playRingtone(sel, true);
}

let activeRingingAlarm = null;
function triggerRingingAlarm(title, timeStr, soundId) {
  activeRingingAlarm = { title, timeStr, soundId: soundId || getSelectedAlarmSound() };
  const tEl = document.getElementById("ringingAlarmTitle");
  const tmEl = document.getElementById("ringingAlarmTime");
  const ov = document.getElementById("alarmRingingOverlay");
  if (tEl) tEl.textContent = title;
  if (tmEl) tmEl.textContent = timeStr;
  if (ov) {
    ov.classList.add("open");
    if (window.lucide) lucide.createIcons();
  }
  startAlarmLoop(activeRingingAlarm.soundId);
  try {
    window.chrome?.webview?.postMessage(JSON.stringify({ type: "MIQAT_ALARM", title, time: timeStr }));
  } catch (e) {}
}

function dismissRingingAlarm() {
  stopAlarmLoop();
  activeRingingAlarm = null;
  document.getElementById("alarmRingingOverlay")?.classList.remove("open");
  try {
    window.chrome?.webview?.postMessage(JSON.stringify({ type: "MIQAT_ALARM_STOP" }));
  } catch (e) {}
}

function snoozeRingingAlarm(mins = 5) {
  const info = activeRingingAlarm;
  dismissRingingAlarm();
  if (!info) return;
  const d = new Date(Date.now() + mins * 60000);
  const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  appState.alarms.push({ id: "al_snz_" + Date.now(), time: hhmm, label: info.title + " (غفوة)", sound: info.soundId, updatedAt: new Date().toISOString() });
  safeStorageSet("miqat_alarms", JSON.stringify(appState.alarms));
  renderAlarmsBox();
  toast(`تم تأجيل المنبه ${mins} دقائق (${format12Hour(hhmm, appState.lang)})`);
}

function deleteCustomAlarm(id) {
  recordDeletedId(id, "alarm");
  appState.alarms = appState.alarms.filter(a => a.id !== id);
  safeStorageSet("miqat_alarms", JSON.stringify(appState.alarms));
  syncWorkspace();
}

function renderAlarmsBox() {
  const snd = getSelectedAlarmSound();
  const sel = document.getElementById("alarmSoundSelect");
  if (sel) sel.value = snd;
  const selSet = document.getElementById("setAlarmSoundSelect");
  if (selSet) selSet.value = snd;
  document.getElementById("alarmsListBox").innerHTML = appState.alarms.map(a => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:0.5rem 0.75rem;background:var(--bg-subtle);border-radius:8px;font-size:0.84rem;">
      <span><strong class="mono">${escapeHtml(format12Hour(a.time, appState.lang))}</strong> — ${escapeHtml(a.label)}</span>
      <button type="button" data-action="delete-alarm" data-id="${escapeHtml(a.id)}" style="color:var(--danger);font-weight:700;">×</button>
    </div>
  `).join("");
}

function subtractMinutesFromTime(hhmm, offsetMins) {
  if (!hhmm || !hhmm.includes(":")) return hhmm;
  const [h, m] = hhmm.split(":").map(Number);
  let total = h * 60 + m - (offsetMins || 0);
  if (total < 0) total += 1440;
  const nh = String(Math.floor(total / 60) % 24).padStart(2, "0");
  const nm = String(total % 60).padStart(2, "0");
  return `${nh}:${nm}`;
}

function runClockSecondTick() {
  const now = new Date();
  const hdr = document.getElementById("liveHeaderClock");
  if (hdr) {
    const locale = appState.lang === "ar" ? "ar-EG" : "en-US";
    hdr.textContent = now.toLocaleDateString(locale, {
      weekday: "long", year: "numeric", month: "short", day: "numeric"
    }) + " • " + now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const tdy = todayISO();

  appState.alarms.forEach(a => {
    const key = `${a.id}_${tdy}_${hhmm}`;
    if (a.time === hhmm && !appState.firedAlarms.has(key)) {
      appState.firedAlarms.add(key);
      const timeStr = format12Hour(a.time, appState.lang);
      triggerRingingAlarm(a.label, timeStr, a.sound);
      const msg = `⏰ ${a.label} (${timeStr})`;
      toast(msg, "warning");
      if ("Notification" in window && Notification.permission === "granted") {
        sendMiqatNotification("ميقات", { body: msg, icon: "./miqat-logo.png" });
      }
    }
  });

  if (appState.user) {
    appState.workspace.tasks.forEach(t => {
      if (t.completed || t.alertEnabled === false || !t.date || !t.time) return;

      // 3-Stage Automatic Escalation Alerts (60m, 30m, 10m before deadline)
      const dueMs = new Date(`${t.date}T${t.time}:00`).getTime();
      if (!Number.isNaN(dueMs)) {
        const remSec = Math.floor((dueMs - now.getTime()) / 1000);
        const timeStr = format12Hour(t.time, appState.lang);

        // 1) 60 minutes before: early warning notification
        const k60 = `${t.id}_${t.date}_pre60`;
        if (remSec <= 3600 && remSec > 3540 && !appState.firedAlarms.has(k60)) {
          appState.firedAlarms.add(k60);
          const msg60 = `⏳ متبقي ساعة على موعد: ${t.title} (${timeStr}) — تأكد من الاستعداد والتسليم`;
          toast(msg60, "info");
          if ("Notification" in window && Notification.permission === "granted") {
            sendMiqatNotification("ميقات — إنذار قبل ساعة", { body: msg60, icon: "./miqat-logo.png", silent: true });
          }
          logActivity("ALERT_PRE60", `تنبيه قبل ساعة: ${t.title}`);
        }

        // 2) 30 minutes before: strong confirmation check
        const k30 = `${t.id}_${t.date}_pre30`;
        if (remSec <= 1800 && remSec > 1740 && !appState.firedAlarms.has(k30)) {
          appState.firedAlarms.add(k30);
          const msg30 = `⚠️ متبقي نصف ساعة فقط على: ${t.title} (${timeStr}) — تأكد أنك جاهز ومسلّم!`;
          toast(msg30, "warning");
          if ("Notification" in window && Notification.permission === "granted") {
            sendMiqatNotification("ميقات — تأكيد قبل 30 دقيقة", { body: msg30, icon: "./miqat-logo.png" });
          }
          logActivity("ALERT_PRE30", `تأكيد قبل 30 دقيقة: ${t.title}`);
        }

        // 3) 10 minutes before: audible ringing alarm
        const k10 = `${t.id}_${t.date}_pre10`;
        if (remSec <= 600 && remSec > 540 && !appState.firedAlarms.has(k10)) {
          appState.firedAlarms.add(k10);
          const msg10 = `🔔 متبقي 10 دقائق فقط على: ${t.title} (${timeStr})!`;
          triggerRingingAlarm(`باقي 10 دقائق: ${t.title}`, timeStr);
          toast(msg10, "warning");
          if ("Notification" in window && Notification.permission === "granted") {
            sendMiqatNotification("ميقات — تنبيه عاجل (10 دقائق)", { body: msg10, icon: "./miqat-logo.png" });
          }
          logActivity("ALERT_PRE10", `تنبيه صوتي قبل 10 دقائق: ${t.title}`);
        }
      }

      if (t.date !== tdy) return;
      const triggerTime = subtractMinutesFromTime(t.time, t.reminderOffset || 0);
      const key = `${t.id}_${tdy}_${hhmm}`;
      if (triggerTime === hhmm && !appState.firedAlarms.has(key)) {
        appState.firedAlarms.add(key);
        const timeStr = format12Hour(t.time, appState.lang);
        triggerRingingAlarm(t.title, timeStr);
        const msg = `🔔 ${t.title} (${timeStr})`;
        toast(msg, "warning");
        if ("Notification" in window && Notification.permission === "granted") {
          sendMiqatNotification("ميقات — تذكير موعد", { body: msg, icon: "./miqat-logo.png" });
        }
        logActivity("ALERT_FIRED", `انطلاق تنبيه: ${t.title}`);
      }
    });
  }

  tickFocusTimerOneSecond();
  tickNotifyBreakEngine();
  updateImportantCountdownsLive();
}

function startClockLoop() {
  if (window._miqatClockLoopStarted) return;
  window._miqatClockLoopStarted = true;
  // Use a Web Worker timer so Chrome does NOT throttle alarms or break countdowns in background tabs
  try {
    const blob = new Blob(["setInterval(() => postMessage(1), 1000);"], { type: "application/javascript" });
    const workerUrl = URL.createObjectURL(blob);
    let worker;
    try {
      worker = new Worker(workerUrl);
    } finally {
      URL.revokeObjectURL(workerUrl);
    }
    worker.onmessage = () => runClockSecondTick();
    return;
  } catch (e) {}
  setInterval(runClockSecondTick, 1000);
}

function setupCloseGuard() {
  if (window._miqatCloseGuardAttached) return;
  window._miqatCloseGuardAttached = true;

  // Save state silently on hide/unload without showing annoying "Reload site?" popups
  window.addEventListener("pagehide", () => {
    saveNotifyRuntimeState();
    saveFocusTimerState();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      saveNotifyRuntimeState();
      saveFocusTimerState();
    }
  });
}

// ==========================================
// NOTIFY SMART BREAK ENGINE (SYNCED TO CLOUD)
// ==========================================
let notifyRuntime = {
  paused: false,
  microRemSec: 20 * 60,
  restRemSec: 50 * 60,
  activeBreak: null, // { type, totalSec, remSec, handle }
  lastActivityTs: Date.now()
};

["mousemove", "keydown", "click", "touchstart"].forEach(evt => {
  document.addEventListener(evt, () => {
    notifyRuntime.lastActivityTs = Date.now();
  }, { passive: true });
});

function saveNotifyRuntimeState() {
  if (!appState.user) return;
  try {
    safeStorageSet("miqat_notify_runtime_" + appState.user.userId, JSON.stringify({
      paused: notifyRuntime.paused,
      microRemSec: notifyRuntime.microRemSec,
      restRemSec: notifyRuntime.restRemSec,
      savedAt: Date.now(),
      activeBreakType: notifyRuntime.activeBreak?.type || null,
      activeBreakRemSec: notifyRuntime.activeBreak?.remSec || 0
    }));
  } catch (e) {}
}

function restoreNotifyRuntimeState() {
  if (!appState.user) return;
  const cfg = appState.workspace?.profile?.notify || { microEveryMin: 20, restEveryMin: 50 };
  const defMicro = (cfg.microEveryMin || 20) * 60;
  const defRest = (cfg.restEveryMin || 50) * 60;
  try {
    const raw = safeStorageGet("miqat_notify_runtime_" + appState.user.userId);
    if (!raw) {
      notifyRuntime.microRemSec = defMicro;
      notifyRuntime.restRemSec = defRest;
      return;
    }
    const saved = JSON.parse(raw);
    notifyRuntime.paused = Boolean(saved.paused);
    let mRem = typeof saved.microRemSec === "number" ? saved.microRemSec : defMicro;
    let rRem = typeof saved.restRemSec === "number" ? saved.restRemSec : defRest;
    const elapsed = saved.savedAt ? Math.max(0, Math.floor((Date.now() - saved.savedAt) / 1000)) : 0;
    if (!notifyRuntime.paused && elapsed > 0 && elapsed <= 300) {
      mRem = Math.max(1, mRem - elapsed);
      rRem = Math.max(1, rRem - elapsed);
    }
    notifyRuntime.microRemSec = Math.min(defMicro, Math.max(1, mRem));
    notifyRuntime.restRemSec = Math.min(defRest, Math.max(1, rRem));

    if (saved.activeBreakType && saved.activeBreakRemSec > elapsed && elapsed <= 300) {
      const remAfter = saved.activeBreakRemSec - elapsed;
      setTimeout(() => {
        triggerBreakModal(saved.activeBreakType, remAfter);
      }, 300);
    }
  } catch (e) {
    notifyRuntime.microRemSec = defMicro;
    notifyRuntime.restRemSec = defRest;
  }
}

function openNotifySettingsInFocus() {
  switchView("profile");
  switchSettingsTab("notifications");
}

function renderNotifyControls() {
  const cfg = appState.workspace.profile?.notify || { enabled: true, microEveryMin: 20, microDurationSec: 20, restEveryMin: 50, restDurationMin: 5 };
  const en = document.getElementById("notifyEnabledCheck");
  const me = document.getElementById("notifyMicroEveryInput");
  const md = document.getElementById("notifyMicroDurInput");
  const re = document.getElementById("notifyRestEveryInput");
  const rd = document.getElementById("notifyRestDurInput");
  if (en) en.checked = cfg.enabled !== false;
  if (me) me.value = cfg.microEveryMin || 20;
  if (md) md.value = cfg.microDurationSec || 20;
  if (re) re.value = cfg.restEveryMin || 50;
  if (rd) rd.value = cfg.restDurationMin || 5;
  const dl = document.getElementById("notifyDailyLimitInput");
  const st = document.getElementById("notifyStrictCheck");
  if (dl) dl.value = cfg.dailyLimitHours || 8;
  if (st) st.checked = Boolean(cfg.strictMode);

  const doneEl = document.getElementById("notifyBreaksDoneLabel");
  if (doneEl) doneEl.textContent = appState.workspace.notifyStats?.breaksDone || 0;
  const actEl = document.getElementById("notifyActiveMinsLabel");
  if (actEl) actEl.textContent = `(${formatFocusMinutes(Math.floor((appState.workspace.notifyStats?.activeSec || 0) / 60))})`;

  const pauseLabel = notifyRuntime.paused ? "استئناف" : "إيقاف مؤقت";
  const pBtn = document.getElementById("notifyPauseBtn");
  if (pBtn) pBtn.textContent = pauseLabel;
  const dBtn = document.getElementById("dashNotifyPauseBtn");
  if (dBtn) dBtn.textContent = pauseLabel;

  updateNotifyCountdownLabels();
}

function updateNotifyCountdownLabels() {
  const fmt = (sec) => {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  const mEl = document.getElementById("notifyNextMicroLabel");
  const rEl = document.getElementById("notifyNextRestLabel");
  const dmEl = document.getElementById("dashNotifyMicroLabel");
  const drEl = document.getElementById("dashNotifyRestLabel");
  const cfg = appState.workspace.profile?.notify;
  if (!cfg || cfg.enabled === false) {
    if (mEl) mEl.textContent = "معطّل";
    if (rEl) rEl.textContent = "معطّل";
    if (dmEl) dmEl.textContent = "معطّل";
    if (drEl) drEl.textContent = "معطّل";
    return;
  }
  const mTxt = fmt(notifyRuntime.microRemSec);
  const rTxt = fmt(notifyRuntime.restRemSec);
  if (mEl) mEl.textContent = mTxt;
  if (rEl) rEl.textContent = rTxt;
  if (dmEl) dmEl.textContent = mTxt;
  if (drEl) drEl.textContent = rTxt;
}

function saveNotifySettings() {
  const cfg = {
    enabled: document.getElementById("notifyEnabledCheck").checked,
    microEveryMin: Math.max(5, Number(document.getElementById("notifyMicroEveryInput").value) || 20),
    microDurationSec: Math.max(10, Number(document.getElementById("notifyMicroDurInput").value) || 20),
    restEveryMin: Math.max(15, Number(document.getElementById("notifyRestEveryInput").value) || 50),
    restDurationMin: Math.max(1, Number(document.getElementById("notifyRestDurInput").value) || 5),
    dailyLimitHours: Math.max(1, Number(document.getElementById("notifyDailyLimitInput").value) || 8),
    strictMode: document.getElementById("notifyStrictCheck").checked
  };
  appState.workspace.profile.notify = cfg;
  notifyRuntime.microRemSec = cfg.microEveryMin * 60;
  notifyRuntime.restRemSec = cfg.restEveryMin * 60;
  saveNotifyRuntimeState();
  renderNotifyControls();
  logActivity("NOTIFY_SETTINGS", `تحديث إعدادات الراحة (قصيرة كل ${cfg.microEveryMin}د، طويلة كل ${cfg.restEveryMin}د)`);
  syncWorkspace();
  toast("تم حفظ إعدادات الراحات الذكية");
}

function toggleNotifyPause() {
  notifyRuntime.paused = !notifyRuntime.paused;
  saveNotifyRuntimeState();
  renderNotifyControls();
  toast(notifyRuntime.paused ? "تم إيقاف تنبيهات الراحة مؤقتاً" : "تم استئناف تنبيهات الراحة");
}

function tickNotifyBreakEngine() {
  if (!appState.user) return;
  const cfg = appState.workspace.profile?.notify;
  if (!cfg || cfg.enabled === false || notifyRuntime.paused || notifyRuntime.activeBreak) return;

  // Only auto-pause on OS-level idle when running inside MIQAT.exe; in browser tabs keep counting in background
  if (typeof window.miqatHostIdleMs === "number" && window.miqatHostIdleMs > 120000) return;

  if (!appState.workspace.notifyStats || appState.workspace.notifyStats.date !== todayISO()) {
    appState.workspace.notifyStats = { date: todayISO(), breaksDone: 0, activeSec: 0 };
  }
  appState.workspace.notifyStats.activeSec = (appState.workspace.notifyStats.activeSec || 0) + 1;

  const dailyLimitSec = (cfg.dailyLimitHours || 8) * 3600;
  if (appState.workspace.notifyStats.activeSec === dailyLimitSec) {
    triggerChimeSound();
    toast("وصلت للحد اليومي المحدد للاستخدام! خذ قسطاً من الراحة.", "warning");
    if ("Notification" in window && Notification.permission === "granted") {
      sendMiqatNotification("ميقات — الحد اليومي", { body: "لقد وصلت للحد اليومي المحدد للاستخدام.", icon: "./miqat-logo.png" });
    }
  }

  if (notifyRuntime.microRemSec > 0) notifyRuntime.microRemSec--;
  if (notifyRuntime.restRemSec > 0) notifyRuntime.restRemSec--;

  updateNotifyCountdownLabels();
  saveNotifyRuntimeState();

  if (notifyRuntime.restRemSec <= 0) {
    triggerBreakModal("rest");
  } else if (notifyRuntime.microRemSec <= 0) {
    triggerBreakModal("micro");
  }
}

function triggerBreakModal(type, resumeRemSec = null) {
  const cfg = appState.workspace.profile?.notify || { microDurationSec: 20, restDurationMin: 5 };
  const isRest = type === "rest";
  const totalSec = isRest ? (cfg.restDurationMin || 5) * 60 : (cfg.microDurationSec || 20);
  const startRem = typeof resumeRemSec === "number" ? Math.max(1, Math.min(totalSec, resumeRemSec)) : totalSec;
  const pool = isRest ? NOTIFY_EXERCISES.rest : NOTIFY_EXERCISES.micro;
  const ex = pool[Math.floor(Math.random() * pool.length)];

  if (notifyRuntime.activeBreak?.handle) clearInterval(notifyRuntime.activeBreak.handle);
  notifyRuntime.activeBreak = { type, totalSec, remSec: startRem, handle: null };

  document.getElementById("notifyBreakTitle").textContent = isRest ? "وقت الاستراحة الرئيسية" : "استراحة قصيرة للعين والظهر";
  document.getElementById("notifyBreakExercise").textContent = appState.lang === "ar" ? ex.ar : ex.en;

  if (resumeRemSec === null) {
    playSoftBreakSound(type);
    sendMiqatNotification("ميقات — وقت الراحة", { body: appState.lang === "ar" ? ex.ar : ex.en, icon: "./miqat-logo.png" });
  }

  const updateBreakUI = () => {
    const b = notifyRuntime.activeBreak;
    if (!b) return;
    const m = Math.floor(b.remSec / 60);
    const s = b.remSec % 60;
    document.getElementById("notifyBreakClock").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    document.getElementById("notifyBreakProgress").style.width = ((b.remSec / b.totalSec) * 100).toFixed(1) + "%";
  };

  updateBreakUI();
  const actionsWrap = document.getElementById("notifyBreakActions");
  if (actionsWrap) actionsWrap.style.display = cfg.strictMode ? "none" : "flex";
  const strictHint = document.getElementById("notifyBreakStrictHint");
  if (strictHint) {
    strictHint.style.display = cfg.strictMode ? "block" : "none";
    window._strictEmergencyTapCount = 0;
    strictHint.textContent = "🔒 الوضع الصارم مفعّل — أرح عينيك (اضغط 5 مرات للطوارئ: 0/5)";
  }
  const badgeEl = document.getElementById("notifyBreakBadge");
  if (badgeEl) badgeEl.textContent = isRest ? "استراحة رئيسية للجسم والذهن" : "استراحة قصيرة للعين والظهر";
  document.getElementById("notifyBreakOverlay").classList.add("open");
  lucide.createIcons();

  // In Chrome/PWA, enter Fullscreen if user granted screen permission
  if (!window.chrome?.webview && safeStorageGet("miqat_break_fullscreen") === "1") {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch (e) {}
  }

  try {
    window.chrome?.webview?.postMessage(JSON.stringify({ type: "MIQAT_BREAK_START", breakType: type }));
  } catch (e) {}

  notifyRuntime.activeBreak.handle = setInterval(() => {
    if (!notifyRuntime.activeBreak) return;
    notifyRuntime.activeBreak.remSec--;
    updateBreakUI();
    saveNotifyRuntimeState();
    if (notifyRuntime.activeBreak.remSec <= 0) {
      closeBreakModal(true);
    }
  }, 1000);
}

function handleStrictEmergencyTap() {
  window._strictEmergencyTapCount = (window._strictEmergencyTapCount || 0) + 1;
  clearTimeout(window._strictEmergencyResetTimer);
  const el = document.getElementById("notifyBreakStrictHint");
  if (window._strictEmergencyTapCount >= 5) {
    window._strictEmergencyTapCount = 0;
    closeBreakModal(false);
    toast("تم فتح القفل الصارم مؤقتاً للطوارئ");
    return;
  }
  if (el) {
    el.textContent = `🔒 الوضع الصارم مفعّل — أرح عينيك (اضغط 5 مرات للطوارئ: ${window._strictEmergencyTapCount}/5)`;
  }
  window._strictEmergencyResetTimer = setTimeout(() => {
    window._strictEmergencyTapCount = 0;
    if (el) el.textContent = "🔒 الوضع الصارم مفعّل — أرح عينيك (اضغط 5 مرات للطوارئ: 0/5)";
  }, 4000);
}

function postponeBreakModal() {
  if (!notifyRuntime.activeBreak) return;
  const type = notifyRuntime.activeBreak.type;
  clearInterval(notifyRuntime.activeBreak.handle);
  notifyRuntime.activeBreak = null;
  document.getElementById("notifyBreakOverlay").classList.remove("open");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  try { window.chrome?.webview?.postMessage(JSON.stringify({ type: "MIQAT_BREAK_END" })); } catch (e) {}
  if (type === "rest") notifyRuntime.restRemSec = 180;
  else notifyRuntime.microRemSec = 180;
  toast("تم تأجيل الاستراحة 3 دقائق");
}

function closeBreakModal(completed) {
  const cfg = appState.workspace.profile?.notify || { microEveryMin: 20, restEveryMin: 50 };
  const type = notifyRuntime.activeBreak?.type || "micro";
  if (notifyRuntime.activeBreak?.handle) clearInterval(notifyRuntime.activeBreak.handle);
  notifyRuntime.activeBreak = null;
  document.getElementById("notifyBreakOverlay").classList.remove("open");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  try { window.chrome?.webview?.postMessage(JSON.stringify({ type: "MIQAT_BREAK_END" })); } catch (e) {}

  if (type === "rest") {
    notifyRuntime.restRemSec = (cfg.restEveryMin || 50) * 60;
    notifyRuntime.microRemSec = (cfg.microEveryMin || 20) * 60;
  } else {
    notifyRuntime.microRemSec = (cfg.microEveryMin || 20) * 60;
  }
  saveNotifyRuntimeState();

  if (completed) {
    playSoftBreakSound("done");
    if (!appState.workspace.notifyStats || appState.workspace.notifyStats.date !== todayISO()) {
      appState.workspace.notifyStats = { date: todayISO(), breaksDone: 0 };
    }
    appState.workspace.notifyStats.breaksDone++;
    logActivity("NOTIFY_BREAK_DONE", `إتمام ${type === "rest" ? "استراحة رئيسية" : "استراحة قصيرة"}`);
    syncWorkspace();
    toast("أحسنت! استراحة موفقة 👏");
  }
  renderNotifyControls();
}

// ==========================================
// CHROME / PWA PERMISSIONS WELCOME PROMPT
// ==========================================
function maybeShowPermissionsPrompt() {
  if (window.chrome?.webview) return; // Desktop exe already grants permissions natively
  if (safeStorageGet("miqat_perms_prompted") === "1") return;
  const modal = document.getElementById("miqatPermissionsModal");
  if (modal) {
    modal.classList.add("open");
    if (window.lucide) lucide.createIcons();
  }
}

function dismissPermissionsPrompt() {
  safeStorageSet("miqat_perms_prompted", "1");
  document.getElementById("miqatPermissionsModal")?.classList.remove("open");
}

async function grantMiqatWebPermissions() {
  try { getMiqatAudioContext(); playRingtone(getSelectedAlarmSound()); } catch (e) {}
  if ("Notification" in window && Notification.permission === "default") {
    try { await Notification.requestPermission(); } catch (e) {}
  }
  safeStorageSet("miqat_break_fullscreen", "1");
  safeStorageSet("miqat_perms_prompted", "1");
  if ("wakeLock" in navigator) {
    try { await navigator.wakeLock.request("screen"); } catch (e) {}
  }
  document.getElementById("miqatPermissionsModal")?.classList.remove("open");
  toast("تم تفعيل التنبيهات والأصوات ووضع الراحة الكامل بنجاح!");
}

// ==========================================
// CATEGORIES & CUSTOM TYPES
// ==========================================
function populateCategoryDropdowns() {
  const cats = appState.workspace.categories;
  const html = cats.map(c =>
    `<option value="${escapeHtml(c.id)}">${escapeHtml(appState.lang === "ar" ? c.nameAr : c.nameEn)}</option>`
  ).join("");

  document.getElementById("mCatSelect").innerHTML = html;
  const allLabel = appState.lang === "ar" ? "كل التصنيفات" : "All Categories";
  document.getElementById("filterCatSelect").innerHTML = `<option value="all">${allLabel}</option>` + html;
  document.getElementById("filterCatSelect").setAttribute("aria-label", allLabel);
}

function openCategoryModal(id = null) {
  if (id) {
    const c = appState.workspace.categories.find(x => x.id === id);
    if (!c) return;
    document.getElementById("catModalHeading").textContent = "تعديل التصنيف / المادة";
    document.getElementById("editCatIdField").value = c.id;
    document.getElementById("catArField").value = c.nameAr;
    document.getElementById("catEnField").value = c.nameEn;
    document.getElementById("catColorField").value = c.color || "#4F46E5";
  } else {
    document.getElementById("catModalHeading").textContent = "إضافة تصنيف أو مادة جديدة";
    document.getElementById("editCatIdField").value = "";
    document.getElementById("catArField").value = "";
    document.getElementById("catEnField").value = "";
    document.getElementById("catColorField").value = SWATCH_COLORS[Math.floor(Math.random() * SWATCH_COLORS.length)];
  }
  renderColorSwatches();
  document.getElementById("categoryModal").classList.add("open");
  setTimeout(() => document.getElementById("catArField").focus(), 80);
}

function closeCategoryModal() {
  document.getElementById("categoryModal").classList.remove("open");
}

function editCategory(id) {
  openCategoryModal(id);
}

function handleSaveCategory(e) {
  e.preventDefault();
  const editId = document.getElementById("editCatIdField").value;
  const nameAr = document.getElementById("catArField").value.trim();
  const nameEn = document.getElementById("catEnField").value.trim() || nameAr;
  const color = document.getElementById("catColorField").value || "#4F46E5";

  if (editId) {
    const idx = appState.workspace.categories.findIndex(c => c.id === editId);
    if (idx > -1) {
      appState.workspace.categories[idx] = { id: editId, nameAr, nameEn, color, updatedAt: new Date().toISOString() };
      logActivity("CATEGORY_EDIT", `تعديل تصنيف: ${nameAr}`);
    }
  } else {
    appState.workspace.categories.push({ id: "cat_" + Date.now(), nameAr, nameEn, color, updatedAt: new Date().toISOString() });
    logActivity("CATEGORY_ADD", `إضافة تصنيف: ${nameAr}`);
  }

  closeCategoryModal();
  syncWorkspace();
  toast(appState.lang === "ar" ? "تم حفظ التصنيف" : "Category saved");
}

function removeCategory(id) {
  if (appState.workspace.categories.length <= 1) return;
  appState.workspace.categories = appState.workspace.categories.filter(c => c.id !== id);
  recordDeletedId(id, "category");
  logActivity("CATEGORY_DELETE", `حذف تصنيف: ${id}`);
  syncWorkspace();
}

function addCustomTaskType() {
  const inp = document.getElementById("newCustomTypeInput");
  const val = inp.value.trim();
  if (!val) return;
  if (!appState.workspace.profile.customTypes.includes(val)) {
    appState.workspace.profile.customTypes.push(val);
    logActivity("CUSTOM_TYPE_ADD", `إضافة نوع مخصص: ${val}`);
    syncWorkspace();
  }
  inp.value = "";
}

function removeCustomTaskType(val) {
  appState.workspace.profile.customTypes = appState.workspace.profile.customTypes.filter(x => x !== val);
  syncWorkspace();
}

function renderCategoriesPane() {
  renderColorSwatches();
  document.getElementById("categoriesListBox").innerHTML = appState.workspace.categories.map(c => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0.8rem 1rem;background:var(--bg-elevated);border:1px solid var(--border-subtle);border-inline-start:4px solid ${safeHexColor(c.color)};border-radius:12px;">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
        <span style="width:14px;height:14px;border-radius:50%;background:${safeHexColor(c.color)};flex-shrink:0;"></span>
        <div style="min-width:0;flex:1;">
          <div style="font-weight:700;word-break:break-word;">${escapeHtml(appState.lang === "ar" ? c.nameAr : c.nameEn)}</div>
        </div>
      </div>
      <div style="display:flex;gap:4px;flex-shrink:0;">
        <button type="button" class="btn btn-ghost" data-action="edit-category" data-id="${escapeHtml(c.id)}" title="تعديل">
          <i data-lucide="edit-3" style="width:15px;height:15px;"></i>
        </button>
        <button type="button" class="btn btn-ghost" data-action="remove-category" data-id="${escapeHtml(c.id)}" title="حذف">
          <i data-lucide="trash-2" style="width:15px;height:15px;color:var(--danger);"></i>
        </button>
      </div>
    </div>
  `).join("");

  const customTypes = appState.workspace.profile?.customTypes || [];
  document.getElementById("customTypesListBox").innerHTML = customTypes.length
    ? customTypes.map(ct => `
        <span class="chip" style="background:var(--accent-soft);color:var(--accent-text);padding:5px 10px;">
          ${escapeHtml(ct)}
          <button type="button" data-action="remove-custom-type" data-value="${escapeHtml(ct)}" style="color:var(--danger);font-weight:800;margin-inline-start:4px;">×</button>
        </span>
      `).join("")
    : `<span style="font-size:0.81rem;color:var(--text-muted);">لا توجد أنواع مخصصة بعد</span>`;
}

// ==========================================
// SETTINGS: 3 EYE-COMFORTABLE THEMES, LANG, ACCENT
// ==========================================
function setTheme(theme) {
  appState.theme = theme;
  safeStorageSet("miqat_theme", theme);
  applyTheme(theme);
  applyAccentColor(appState.accent, theme);
  appState.workspace.profile.theme = theme;
  logActivity("SETTINGS", "تغيير وضع القراءة إلى: " + theme);
  syncWorkspace();
  renderProfilePane();
}

function setLanguage(lang) {
  appState.lang = lang;
  safeStorageSet("miqat_lang", lang);
  applyLanguage(lang);
  appState.workspace.profile.lang = lang;
  logActivity("SETTINGS", "تغيير اللغة إلى: " + lang);
  syncWorkspace();
}

function setAccentColor(hex, save = true) {
  appState.accent = hex;
  safeStorageSet("miqat_accent", hex);
  applyAccentColor(hex, appState.theme);
  renderAccentPalettes();
  if (save) {
    appState.workspace.profile.accent = hex;
    logActivity("SETTINGS", "تغيير لون النظام إلى: " + hex);
    syncWorkspace();
  }
}

function renderAccentPalettes() {
  const grid = document.getElementById("accentPaletteGrid");
  if (!grid) return;
  grid.innerHTML = ACCENT_PALETTES.map(p => {
    const active = appState.accent.toLowerCase() === p.primary.toLowerCase() || appState.accent.toLowerCase() === p.darkPrimary.toLowerCase();
    return `
      <button type="button" class="theme-palette-btn ${active ? "active" : ""}" data-action="set-accent-color" data-color="${escapeHtml(p.primary)}">
        <span style="width:16px;height:16px;border-radius:50%;background:${p.primary};flex-shrink:0;"></span>
        <span>${appState.lang === "ar" ? p.nameAr : p.nameEn}</span>
      </button>
    `;
  }).join("");
}

function switchSettingsTab(tab) {
  if (hasUnsavedProfileChanges && tab !== "account") {
    const confirmMessage = appState.lang === "en"
      ? "You have unsaved account changes. Leave without saving?"
      : "لديك تغييرات غير محفوظة في بيانات الحساب. هل أنت متأكد من الانتقال بدون حفظ؟";
    if (!confirm(confirmMessage)) {
      return;
    }
    clearProfileDirty();
  }
  document.querySelectorAll(".settings-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-stab") === tab);
  });
  document.querySelectorAll(".settings-panel").forEach(panel => {
    panel.classList.toggle("active", panel.id === "settingsPanel-" + tab);
  });
  lucide.createIcons();
}

function toggleAppSoundSetting(enabled) {
  setSoundEnabled(Boolean(enabled));
  if (appState.workspace?.profile) {
    appState.workspace.profile.soundEnabled = Boolean(enabled);
    syncWorkspace();
  }
  if (enabled) playSoftNotificationSound();
  toast(enabled ? "تم تفعيل أصوات المنبهات والتنبيهات" : "تم كتم الأصوات (إشعارات صامتة فقط)");
}

function enableBrowserNotifications() {
  if (!("Notification" in window)) {
    toast("المتصفح لا يدعم إشعارات سطح المكتب", "warning");
    return;
  }
  Notification.requestPermission().then(perm => {
    if (perm === "granted") {
      toast("تم تفعيل إشعارات المتصفح بنجاح!");
      sendMiqatNotification("ميقات", { body: "ستصلك تنبيهات مواعيدك ومنبهاتك هنا.", icon: "./miqat-logo.png" });
    } else {
      toast("يرجى السماح بالإشعارات من إعدادات المتصفح", "warning");
    }
    renderProfilePane();
  }).catch(() => {
    toast("تعذر تفعيل إشعارات المتصفح", "warning");
  });
}

function renderProfilePane() {
  if (!appState.user) return;
  document.getElementById("profNameInput").value = appState.user.name;
  const prof = appState.workspace.profile || {};
  document.getElementById("profFocusDefaultInput").value = prof.defaultFocus || 25;
  document.getElementById("profGoalInput").value = prof.goal || "";
  clearProfileDirty();

  document.getElementById("setThemeSoftLightBtn").className = appState.theme === "soft-light" ? "btn btn-primary" : "btn btn-secondary";
  document.getElementById("setThemeDimBtn").className = appState.theme === "dim" ? "btn btn-primary" : "btn btn-secondary";
  document.getElementById("setThemeSoftDarkBtn").className = appState.theme === "soft-dark" ? "btn btn-primary" : "btn btn-secondary";

  document.getElementById("setLangArBtn").className = appState.lang === "ar" ? "btn btn-primary" : "btn btn-secondary";
  document.getElementById("setLangEnBtn").className = appState.lang === "en" ? "btn btn-primary" : "btn btn-secondary";

  const notifBtn = document.getElementById("browserNotifStatusBtn");
  if (notifBtn && "Notification" in window) {
    notifBtn.textContent = Notification.permission === "granted"
      ? "إشعارات المتصفح مفعّلة ✓"
      : "تفعيل إشعارات المتصفح";
  }

  const sndCheck = document.getElementById("setSoundEnabledCheck");
  if (sndCheck) sndCheck.checked = isSoundEnabled();

  renderAccentPalettes();
  applyUiCustomization();

  const actBox = document.getElementById("myActivityLogsBox");
  if (actBox) {
    const logs = appState.workspace.activityLogs || [];
    actBox.innerHTML = logs.length
      ? logs.slice(0, 30).map(l => `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:0.55rem 0.75rem;background:var(--bg-subtle);border-radius:8px;font-size:0.8rem;">
            <div>
              <span class="chip" style="background:var(--accent-soft);color:var(--accent-text);font-size:0.7rem;">${escapeHtml(localizeActivityAction(l.action))}</span>
              <span style="margin-inline-start:5px;">${escapeHtml(localizeActivityDetails(l.details))}</span>
            </div>
            <span class="mono" style="font-size:0.7rem;color:var(--text-muted);white-space:nowrap;">${escapeHtml(String(l.timestamp || "").slice(11, 16))}</span>
          </div>
        `).join("")
      : `<div style="text-align:center;color:var(--text-muted);font-size:0.83rem;padding:1rem;">لا توجد حركات مسجلة</div>`;
  }
}

function handleSaveProfilePrefs(e) {
  e.preventDefault();
  const newName = document.getElementById("profNameInput").value.trim();
  const defaultFocus = Number(document.getElementById("profFocusDefaultInput").value) || 25;
  const goal = document.getElementById("profGoalInput").value.trim();

  appState.user.name = newName;
  saveSession(appState.token, appState.user);

  appState.workspace.profile.displayName = newName;
  appState.workspace.profile.defaultFocus = defaultFocus;
  appState.workspace.profile.goal = goal;

  clearProfileDirty();
  applyTimerPreset(defaultFocus);
  logActivity("PROFILE_SAVE", `تحديث الملف الشخصي (${newName})`);
  syncWorkspace();
  toast(appState.lang === "ar" ? "تم حفظ تفضيلات حسابك" : "Preferences saved");
}

async function handleChangePassword(e) {
  e.preventDefault();
  const oldPassword = document.getElementById("currPassField").value;
  const newPassword = document.getElementById("newPassField").value;

  showKineticLoader("جاري تحديث وتشفير كلمة المرور...", "Updating password...", 65);
  try {
    const data = await cloudPost({
      action: "change_password",
      userId: appState.user.userId,
      token: appState.token,
      oldPassword,
      newPassword
    });
    toast(data.message, data.success ? "info" : "danger");
    if (data.success) e.target.reset();
  } catch (err) {
    toast("تعذر الاتصال بالخادم", "danger");
  } finally {
    hideKineticLoader();
  }
}

// ==========================================
// INTERACTIVE GUIDED PRODUCT TOUR
// ==========================================
function startGuidedTour() {
  switchView("dashboard");
  tourState.steps = [
    {
      selector: "#tourAddEventBtn",
      title: "إضافة موعد أو مهمة (يدوياً أو بالـ AI)",
      body: "من هنا يمكنك إضافة موعدك يدوياً بسهولة أو لصق نص/رسالة ليقوم ميقات باستخراج المواعيد وتصنيفها تلقائياً."
    },
    {
      selector: "#tourAgendaSection",
      title: "جدولك القادم",
      body: "تُعرض مهام اليوم والغد والأسبوع على شكل بطاقات مربعة أنيقة، ويمكنك التبديل للعرض الأفقي أو التصفية بضغطة واحدة."
    },
    {
      selector: "#tourSettingsNav",
      title: "تخصيص الواجهة من الإعدادات",
      body: "من الإعدادات يمكنك فتح محرر الواجهة المباشر لتحريك الأقسام والبطاقات وإخفائها مباشرة على لوحة القيادة."
    },
    {
      selector: "#tourFocusWidget",
      title: "مؤقت التركيز السريع",
      body: "ابدأ جلسة تركيز مباشرة من الرئيسية أو انتقل للاستوديو لحساب دقائق التركيز وضبط المنبهات."
    },
    {
      selector: "#tourCategoriesNav",
      title: "التصنيفات والمواد",
      body: "أضف موادك وتصنيفاتك أو عدّل أسماءها وألوانها في أي وقت لتتناسب مع جدولك."
    },
    {
      selector: "#tourSettingsNav",
      title: "الإعدادات والمظهر المريح",
      body: "اختر وضع القراءة المريح لعينك (نهاري هادئ، متوسط دافئ، أو داكن مريح) مع الألوان واللغة وإعادة هذه الجولة."
    }
  ];
  tourState.index = 0;
  tourState.active = true;
  document.getElementById("tourBackdrop").classList.add("active");
  renderTourStep();
}

function renderTourStep() {
  const step = tourState.steps[tourState.index];
  if (!step) return endGuidedTour();

  let target = document.querySelector(step.selector);
  if (!target || target.offsetParent === null) {
    target = document.querySelector("#tourAddEventBtn") || document.body;
  }

  const rect = target.getBoundingClientRect();
  const spotlight = document.getElementById("tourSpotlight");
  const pop = document.getElementById("tourPopover");

  spotlight.style.top = Math.max(8, rect.top - 6) + "px";
  spotlight.style.left = Math.max(8, rect.left - 6) + "px";
  spotlight.style.width = (rect.width + 12) + "px";
  spotlight.style.height = (rect.height + 12) + "px";

  document.getElementById("tourStepCounter").textContent = `${tourState.index + 1} / ${tourState.steps.length}`;
  document.getElementById("tourStepTitle").textContent = step.title;
  document.getElementById("tourStepBody").textContent = step.body;
  document.getElementById("tourPrevBtn").style.display = tourState.index === 0 ? "none" : "inline-flex";
  document.getElementById("tourNextBtn").textContent = tourState.index === tourState.steps.length - 1 ? "إنهاء الجولة" : "التالي";

  const popHeight = 190;
  let popTop = rect.bottom + 14;
  if (popTop + popHeight > window.innerHeight) {
    popTop = Math.max(12, rect.top - popHeight - 14);
  }
  let popLeft = Math.min(Math.max(12, rect.left), window.innerWidth - 365);

  pop.style.top = popTop + "px";
  pop.style.left = popLeft + "px";
}

function stepTour(delta) {
  tourState.index += delta;
  if (tourState.index < 0) tourState.index = 0;
  if (tourState.index >= tourState.steps.length) {
    endGuidedTour();
    return;
  }
  renderTourStep();
}

function endGuidedTour() {
  tourState.active = false;
  document.getElementById("tourBackdrop").classList.remove("active");
}

// ==========================================
// ADMIN SUPERVISION PANEL
// ==========================================
async function loadAdminUsersList() {
  if (!appState.user || appState.user.role !== "admin") return;
  const box = document.getElementById("adminClientsListBox");
  box.innerHTML = `<div class="skeleton-line"></div><div class="skeleton-line"></div>`;

  try {
    const res = await cloudPost({
      action: "admin_list_users",
      adminUserId: appState.user.userId,
      token: appState.token
    });
    if (res.success && Array.isArray(res.users)) {
      appState.adminUsersCache = Array.isArray(res.users) ? res.users
        .filter(user => user && typeof user === "object")
        .map(user => ({
          ...user,
          userId: String(user.userId || ""),
          name: String(user.name || ""),
          phone: String(user.phone || ""),
          dataSheet: String(user.dataSheet || ""),
          role: String(user.role || "user"),
          stats: {
            tasksDone: Number(user.stats?.tasksDone) || 0,
            tasksTotal: Number(user.stats?.tasksTotal) || 0,
            focusMins: Number(user.stats?.focusMins) || 0,
            alarmsCount: Number(user.stats?.alarmsCount) || 0,
            logsCount: Number(user.stats?.logsCount) || 0
          }
        })) : [];
      renderAdminClientsList();
    } else {
      const msg = res.message || "تعذر جلب المستخدمين";
      const isExpired = msg.includes("جلسة") || msg.includes("صلاحية");
      box.innerHTML = `<div style="color:var(--danger);padding:1rem;display:flex;flex-direction:column;gap:0.75rem;align-items:flex-start;">
        <span>${escapeHtml(msg)}</span>
        ${isExpired ? `<button type="button" class="btn btn-primary" data-action="logout-user">إعادة تسجيل الدخول لتنشيط صلاحية المشرف</button>` : ""}
      </div>`;
    }
  } catch (err) {
    box.innerHTML = `<div style="color:var(--danger);padding:1rem;">تعذر الاتصال بالخادم.</div>`;
  }
}

function renderAdminClientsList() {
  const q = (document.getElementById("adminSearchClient")?.value || "").toLowerCase();
  const users = appState.adminUsersCache || [];

  document.getElementById("adminKpiUsers").textContent = users.length;
  document.getElementById("adminKpiTasks").textContent = users.reduce((s, u) => s + (u.stats?.tasksTotal || 0), 0);
  document.getElementById("adminKpiFocus").textContent = formatFocusMinutes(users.reduce((s, u) => s + (u.stats?.focusMins || 0), 0));

  const filtered = users.filter(u =>
    (u.name || "").toLowerCase().includes(q) ||
    (u.phone || "").includes(q) ||
    (u.userId || "").toLowerCase().includes(q)
  );

  document.getElementById("adminClientsListBox").innerHTML = filtered.length
    ? filtered.map(u => `
        <div class="admin-client-card">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="chip mono" style="background:var(--accent-soft);color:var(--accent-text);">${escapeHtml(u.userId)}</span>
              <strong style="font-size:0.95rem;">${escapeHtml(u.name)}</strong>
              <span class="chip" style="background:var(--bg-subtle);">${escapeHtml(u.role)}</span>
            </div>
            <div class="mono" style="font-size:0.78rem;color:var(--text-muted);margin-top:3px;">
              ${escapeHtml(u.phone)} • ${escapeHtml(u.dataSheet)}
            </div>
            <div style="display:flex;gap:10px;font-size:0.78rem;color:var(--text-secondary);margin-top:4px;">
              <span>المهام: <strong>${u.stats?.tasksDone || 0}/${u.stats?.tasksTotal || 0}</strong></span>
              <span>التركيز: <strong>${escapeHtml(formatFocusMinutes(u.stats?.focusMins))}</strong></span>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" style="padding:0.42rem 0.78rem;min-height:36px;font-size:0.8rem;" data-action="inspect-client" data-id="${escapeHtml(u.userId)}">
              <i data-lucide="search" style="width:14px;height:14px;"></i>
              <span>معاينة</span>
            </button>
            <button type="button" class="btn btn-primary" style="padding:0.42rem 0.82rem;min-height:36px;font-size:0.8rem;" data-action="enter-client-live" data-id="${escapeHtml(u.userId)}">
              <i data-lucide="edit" style="width:14px;height:14px;"></i>
              <span>دخول وتعديل</span>
            </button>
          </div>
        </div>
      `).join("")
    : `<div style="text-align:center;color:var(--text-muted);padding:1.5rem;">لا يوجد مستخدمون مطابقون</div>`;
  lucide.createIcons();
}

async function inspectClient(targetUserId) {
  const body = document.getElementById("adminInspectorBody");
  body.innerHTML = `<div class="skeleton-line"></div>`;

  try {
    const res = await cloudPost({
      action: "admin_get_user_data",
      adminUserId: appState.user.userId,
      token: appState.token,
      targetUserId
    });
    if (!res.success) {
      body.innerHTML = `<div style="color:var(--danger);">${escapeHtml(res.message)}</div>`;
      return;
    }
    appState.inspectedClient = res;
    renderInspectedClientPanel();
  } catch (e) {
    body.innerHTML = `<div style="color:var(--danger);">تعذر جلب بيانات المستخدم.</div>`;
  }
}

function renderInspectedClientPanel() {
  const data = appState.inspectedClient;
  if (!data) return;
  const u = data.targetUser;
  const ws = normalizeWorkspace(data.workspace);
  const body = document.getElementById("adminInspectorBody");

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:0.8rem;border-bottom:1px solid var(--border-subtle);margin-bottom:0.9rem;">
      <div>
        <div style="font-weight:800;font-size:1rem;">${escapeHtml(u.name)} (${escapeHtml(u.userId)})</div>
        <div class="mono" style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(u.phone)} • ${escapeHtml(u.dataSheet)}</div>
      </div>
      <button type="button" class="btn btn-primary" style="padding:0.45rem 0.85rem;min-height:36px;font-size:0.8rem;" data-action="enter-client-live" data-id="${escapeHtml(u.userId)}">
        <span>فتح المساحة الكاملة</span>
      </button>
    </div>

    <form data-action="save-client-account" data-id="${escapeHtml(u.userId)}" style="background:var(--bg-subtle);padding:0.85rem;border-radius:var(--radius-md);margin-bottom:1rem;">
      <div style="font-weight:700;font-size:0.84rem;margin-bottom:0.55rem;">تعديل بيانات الحساب (كلمة المرور تُشفّر تلقائياً):</div>
      <div class="two-col">
        <input type="text" id="admEditName" class="form-control plain" value="${escapeHtml(u.name)}" placeholder="الاسم" />
        <input type="password" id="admEditPass" class="form-control plain" placeholder="كلمة مرور جديدة (اختياري)" minlength="6" />
      </div>
      <div style="display:flex;gap:8px;margin-top:0.55rem;">
        <select id="admEditRole" class="form-control plain" style="max-width:140px;">
          <option value="user" ${u.role === "user" ? "selected" : ""}>user</option>
          <option value="admin" ${u.role === "admin" ? "selected" : ""}>admin</option>
        </select>
        <button type="submit" class="btn btn-primary" style="padding:0.45rem 0.9rem;min-height:38px;font-size:0.8rem;">حفظ التحديث</button>
      </div>
    </form>

    <div style="font-weight:700;font-size:0.86rem;margin-bottom:0.45rem;">آخر النشاطات (${ws.activityLogs.length}):</div>
    <div style="max-height:210px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
      ${ws.activityLogs.length ? ws.activityLogs.slice(0, 25).map(a => `
        <div style="padding:0.45rem 0.65rem;background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:8px;font-size:0.78rem;display:flex;justify-content:space-between;gap:6px;">
          <span><strong>${escapeHtml(a.action)}</strong>: ${escapeHtml(a.details)}</span>
          <span class="mono" style="color:var(--text-muted);white-space:nowrap;">${escapeHtml(String(a.timestamp || "").slice(0, 16).replace("T", " "))}</span>
        </div>
      `).join("") : `<div style="color:var(--text-muted);font-size:0.8rem;">لا توجد نشاطات بعد</div>`}
    </div>
  `;
}

async function saveClientAccountCreds(e, targetUserId) {
  e.preventDefault();
  const newName = document.getElementById("admEditName").value.trim();
  const newPassword = document.getElementById("admEditPass").value.trim();
  const newRole = document.getElementById("admEditRole").value;

  showKineticLoader("جاري تحديث الحساب...", "Updating account...", 70);
  try {
    const res = await cloudPost({
      action: "admin_update_user_account",
      adminUserId: appState.user.userId,
      token: appState.token,
      targetUserId,
      newName,
      newPassword: newPassword || undefined,
      newRole
    });
    toast(res.message || "تم التحديث", res.success ? "info" : "danger");
    loadAdminUsersList();
  } catch (err) {
    toast("تعذر التحديث", "danger");
  } finally {
    hideKineticLoader();
  }
}

async function enterClientLiveMode(targetUserId) {
  showKineticLoader("جاري فتح مساحة المستخدم...", "Loading user workspace...", 60);
  try {
    const res = await cloudPost({
      action: "admin_get_user_data",
      adminUserId: appState.user.userId,
      token: appState.token,
      targetUserId
    });
    if (!res.success) {
      toast(res.message || "تعذر فتح الحساب", "danger");
      return;
    }
    if (!appState.supervisingUser) {
      appState.supervisingUser = {
        adminUserBackup: JSON.parse(JSON.stringify(appState.user)),
        adminWorkspaceBackup: JSON.parse(JSON.stringify(appState.workspace)),
        adminAlarmsBackup: JSON.parse(JSON.stringify(appState.alarms))
      };
    }
    appState.user = res.targetUser;
    appState.workspace = normalizeWorkspace(res.workspace);
    rememberProfileSyncSnapshot();
    appState.alarms = normalizeAlarms(res.alarms);

    document.getElementById("supervisionBanner").classList.add("active");
    document.getElementById("supervisionBannerText").textContent =
      `وضع الإشراف المباشر: ${res.targetUser.name} (${res.targetUser.userId})`;
    document.getElementById("navAdminBtn").style.display = "none";

    switchView("dashboard");
    toast(`تم فتح مساحة ${res.targetUser.name}`);
  } catch (err) {
    toast("خطأ أثناء جلب البيانات", "danger");
  } finally {
    hideKineticLoader();
  }
}

function exitAdminImpersonation() {
  if (!appState.supervisingUser) return;
  appState.user = appState.supervisingUser.adminUserBackup;
  appState.workspace = appState.supervisingUser.adminWorkspaceBackup;
  rememberProfileSyncSnapshot();
  appState.alarms = appState.supervisingUser.adminAlarmsBackup;
  appState.supervisingUser = null;

  document.getElementById("supervisionBanner").classList.remove("active");
  document.getElementById("navAdminBtn").style.display = "flex";
  switchView("admin");
  toast("عدت إلى حساب المشرف");
}

// ==========================================
// INTERACTIVE DETAILED GUIDE MODAL
// ==========================================
function openInteractiveGuide() {
  toggleDrawer(false);
  selectGuideTopic("dashboard");
  document.getElementById("interactiveGuideModal").classList.add("open");
}

function closeInteractiveGuide() {
  document.getElementById("interactiveGuideModal").classList.remove("open");
}

function selectGuideTopic(topic) {
  document.querySelectorAll("#guideTopicPills .quick-pill").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-gtopic") === topic);
  });

  const contentMap = {
    dashboard: `
      <h4 style="font-size:1.05rem; font-weight:800; margin-bottom:0.6rem;">لوحة القيادة وتخصيص الواجهة المباشر</h4>
      <ul style="padding-inline-start:1.25rem; display:flex; flex-direction:column; gap:0.5rem; font-size:0.87rem; color:var(--text-secondary);">
        <li><strong>شريط الترحيب وإنجاز اليوم:</strong> يعرض لك ترحيباً حسب وقت اليوم مع هدفك الأسبوعي ونسبة إنجاز مهام اليوم.</li>
        <li><strong>جدولك القادم (بطاقات مربعة أو أفقية):</strong> صفِّ المواعيد حسب (الكل / اليوم / غداً / الأسبوع)، واضغط على مربع الصح لإتمام المهمة مع شرارات الاحتفال.</li>
        <li><strong>تخصيص الواجهة المباشر:</strong> من الإعدادات افتح محرر الواجهة لتسحب الأقسام والبطاقات فوق/تحت أو يمين/شمال وتخفي ما لا تحتاجه.</li>
        <li><strong>طي القائمة الجانبية:</strong> اضغط أيقونة القائمة (☰) في الأعلى لإخفاء أو إظهار القائمة، وعلى الهاتف اسحب من الحافة لفتحها.</li>
      </ul>
      <div style="margin-top:1rem; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="layout">جرّب تخصيص الواجهة الآن</button>
      </div>
    `,
    events: `
      <h4 style="font-size:1.05rem; font-weight:800; margin-bottom:0.6rem;">إضافة المواعيد والاستيراد الذكي عبر AI</h4>
      <ul style="padding-inline-start:1.25rem; display:flex; flex-direction:column; gap:0.5rem; font-size:0.87rem; color:var(--text-secondary);">
        <li><strong>الإضافة اليدوية:</strong> اختر التصنيف، النوع (مع إمكانية كتابة نوع مخصص)، التاريخ السريع، وقت التنبيه المسبق، ولون البطاقة.</li>
        <li><strong>الاستيراد الذكي عبر AI:</strong> الصق رسالة واتساب أو جدول امتحانات أو قائمة مهام؛ وسيستخرج النظام التواريخ والأوقات والنوع والتصنيف تلقائياً.</li>
        <li><strong>التصدير والـ AI الخارجي:</strong> يمكنك تنزيل نسخة JSON من جدولك أو نسخ البرومبت الجاهز لأي ذكاء اصطناعي.</li>
      </ul>
      <div style="margin-top:1rem; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="ai-import">جرّب الاستيراد الذكي الآن</button>
        <button type="button" class="btn btn-secondary" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="manual-task">إضافة موعد يدوي</button>
      </div>
    `,
    focus: `
      <h4 style="font-size:1.05rem; font-weight:800; margin-bottom:0.6rem;">استوديو التركيز، المنبهات، والراحة الذكية</h4>
      <ul style="padding-inline-start:1.25rem; display:flex; flex-direction:column; gap:0.5rem; font-size:0.87rem; color:var(--text-secondary);">
        <li><strong>المؤقت التنازلي (بومودورو):</strong> يبدأ خزان المياه ممتلئاً 100% وينخفض تدريجياً مع كل ثانية حتى يفرغ عند انتهاء الجلسة مع رنين تنبيه.</li>
        <li><strong>الساعة التصاعدية:</strong> احسب وقتك المفتوح في المذاكرة أو العمل بينما ترتفع المياه تدريجياً، ثم اضغط "حفظ الدقائق" لتسجيلها في سجلك.</li>
        <li><strong>الراحة الذكية وحماية العين:</strong> ينبهك تلقائياً بفترات راحة قصيرة للعين والظهر (مثلاً كل 20 دقيقة) واستراحة رئيسية (كل 50 دقيقة) بصوت هادئ وشاشة استراحة كاملة مع الكتكوت المتحرك، مع دعم الوضع الصارم والحد اليومي.</li>
        <li><strong>المنبه السريع والتنبيهات:</strong> اضبط منبهات حقيقية بنغمات متعددة مع خيار الغفوة 5 دقائق أو الإيقاف ودعم إشعارات المتصفح.</li>
      </ul>
      <div style="margin-top:1rem; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="focus">افتح استوديو التركيز</button>
        <button type="button" class="btn btn-secondary" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="break">تجربة استراحة العين الآن</button>
        <button type="button" class="btn btn-ghost" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="break-sound">اختبر صوت الراحة الهادئ</button>
      </div>
    `,
    categories: `
      <h4 style="font-size:1.05rem; font-weight:800; margin-bottom:0.6rem;">التصنيفات والمواد والألوان المخصصة</h4>
      <ul style="padding-inline-start:1.25rem; display:flex; flex-direction:column; gap:0.5rem; font-size:0.87rem; color:var(--text-secondary);">
        <li><strong>إضافة وتعديل مرن:</strong> أضف موادك أو مجالات عملك من الزر العريض بالأعلى، وعدّل أي تصنيف بسهولة في نافذة مستقلة.</li>
        <li><strong>أكثر من 18 لوناً + لون مخصص:</strong> اختر من الألوان الجاهزة أو اضغط علامة (+) لاختيار أي درجة لونية تريدها.</li>
        <li><strong>أنواع المواعيد المخصصة:</strong> أضف أنواعك الخاصة لتظهر دائماً في قائمة إضافة المواعيد والفلاتر.</li>
      </ul>
      <div style="margin-top:1rem; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" style="padding:0.45rem 0.9rem; font-size:0.82rem;" data-guide-action="categories">انتقل إلى التصنيفات والمواد</button>
      </div>
    `,
    settings: `
      <h4 style="font-size:1.05rem; font-weight:800; margin-bottom:0.6rem;">الأوضاع المريحة للعين والإعدادات</h4>
      <ul style="padding-inline-start:1.25rem; display:flex; flex-direction:column; gap:0.5rem; font-size:0.87rem; color:var(--text-secondary);">
        <li><strong>3 أوضاع قراءة مدروسة:</strong> نهاري هادئ (بدون وهج)، متوسط دافئ (Dim Slate)، وداكن مريح (Soft Dark).</li>
        <li><strong>تعدد ألوان الهوية:</strong> اختر من 12 لوناً أو لوناً مخصصاً ينعكس على كامل التطبيق، مع تبديل اللغة وإشعارات المتصفح.</li>
        <li><strong>حماية التغييرات:</strong> ينبهك النظام إذا نسيت حفظ تعديلات حسابك قبل الانتقال لصفحة أخرى.</li>
      </ul>
      <div style="margin-top:1rem; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary" style="padding:0.42rem 0.8rem; font-size:0.8rem;" data-guide-action="theme-soft-light">معاينة نهاري هادئ</button>
        <button type="button" class="btn btn-secondary" style="padding:0.42rem 0.8rem; font-size:0.8rem;" data-guide-action="theme-dim">معاينة متوسط دافئ</button>
        <button type="button" class="btn btn-secondary" style="padding:0.42rem 0.8rem; font-size:0.8rem;" data-guide-action="theme-soft-dark">معاينة داكن مريح</button>
        <button type="button" class="btn btn-primary" style="padding:0.42rem 0.85rem; font-size:0.8rem;" data-guide-action="profile">فتح الإعدادات</button>
      </div>
    `
  };

  const box = document.getElementById("guideTopicContent");
  if (box) box.innerHTML = contentMap[topic] || contentMap.dashboard;
  lucide.createIcons();
}

function openAboutMiqatModal() {
  const modal = document.getElementById("aboutMiqatModal");
  if (!modal) return;
  modal.classList.add("open");
  if (window.lucide) lucide.createIcons();
}

function copySupportPhone() {
  const num = "01155102419";
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(num).then(() => toast("تم نسخ الرقم: " + num)).catch(() => toast(num));
  } else {
    toast("رقم الدعم: " + num);
  }
}

// ==========================================
// IMPORTANT EVENTS & LIVE COUNTDOWNS
// ==========================================
function getImportantDisplayStyle() {
  return localStorage.getItem("miqat_important_style") || "grid";
}

function setImportantDisplayStyle(style) {
  const valid = ["grid", "strip", "minimal"].includes(style) ? style : "grid";
  localStorage.setItem("miqat_important_style", valid);
  renderImportantEventsSection();
}

function getImportantDisplayScope() {
  return localStorage.getItem("miqat_important_scope") || "nearest";
}

function setImportantDisplayScope(scope) {
  const valid = scope === "all" ? "all" : "nearest";
  localStorage.setItem("miqat_important_scope", valid);
  renderImportantEventsSection();
}

function computeCountdownParts(dateStr, timeStr) {
  const targetMs = new Date(`${dateStr}T${timeStr || "00:00"}:00`).getTime();
  if (Number.isNaN(targetMs)) return { passed: true, d: 0, h: 0, m: 0, s: 0 };
  const diffSec = Math.floor((targetMs - Date.now()) / 1000);
  if (diffSec <= 0) return { passed: true, d: 0, h: 0, m: 0, s: 0 };
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return { passed: false, d, h, m, s };
}

function renderImportantEventsSection() {
  const container = document.getElementById("importantEventsContainer");
  if (!container || !appState.workspace) return;

  const style = getImportantDisplayStyle();
  const sel = document.getElementById("importantStyleSelect");
  if (sel) sel.value = style;
  const scope = getImportantDisplayScope();
  const scopeSel = document.getElementById("importantScopeSelect");
  if (scopeSel) scopeSel.value = scope;

  container.className = style === "strip"
    ? "important-events-strip"
    : (style === "minimal" ? "important-events-minimal" : "important-events-grid");

  let items = (appState.workspace.tasks || [])
    .filter(t => !t.completed && !t.skipped && t.status !== "skipped" && t.isImportant)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  if (scope === "nearest" && items.length > 1) {
    items = [items[0]];
  }

  if (!items.length) {
    container.innerHTML = `<div style="text-align:center; padding:1.15rem; color:var(--text-muted); font-size:0.86rem; grid-column:1 / -1;">
      لا توجد مواعيد مهمة حالياً — أضف امتحاناً نهائياً أو مناسبة مهمة ليظهر لها عداد تنازلي حي هنا ⏳
    </div>`;
    return;
  }

  container.innerHTML = items.map(t => {
    const cat = findCategory(t.categoryId);
    const accent = t.color || cat.color || "var(--accent-primary)";
    const p = computeCountdownParts(t.date, t.time);
    const pad = (n) => String(n).padStart(2, "0");

    if (style === "minimal") {
      return `
        <div class="important-countdown-card" style="border-top-color:${accent}; padding:0.75rem 0.85rem; gap:0.4rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="font-size:0.88rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(t.title)}</strong>
            <button type="button" class="edit-mini-btn" onclick="openTaskModal('${t.id}')" title="تعديل">✎</button>
          </div>
          <div class="mono" data-imp-cd="${t.id}" data-date="${t.date}" data-time="${t.time}" style="font-size:0.95rem; font-weight:800; color:${accent};">
            ${p.passed ? "حان الموعد!" : `${p.d}ي : ${pad(p.h)}س : ${pad(p.m)}د : ${pad(p.s)}ث`}
          </div>
        </div>
      `;
    }

    return `
      <div class="important-countdown-card" style="border-top-color:${accent}; border-inline-start-color:${accent};">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
          <div style="min-width:0;">
            <span class="important-badge-pulse">⭐ موعد مهم</span>
            <div style="font-weight:800; font-size:0.96rem; margin-top:4px;">${escapeHtml(t.title)}</div>
            <div class="mono" style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
              ${t.date} • ${format12Hour(t.time, appState.lang)}
            </div>
          </div>
          <div style="display:flex; gap:4px; flex-shrink:0;">
            <button type="button" class="edit-mini-btn" onclick="toggleTaskDone(event, '${escapeHtml(t.id)}')" title="تم">✓</button>
            <button type="button" class="edit-mini-btn" onclick="openTaskModal('${escapeHtml(t.id)}')" title="تعديل">✎</button>
          </div>
        </div>

        <div class="countdown-boxes" data-imp-cd-grid="${t.id}" data-date="${t.date}" data-time="${t.time}">
          <div class="countdown-unit"><div class="countdown-num mono" data-u="d">${p.d}</div><div class="countdown-lbl">يوم</div></div>
          <div class="countdown-unit"><div class="countdown-num mono" data-u="h">${pad(p.h)}</div><div class="countdown-lbl">ساعة</div></div>
          <div class="countdown-unit"><div class="countdown-num mono" data-u="m">${pad(p.m)}</div><div class="countdown-lbl">دقيقة</div></div>
          <div class="countdown-unit"><div class="countdown-num mono" data-u="s">${pad(p.s)}</div><div class="countdown-lbl">ثانية</div></div>
        </div>
      </div>
    `;
  }).join("");
}

function updateImportantCountdownsLive() {
  const pad = (n) => String(n).padStart(2, "0");
  document.querySelectorAll("[data-imp-cd-grid]").forEach(el => {
    const p = computeCountdownParts(el.dataset.date, el.dataset.time);
    const dEl = el.querySelector('[data-u="d"]');
    const hEl = el.querySelector('[data-u="h"]');
    const mEl = el.querySelector('[data-u="m"]');
    const sEl = el.querySelector('[data-u="s"]');
    if (dEl) dEl.textContent = p.d;
    if (hEl) hEl.textContent = pad(p.h);
    if (mEl) mEl.textContent = pad(p.m);
    if (sEl) sEl.textContent = pad(p.s);
  });
  document.querySelectorAll("[data-imp-cd]").forEach(el => {
    const p = computeCountdownParts(el.dataset.date, el.dataset.time);
    el.textContent = p.passed ? "حان الموعد!" : `${p.d}ي : ${pad(p.h)}س : ${pad(p.m)}د : ${pad(p.s)}ث`;
  });
}

