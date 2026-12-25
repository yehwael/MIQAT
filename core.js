const CLOUD_ENDPOINT = "https://script.google.com/macros/s/AKfycbwjJi0qpf8JD9xPYeraZCN2pj94XgOITIVcOt2KoZxy2bx5HfTfxOWL_yCIF0bOO6RR/exec";

function safeStorageGet(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, String(value));
    return true;
  } catch (e) {
    return false;
  }
}

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (e) {
    return false;
  }
}

function safeJsonParse(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
}

function initializeAccessibleDialogs() {
  let returnFocus = null;
  let dialogIndex = 0;
  const enhance = root => {
    if (!(root instanceof Element)) return;
    const backdrops = [];
    if (root.matches(".modal-backdrop")) backdrops.push(root);
    backdrops.push(...root.querySelectorAll(".modal-backdrop"));
    backdrops.forEach(backdrop => {
      const dialog = backdrop.querySelector(".modal-dialog");
      if (!dialog) return;
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      if (!dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
      const heading = dialog.querySelector("h1, h2, h3, [data-dialog-title]");
      if (heading) {
        if (!heading.id) heading.id = `miqat-dialog-title-${++dialogIndex}`;
        dialog.setAttribute("aria-labelledby", heading.id);
      } else if (!dialog.hasAttribute("aria-label")) {
        dialog.setAttribute("aria-label", getPreferredLang() === "ar" ? "نافذة حوارية" : "Dialog");
      }
      backdrop.setAttribute("aria-hidden", String(!backdrop.classList.contains("open")));
    });

    const isAr = getPreferredLang() === "ar";
    const labels = isAr
      ? { pauseFocusTimer: "إيقاف مؤقت", resetFocusTimer: "إعادة ضبط المؤقت", closeTaskModal: "إغلاق", closeCategoryModal: "إغلاق", stepCalendarMonth: "تغيير الشهر", "color-swatch": "اختيار اللون", "close-icon": "إغلاق" }
      : { pauseFocusTimer: "Pause timer", resetFocusTimer: "Reset timer", closeTaskModal: "Close", closeCategoryModal: "Close", stepCalendarMonth: "Change month", "color-swatch": "Choose color", "close-icon": "Close" };
    const controlLabels = isAr
      ? { searchTaskInput: "ابحث عن مهمة أو تصنيف", filterCatSelect: "تصفية حسب التصنيف", filterTypeSelect: "تصفية حسب النوع", alarmTimeField: "وقت المنبه", alarmNoteField: "عنوان المنبه", alarmSoundSelect: "صوت المنبه", newCustomTypeInput: "نوع مخصص جديد", customAccentPicker: "اختيار لون الواجهة", setSoundEnabledCheck: "تفعيل الأصوات", setAlarmSoundSelect: "صوت المنبه", adminSearchClient: "ابحث عن مستخدم", mCatSelect: "تصنيف المهمة", mTimeInput: "وقت الموعد", mReminderOffsetSelect: "وقت التذكير", aiPromptCodeBox: "معاينة نص الطلب" }
      : { searchTaskInput: "Search tasks and categories", filterCatSelect: "Filter by category", filterTypeSelect: "Filter by type", alarmTimeField: "Alarm time", alarmNoteField: "Alarm label", alarmSoundSelect: "Alarm sound", newCustomTypeInput: "New custom type", customAccentPicker: "Choose interface color", setSoundEnabledCheck: "Enable sounds", setAlarmSoundSelect: "Alarm sound", adminSearchClient: "Search users", mCatSelect: "Task category", mTimeInput: "Event time", mReminderOffsetSelect: "Reminder time", aiPromptCodeBox: "Prompt preview" };
    const buttons = [];
    if (root.matches("button")) buttons.push(root);
    buttons.push(...root.querySelectorAll("button"));
    buttons.forEach(button => {
      if (button.textContent.trim() || button.hasAttribute("aria-label")) return;
      if (button.title) {
        button.setAttribute("aria-label", button.title);
        return;
      }
      const action = button.dataset.action || "";
      const inline = button.getAttribute("onclick") || "";
      const functionName = (inline.match(/^\s*([A-Za-z_$][\w$]*)\s*\(/) || [])[1];
      let label = labels[action] || labels[functionName];
      if (button.classList.contains("color-swatch")) {
        const color = (button.getAttribute("style") || "").match(/background:\s*(#[0-9a-f]{6})/i);
        label = `${labels["color-swatch"]}${color ? " " + color[1] : ""}`;
      } else if (!label && button.querySelector('[data-lucide="x"]')) {
        label = labels["close-icon"];
      }
      if (label) button.setAttribute("aria-label", label);
    });

    root.querySelectorAll(".form-label").forEach((label, index) => {
      const container = label.parentElement;
      const control = container && container.querySelector("input:not([type='hidden']), select, textarea");
      if (!control || control.labels?.length || control.hasAttribute("aria-label")) return;
      if (!label.id) label.id = `miqat-form-label-${dialogIndex + index + 1}`;
      control.setAttribute("aria-labelledby", label.id);
    });

    root.querySelectorAll("input:not([type='hidden']), select, textarea").forEach(control => {
      if (control.labels?.length || control.hasAttribute("aria-label") || control.hasAttribute("aria-labelledby")) return;
      const label = controlLabels[control.id] || control.getAttribute("placeholder");
      if (label) control.setAttribute("aria-label", label);
    });
  };
  enhance(document.documentElement);

  const observer = new MutationObserver(records => {
    records.forEach(record => {
      if (record.type === "attributes" && record.target.classList.contains("modal-backdrop")) {
        const isOpen = record.target.classList.contains("open");
        record.target.setAttribute("aria-hidden", String(!isOpen));
        if (isOpen) {
          setTimeout(() => {
            if (!record.target.classList.contains("open")) return;
            const dialog = record.target.querySelector(".modal-dialog");
            const first = dialog && dialog.querySelector("button, [href], input:not([type='hidden']), select, textarea, [tabindex]:not([tabindex='-1'])");
            (first || dialog)?.focus();
          }, 0);
        }
      }
      record.addedNodes.forEach(node => enhance(node));
    });
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });

  document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (target && !target.closest(".modal-backdrop")) returnFocus = target;
  }, true);

  document.addEventListener("keydown", event => {
    if ((event.key === "Enter" || event.key === " ") &&
        event.target instanceof Element &&
        event.target.matches("[data-action='open-calendar-day']")) {
      event.preventDefault();
      openTaskModalOnDate(event.target.dataset.date || "");
      return;
    }
    const openDialogs = [...document.querySelectorAll(".modal-backdrop.open")];
    const backdrop = openDialogs[openDialogs.length - 1];
    if (event.key === "Tab") {
      if (!backdrop) return;
      const dialog = backdrop.querySelector(".modal-dialog");
      const focusable = dialog ? [...dialog.querySelectorAll("button:not([disabled]), [href], input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])")] : [];
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (event.key !== "Escape" || !backdrop) return;
    event.preventDefault();
    if (backdrop.id === "alarmRingingOverlay" && typeof dismissRingingAlarm === "function") {
      dismissRingingAlarm();
    } else if (backdrop.id === "notifyBreakOverlay" && typeof closeBreakModal === "function") {
      closeBreakModal(false);
    } else if (backdrop.id === "interactiveGuideModal" && typeof closeInteractiveGuide === "function") {
      closeInteractiveGuide();
    } else {
      backdrop.classList.remove("open");
    }
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
  });

}

document.addEventListener("DOMContentLoaded", initializeAccessibleDialogs, { once: true });

const ACCENT_PALETTES = [
  { id: "indigo", nameAr: "نيلي هادئ", nameEn: "Calm Indigo", primary: "#3730A3", darkPrimary: "#6366F1", hover: "#312E81", soft: "#E0E7FF" },
  { id: "blue", nameAr: "أزرق ملكي", nameEn: "Royal Blue", primary: "#2563EB", darkPrimary: "#60A5FA", hover: "#1D4ED8", soft: "#DBEAFE" },
  { id: "sky", nameAr: "أزرق سماوي", nameEn: "Ocean Sky", primary: "#0284C7", darkPrimary: "#38BDF8", hover: "#0369A1", soft: "#E0F2FE" },
  { id: "cyan", nameAr: "سماوي فاتح", nameEn: "Cyan Breeze", primary: "#0891B2", darkPrimary: "#22D3EE", hover: "#0E7490", soft: "#CFFAFE" },
  { id: "teal", nameAr: "زمردي", nameEn: "Emerald Teal", primary: "#0D9488", darkPrimary: "#2DD4BF", hover: "#0F766E", soft: "#CCFBF1" },
  { id: "green", nameAr: "أخضر غابات", nameEn: "Forest Green", primary: "#059669", darkPrimary: "#34D399", hover: "#047857", soft: "#D1FAE5" },
  { id: "amber", nameAr: "كهرماني", nameEn: "Amber Gold", primary: "#D97706", darkPrimary: "#FBBF24", hover: "#B45309", soft: "#FEF3C7" },
  { id: "orange", nameAr: "برتقالي دافئ", nameEn: "Warm Sunset", primary: "#EA580C", darkPrimary: "#FB923C", hover: "#C2410C", soft: "#FFEDD5" },
  { id: "rose", nameAr: "ياقوتي", nameEn: "Rose Crimson", primary: "#E11D48", darkPrimary: "#FB7185", hover: "#BE123C", soft: "#FFE4E6" },
  { id: "pink", nameAr: "وردي أنيق", nameEn: "Berry Pink", primary: "#DB2777", darkPrimary: "#F472B6", hover: "#BE185D", soft: "#FCE7F3" },
  { id: "violet", nameAr: "بنفسجي", nameEn: "Amethyst", primary: "#7C3AED", darkPrimary: "#A78BFA", hover: "#6D28D9", soft: "#EDE9FE" },
  { id: "slate", nameAr: "رمادي أنيق", nameEn: "Modern Slate", primary: "#475569", darkPrimary: "#94A3B8", hover: "#334155", soft: "#E2E8F0" }
];

const SWATCH_COLORS = [
  "#4F46E5", "#2563EB", "#0284C7", "#0891B2", "#0D9488", "#059669",
  "#16A34A", "#65A30D", "#D97706", "#EA580C", "#DC2626", "#E11D48",
  "#DB2777", "#C026D3", "#9333EA", "#7C3AED", "#475569", "#78350F"
];

const BUILTIN_TASK_TYPES = [
  { id: "task", ar: "مهمة / واجب", en: "Task / Assignment" },
  { id: "quiz", ar: "كويز / اختبار قصير", en: "Quiz / Short Test" },
  { id: "exam", ar: "امتحان (شهري / نهائي)", en: "Exam (Midterm / Final)" },
  { id: "lecture", ar: "محاضرة / حصة", en: "Lecture / Class" },
  { id: "study", ar: "مذاكرة / مراجعة", en: "Study / Review" },
  { id: "project", ar: "مشروع", en: "Project" },
  { id: "presentation", ar: "عرض تقديمي", en: "Presentation" },
  { id: "meeting", ar: "اجتماع", en: "Meeting" },
  { id: "work", ar: "مهمة عمل", en: "Work Task" },
  { id: "deadline", ar: "موعد تسليم نهائي", en: "Deadline" },
  { id: "call", ar: "مكالمة / تواصل", en: "Call / Follow-up" },
  { id: "personal", ar: "شخصي / مشوار", en: "Personal / Errand" },
  { id: "health", ar: "صحة / رياضة", en: "Health / Workout" },
  { id: "habit", ar: "عادة يومية", en: "Daily Habit" },
  { id: "reminder", ar: "تذكير عام", en: "General Reminder" }
];

const COUNTRIES = [
  { code: "EG", nameAr: "مصر", nameEn: "Egypt", flag: "🇪🇬" },
  { code: "SA", nameAr: "السعودية", nameEn: "Saudi Arabia", flag: "🇸🇦" },
  { code: "AE", nameAr: "الإمارات", nameEn: "UAE", flag: "🇦🇪" },
  { code: "KW", nameAr: "الكويت", nameEn: "Kuwait", flag: "🇰🇼" },
  { code: "QA", nameAr: "قطر", nameEn: "Qatar", flag: "🇶🇦" },
  { code: "JO", nameAr: "الأردن", nameEn: "Jordan", flag: "🇯🇴" },
  { code: "MA", nameAr: "المغرب", nameEn: "Morocco", flag: "🇲🇦" },
  { code: "OTHER", nameAr: "دولة أخرى", nameEn: "Other", flag: "🌍" }
];

function getSchoolStagesForCountry(countryCode) {
  const isEnglish = getPreferredLang() === "en";
  const label = (nameAr, nameEn) => isEnglish ? nameEn : nameAr;
  if (countryCode === "SA") {
    return [
      { id: "primary", label: label("المرحلة الابتدائية (الصف 1 - 6)", "Primary School (Grades 1–6)") },
      { id: "intermediate", label: label("المرحلة المتوسطة (الصف 1 - 3)", "Middle School (Grades 1–3)") },
      { id: "high_tracks", label: label("المرحلة الثانوية (نظام المسارات)", "High School (Track System)") }
    ];
  }
  if (countryCode === "AE") {
    return [
      { id: "primary", label: label("الحلقة الأولى (الصف 1 - 4)", "Cycle 1 (Grades 1–4)") },
      { id: "intermediate", label: label("الحلقة الثانية (الصف 5 - 8)", "Cycle 2 (Grades 5–8)") },
      { id: "high_tracks", label: label("الحلقة الثالثة - الثانوي (الصف 9 - 12)", "Cycle 3 / High School (Grades 9–12)") }
    ];
  }
  return [
    { id: "primary", label: label("المرحلة الابتدائية", "Primary School") },
    { id: "intermediate", label: label("المرحلة الإعدادية / المتوسطة", "Middle School") },
    { id: "high_tracks", label: label("المرحلة الثانوية", "High School") }
  ];
}

const UNI_MAJORS = [
  { id: "engineering", labelAr: "الهندسة والعمارة", labelEn: "Engineering & Architecture", icon: "compass" },
  { id: "medical", labelAr: "الطب والصيدلة والعلوم الصحية", labelEn: "Medicine, Pharmacy & Health Sciences", icon: "heart-pulse" },
  { id: "cs", labelAr: "الحاسبات والذكاء الاصطناعي", labelEn: "Computing & Artificial Intelligence", icon: "cpu" },
  { id: "commerce", labelAr: "التجارة والاقتصاد والإدارة", labelEn: "Business, Economics & Management", icon: "briefcase" },
  { id: "arts", labelAr: "الآداب والحقوق واللغات", labelEn: "Arts, Law & Languages", icon: "book-open" },
  { id: "general_uni", labelAr: "تخصص جامعي آخر", labelEn: "Other University Major", icon: "graduation-cap" }
];

function generateOnboardingCategories(roleTrack, subTrack) {
  if (roleTrack === "school") {
    if (subTrack === "primary") {
      return [
        { id: "cat_ar", nameAr: "اللغة العربية", nameEn: "Arabic", color: "#0D9488" },
        { id: "cat_math", nameAr: "الرياضيات", nameEn: "Mathematics", color: "#4F46E5" },
        { id: "cat_sci", nameAr: "العلوم", nameEn: "Science", color: "#0284C7" },
        { id: "cat_en", nameAr: "اللغة الإنجليزية", nameEn: "English", color: "#D97706" },
        { id: "cat_soc", nameAr: "الدراسات والنشاط", nameEn: "Social Studies", color: "#7C3AED" }
      ];
    }
    if (subTrack === "intermediate") {
      return [
        { id: "cat_math", nameAr: "الرياضيات", nameEn: "Mathematics", color: "#4F46E5" },
        { id: "cat_sci", nameAr: "العلوم", nameEn: "Science", color: "#0284C7" },
        { id: "cat_ar", nameAr: "اللغة العربية", nameEn: "Arabic", color: "#0D9488" },
        { id: "cat_en", nameAr: "اللغة الإنجليزية", nameEn: "English", color: "#D97706" },
        { id: "cat_soc", nameAr: "الدراسات الاجتماعية", nameEn: "Social Studies", color: "#7C3AED" }
      ];
    }
    return [
      { id: "cat_phys", nameAr: "الفيزياء", nameEn: "Physics", color: "#0284C7" },
      { id: "cat_chem", nameAr: "الكيمياء", nameEn: "Chemistry", color: "#059669" },
      { id: "cat_math", nameAr: "الرياضيات", nameEn: "Mathematics", color: "#4F46E5" },
      { id: "cat_bio", nameAr: "الأحياء", nameEn: "Biology", color: "#10B981" },
      { id: "cat_ar", nameAr: "اللغة العربية", nameEn: "Arabic", color: "#D97706" },
      { id: "cat_en", nameAr: "اللغة الإنجليزية", nameEn: "English", color: "#E11D48" }
    ];
  }

  if (roleTrack === "university") {
    if (subTrack === "medical") {
      return [
        { id: "cat_anat", nameAr: "التشريح والأنسجة", nameEn: "Anatomy & Histology", color: "#E11D48" },
        { id: "cat_physio", nameAr: "الفسيولوجيا", nameEn: "Physiology", color: "#0284C7" },
        { id: "cat_biochem", nameAr: "الكيمياء الحيوية", nameEn: "Biochemistry", color: "#059669" },
        { id: "cat_path", nameAr: "الباثولوجي والأدوية", nameEn: "Pathology & Pharma", color: "#7C3AED" },
        { id: "cat_clin", nameAr: "التدريب السريري", nameEn: "Clinical Rounds", color: "#D97706" }
      ];
    }
    if (subTrack === "cs") {
      return [
        { id: "cat_ds", nameAr: "هياكل البيانات والخوارزميات", nameEn: "Data Structures & Algorithms", color: "#4F46E5" },
        { id: "cat_prog", nameAr: "البرمجة وتطوير التطبيقات", nameEn: "Programming & Dev", color: "#0284C7" },
        { id: "cat_db", nameAr: "قواعد البيانات والشبكات", nameEn: "Databases & Networks", color: "#0D9488" },
        { id: "cat_ai", nameAr: "الذكاء الاصطناعي", nameEn: "Artificial Intelligence", color: "#7C3AED" },
        { id: "cat_proj", nameAr: "مشاريع التخرج والعملي", nameEn: "Labs & Projects", color: "#D97706" }
      ];
    }
    if (subTrack === "engineering") {
      return [
        { id: "cat_math", nameAr: "الرياضيات الهندسية", nameEn: "Engineering Math", color: "#4F46E5" },
        { id: "cat_core", nameAr: "المواد التخصصية", nameEn: "Core Engineering", color: "#0284C7" },
        { id: "cat_labs", nameAr: "المعامل والتطبيقات", nameEn: "Labs & Design", color: "#0D9488" },
        { id: "cat_proj", nameAr: "المشاريع والتسليمات", nameEn: "Projects & Sheets", color: "#D97706" }
      ];
    }
    if (subTrack === "commerce") {
      return [
        { id: "cat_acc", nameAr: "المحاسبة والمالية", nameEn: "Accounting & Finance", color: "#0D9488" },
        { id: "cat_econ", nameAr: "الاقتصاد والإحصاء", nameEn: "Economics & Stats", color: "#4F46E5" },
        { id: "cat_mgmt", nameAr: "الإدارة والتسويق", nameEn: "Management & Marketing", color: "#D97706" },
        { id: "cat_lang", nameAr: "المهارات واللغات", nameEn: "Business Skills", color: "#7C3AED" }
      ];
    }
    if (subTrack === "arts") {
      return [
        { id: "cat_major", nameAr: "مواد التخصص الأساسية", nameEn: "Core Subjects", color: "#7C3AED" },
        { id: "cat_lang", nameAr: "اللغات والترجمة", nameEn: "Languages & Literature", color: "#0284C7" },
        { id: "cat_research", nameAr: "الأبحاث والمقالات", nameEn: "Research & Essays", color: "#0D9488" },
        { id: "cat_reading", nameAr: "القراءات والمراجعة", nameEn: "Readings & Review", color: "#D97706" }
      ];
    }
    return [
      { id: "cat_lectures", nameAr: "المحاضرات والمذاكرة", nameEn: "Lectures & Study", color: "#4F46E5" },
      { id: "cat_exams", nameAr: "الاختبارات والكويزات", nameEn: "Exams & Quizzes", color: "#E11D48" },
      { id: "cat_assign", nameAr: "الأبحاث والتسليمات", nameEn: "Assignments", color: "#0D9488" },
      { id: "cat_skills", nameAr: "التطوير الشخصي", nameEn: "Personal Skills", color: "#D97706" }
    ];
  }

  if (roleTrack === "work") {
    return [
      { id: "cat_meetings", nameAr: "الاجتماعات والتنسيق", nameEn: "Meetings & Sync", color: "#4F46E5" },
      { id: "cat_deliver", nameAr: "تسليمات المشاريع", nameEn: "Project Deliverables", color: "#0D9488" },
      { id: "cat_clients", nameAr: "متابعة العملاء", nameEn: "Client Follow-ups", color: "#0284C7" },
      { id: "cat_ops", nameAr: "المهام الإدارية اليومية", nameEn: "Daily Operations", color: "#D97706" },
      { id: "cat_growth", nameAr: "تطوير المهارات", nameEn: "Skill Growth", color: "#7C3AED" }
    ];
  }

  return [
    { id: "cat_daily", nameAr: "أهداف اليوم", nameEn: "Daily Goals", color: "#4F46E5" },
    { id: "cat_habits", nameAr: "العادات والصحة", nameEn: "Habits & Health", color: "#0D9488" },
    { id: "cat_learn", nameAr: "القراءة والتعلم", nameEn: "Reading & Learning", color: "#0284C7" },
    { id: "cat_family", nameAr: "الأسرة والالتزامات", nameEn: "Family & Errands", color: "#D97706" }
  ];
}

const DICT = {
  ar: {
    appName: "ميقات",
    heroTitle: "مساحتك الذكية لإدارة الوقت، الدراسة، والحياة اليومية.",
    heroSub: "نظّم يومك، دراستك، وأعمالك في مكان واحد مريح للعين، مع تقويم تفاعلي ومؤقت تركيز واستيراد ذكي للمواعيد.",
    feat1Title: "تجربة مخصصة لكل فئة",
    feat1Desc: "سواء كنت طالب مدرسة أو جامعة أو موظفاً أو تنظم يومك، يتكيف ميقات مع احتياجاتك فوراً.",
    feat2Title: "استيراد ذكي للمواعيد ومؤقت تركيز",
    feat2Desc: "الصق رسالة أو جدول امتحانات ليقوم النظام بترتيبه تلقائياً مع تنبيهات صوتية دقيقة.",
    authSub: "سجّل دخولك للوصول إلى مساحتك",
    loginTab: "تسجيل الدخول",
    registerTab: "إنشاء حساب",
    phoneLabel: "رقم الهاتف",
    passLabel: "كلمة المرور",
    nameLabel: "الاسم الكامل",
    forgotPass: "نسيت كلمة المرور؟",
    loginBtn: "دخول إلى ميقات",
    registerBtn: "إنشاء حسابي والمتابعة",
    needHelp: "تحتاج مساعدة في الدخول؟",
    contactSupport: "الدعم الفني",
    navDashboard: "لوحة القيادة",
    navCalendar: "التقويم",
    navTasks: "المهام والمواعيد",
    navFocus: "مؤقت التركيز",
    navCategories: "التصنيفات والمواد",
    navProfile: "حسابي والإعدادات",
    navSettings: "الإعدادات",
    navAdmin: "الإشراف العام",
    logoutBtn: "تسجيل الخروج",
    addTaskBtn: "إضافة موعد",
    customizeUiBtn: "تخصيص الواجهة",
    backToAdminBtn: "العودة لحساب المشرف",
    kpiToday: "مواعيد اليوم",
    kpiQuizzes: "مهام واختبارات هامة",
    kpiQuizzesSub: "تحتاج استعداداً ومتابعة",
    kpiCompletion: "معدل الإنجاز",
    kpiFocus: "دقائق التركيز",
    kpiFocusSub: "إجمالي الجلسات المسجلة",
    upcomingAgenda: "جدولك القادم (اليوم، غداً، هذا الأسبوع)",
    filterAll: "الكل",
    filterToday: "اليوم",
    filterTomorrow: "غداً",
    filterWeek: "الأسبوع",
    tasksActive: "النشطة",
    tasksDone: "المنجزة / المتخطاة",
    quickFocusTitle: "مؤقت التركيز السريع",
    openStudio: "الاستوديو",
    start: "ابدأ",
    catBreakdown: "توزيع المهام حسب التصنيف",
    todayBtn: "اليوم",
    newEventBtn: "موعد جديد",
    focusStudioTitle: "مؤقت التركيز وساعة حساب الوقت",
    pomoMode: "مؤقت تنازلي",
    stopwatchMode: "ساعة تصاعدية",
    selectTaskForFocus: "التصنيف أو المهمة الحالية:",
    mins: "دقيقة",
    minsBreak: "دقائق راحة",
    startFocus: "بدء الجلسة",
    pause: "إيقاف مؤقت",
    logSessionBtn: "حفظ الدقائق",
    quickAlarmTitle: "منبه تنبيه سريع",
    testSound: "تجربة النغمة",
    setAlarmBtn: "ضبط المنبه",
    focusLogsTitle: "سجل جلسات التركيز",
    addCategoryTitle: "إضافة / تعديل تصنيف أو مادة",
    catNameAr: "اسم التصنيف بالعربية",
    catNameEn: "اسم التصنيف بالإنجليزية",
    catColor: "لون التمييز",
    saveCatBtn: "حفظ التصنيف",
    existingCatsTitle: "التصنيفات النشطة (اضغط للتعديل)",
    customTypesTitle: "الأنواع المخصصة للمواعيد",
    profileInfoTitle: "البيانات الشخصية وتفضيلات العمل",
    displayNameLabel: "الاسم المعروض",
    defaultFocusLenLabel: "مدة جلسة التركيز الافتراضية (دقيقة)",
    personalGoalLabel: "هدفي الرئيسي هذا الأسبوع",
    saveProfileBtn: "حفظ التعديلات",
    appearanceTitle: "المظهر المريح للعين، اللغة، والألوان",
    languageSettingLabel: "لغة الواجهة",
    themeModeLabel: "وضع القراءة والإضاءة",
    accentThemeLabel: "لون الهوية المفضل",
    customAccentLabel: "أو اختر لوناً مخصصاً:",
    securityTitle: "أمان الحساب وكلمة المرور",
    oldPassLabel: "كلمة المرور الحالية",
    newPassLabel: "كلمة المرور الجديدة",
    updatePassBtn: "تحديث كلمة المرور",
    myActivityTitle: "سجل النشاط والتنبيهات",
    replayTourBtn: "إعادة الجولة التعريفية",
    modalTaskHeading: "إضافة موعد / مهمة",
    cancelBtn: "إلغاء",
    saveTaskBtn: "حفظ الموعد",
    forgotTitle: "استعادة كلمة المرور",
    forgotDesc: "لحماية خصوصية حسابك، يمكنك طلب إعادة تعيين كلمة المرور مباشرة عبر فريق الدعم.",
    whatsappSupportBtn: "مراسلة الدعم عبر واتساب",
    closeBtn: "إغلاق",
    adminTotalClients: "إجمالي المستخدمين",
    adminTotalTasks: "إجمالي المهام",
    adminTotalFocus: "دقائق التركيز",
    adminClientsDir: "دليل المستخدمين",
    refreshBtn: "تحديث",
    adminInspectorTitle: "معاينة وتعديل المستخدم"
  },
  en: {
    appName: "MIQAT",
    heroTitle: "Your smart workspace for time, study, and daily life.",
    heroSub: "Organize your day, studies, and projects in an eye-comfortable interface with smart schedule import and focus timers.",
    feat1Title: "Tailored for Every Path",
    feat1Desc: "Whether you're a school student, university student, professional, or organizing daily life, MIQAT adapts to you.",
    feat2Title: "Smart AI Import & Focus Studio",
    feat2Desc: "Paste any schedule text or WhatsApp message to extract dates and times automatically.",
    authSub: "Sign in to access your workspace",
    loginTab: "Sign In",
    registerTab: "Create Account",
    phoneLabel: "Phone Number",
    passLabel: "Password",
    nameLabel: "Full Name",
    forgotPass: "Forgot password?",
    loginBtn: "Enter MIQAT",
    registerBtn: "Create Account & Continue",
    needHelp: "Need help signing in?",
    contactSupport: "Support",
    navDashboard: "Dashboard",
    navCalendar: "Calendar",
    navTasks: "Tasks & Events",
    navFocus: "Focus Timer",
    navCategories: "Categories",
    navProfile: "Account & Settings",
    navSettings: "Settings",
    navAdmin: "Supervision",
    logoutBtn: "Sign Out",
    addTaskBtn: "Add Event",
    customizeUiBtn: "Customize UI",
    backToAdminBtn: "Back to Admin",
    kpiToday: "Today's Events",
    kpiQuizzes: "Important & Exams",
    kpiQuizzesSub: "Require active prep",
    kpiCompletion: "Completion Rate",
    kpiFocus: "Focus Minutes",
    kpiFocusSub: "Total logged sessions",
    upcomingAgenda: "Upcoming Schedule (Today, Tomorrow & Week)",
    filterAll: "All",
    filterToday: "Today",
    filterTomorrow: "Tomorrow",
    filterWeek: "Week",
    tasksActive: "Active",
    tasksDone: "Done / Skipped",
    quickFocusTitle: "Quick Focus Timer",
    openStudio: "Open Studio",
    start: "Start",
    catBreakdown: "Workload by Category",
    todayBtn: "Today",
    newEventBtn: "New Event",
    focusStudioTitle: "Focus Timer & Stopwatch",
    pomoMode: "Countdown",
    stopwatchMode: "Stopwatch",
    selectTaskForFocus: "Current category or task:",
    mins: "mins",
    minsBreak: "mins break",
    startFocus: "Start Session",
    pause: "Pause",
    logSessionBtn: "Log Minutes",
    quickAlarmTitle: "Quick Alert Alarm",
    testSound: "Test Chime",
    setAlarmBtn: "Set Alarm",
    focusLogsTitle: "Focus Session History",
    addCategoryTitle: "Add / Edit Category",
    catNameAr: "Category Name (Arabic)",
    catNameEn: "Category Name (English)",
    catColor: "Accent Color",
    saveCatBtn: "Save Category",
    existingCatsTitle: "Active Categories (Click to Edit)",
    customTypesTitle: "Custom Event Types",
    profileInfoTitle: "Personal Profile & Preferences",
    displayNameLabel: "Display Name",
    defaultFocusLenLabel: "Default Focus Duration (mins)",
    personalGoalLabel: "Primary Weekly Goal",
    saveProfileBtn: "Save Changes",
    appearanceTitle: "Eye-Comfortable Themes, Language & Colors",
    languageSettingLabel: "Interface Language",
    themeModeLabel: "Reading & Light Mode",
    accentThemeLabel: "System Accent Color",
    customAccentLabel: "Or pick a custom color:",
    securityTitle: "Account Security & Password",
    oldPassLabel: "Current Password",
    newPassLabel: "New Password",
    updatePassBtn: "Update Password",
    myActivityTitle: "Activity & Alerts History",
    replayTourBtn: "Replay Guided Tour",
    modalTaskHeading: "Add Event / Task",
    cancelBtn: "Cancel",
    saveTaskBtn: "Save Event",
    forgotTitle: "Password Recovery",
    forgotDesc: "To protect your privacy, password resets are handled directly via Support.",
    whatsappSupportBtn: "Message Support on WhatsApp",
    closeBtn: "Close",
    adminTotalClients: "Total Users",
    adminTotalTasks: "Total Tasks",
    adminTotalFocus: "Focus Minutes",
    adminClientsDir: "Users Directory",
    refreshBtn: "Refresh",
    adminInspectorTitle: "Inspect & Edit User"
  }
};

const UI_TRANSLATIONS_EN = {
  "ميقات": "MIQAT",
  "ميقات — تنظيم الوقت والإنتاجية": "MIQAT — Time & Productivity",
  "ميقات — تسجيل الدخول": "MIQAT — Sign In",
  "ميقات — إعداد مساحتك الشخصية": "MIQAT — Set Up Your Workspace",
  "ميقات — الإعداد الأولي": "MIQAT — Initial Setup",
  "تنبيه: انتهى الموعد النهائي": "Warning: Deadline passed",
  "تخطي المهمة": "Skip task",
  "عرض المهام": "Tasks view",
  "جاري التحديث...": "Updating...",
  "جاري التحقق من البيانات...": "Checking your information...",
  "جاري تجهيز مساحتك...": "Preparing your workspace...",
  "🔇 إطفاء أي صوت ومنبه": "🔇 Mute all sounds and alarms",
  "الدليل التفصيلي": "Detailed Guide",
  "من نحن": "About Us",
  "تثبيت التطبيق على الجهاز": "Install the App",
  "وضع الإشراف المباشر": "Live Supervision Mode",
  "وضع تخصيص الواجهة — اسحب الأقسام أو حرّكها وأخفِ ما تشاء": "Layout editor — drag sections to reorder or hide them",
  "تبديل شكل البطاقات": "Toggle Card Layout",
  "استعادة الافتراضي": "Restore Defaults",
  "حفظ التخطيط": "Save Layout",
  "إلغاء": "Cancel",
  "شريط الترحيب والهدف اليومي": "Welcome & Daily Goal",
  "إنجاز اليوم": "Today's Progress",
  "مؤقت التركيز والراحة الذكية": "Focus Timer & Smart Breaks",
  "الراحة الذكية وحماية العين": "Smart Breaks & Eye Care",
  "تعديل": "Edit",
  "قصيرة:": "Short:",
  "رئيسية:": "Long:",
  "إيقاف مؤقت": "Pause",
  "إعادة ضبط المؤقت": "Reset timer",
  "اختيار اللون": "Choose color",
  "استراحة الآن": "Take a Break",
  "بطاقات الإحصائيات السريعة": "Quick Stats",
  "جدولك القادم": "Upcoming Schedule",
  "توزيع المهام حسب التصنيف": "Tasks by Category",
  "قائمة المهام": "Task List",
  "جاهز للبدء": "Ready",
  "🔔 نغمة ميقات الكلاسيكية": "🔔 MIQAT Classic Chime",
  "🌅 فجر هادئ (متصاعد)": "🌅 Gentle Dawn",
  "⏰ جرس تنبيه واضح": "⏰ Clear Alarm Bell",
  "⚡ نبض رقمي حديث": "⚡ Modern Digital Pulse",
  "🎵 أجراس راحة هادئة": "🎵 Gentle Zen Bells",
  "إعدادات الراحة الذكية، الأصوات، والوضع الصارم": "Smart Break, Sound & Strict Mode Settings",
  "مجمّعة بالكامل داخل الإعدادات لسهولة الضبط": "All controls are grouped in Settings for easy access",
  "فتح إعدادات التنبيهات والوضع الصارم": "Open Break & Strict Mode Settings",
  "إضافة تصنيف أو مادة جديدة": "Add a Category",
  "إضافة": "Add",
  "المظهر والألوان": "Appearance & Colors",
  "تخصيص الواجهة": "Customize Layout",
  "الحساب والبيانات": "Account & Data",
  "التنبيهات والوضع الصارم": "Alerts & Strict Mode",
  "الأمان والنشاط": "Security & Activity",
  "نهاري هادئ": "Soft Light",
  "متوسط دافئ": "Warm Dim",
  "داكن مريح": "Soft Dark",
  "العربية": "Arabic",
  "تخصيص واجهة لوحة القيادة مباشرة": "Customize the Dashboard Layout",
  "افتح محرر التخطيط المباشر على لوحة القيادة نفسها لتسحب الأقسام والبطاقات وتنقلها يميناً ويساراً أو للأعلى وللأسفل وتتحكم في إظهارها وإخفائها بحرية.": "Open the live dashboard editor to drag, reorder, show, or hide sections and cards.",
  "فتح محرر الواجهة المباشر": "Open Live Layout Editor",
  "استعادة الترتيب الافتراضي": "Restore Default Layout",
  "نمط عرض المواعيد والجولة التعريفية": "Schedule Layout & Guided Tour",
  "بطاقات مربعة": "Grid Cards",
  "صفوف أفقية": "Horizontal List",
  "تغييرات غير محفوظة": "Unsaved Changes",
  "إعادة ضبط المسار والتصنيفات": "Reset Track & Categories",
  "الأصوات، نغمات المنبه، وإشعارات المتصفح": "Sounds, Alarm Tones & Browser Notifications",
  "🔊 تفعيل أصوات المنبهات والراحات": "🔊 Enable Alarm and Break Sounds",
  "تجربة النغمة": "Preview Tone",
  "تفعيل إشعارات المتصفح": "Enable Browser Notifications",
  "الراحات الذكية وحماية العين والوضع الصارم": "Smart Breaks, Eye Care & Strict Mode",
  "تفعيل التنبيه التلقائي": "Enable Automatic Break Alerts",
  "تجربة استراحة الآن": "Preview a Break",
  "الاستراحة القصيرة القادمة": "Next Short Break",
  "الاستراحة الرئيسية القادمة": "Next Long Break",
  "استراحات اليوم / النشاط": "Today's Breaks / Activity",
  "استراحة قصيرة كل (دقيقة)": "Short break every (minutes)",
  "مدة القصيرة (ثانية)": "Short break duration (seconds)",
  "استراحة طويلة كل (دقيقة)": "Long break every (minutes)",
  "مدة الطويلة (دقيقة)": "Long break duration (minutes)",
  "الحد اليومي (ساعات)": "Daily Limit (hours)",
  "🔒 الوضع الصارم (منع تخطي أو تأجيل الاستراحة حتى ينتهي العد التنازلي)": "🔒 Strict mode (breaks cannot be skipped or postponed)",
  "اختر أي مستخدم من القائمة لمعاينة بياناته وتعديلها.": "Select a user to review and edit their information.",
  "إضافة موعد / مهمة": "Add Event / Task",
  "اختر طريقة إضافة الموعد المناسبة لك:": "Choose how you would like to add an event:",
  "الإضافة اليدوية": "Add Manually",
  "أدخل العنوان، التصنيف، التاريخ، والوقت بنفسك": "Enter the title, category, date, and time yourself",
  "الاستيراد الذكي عبر AI": "Smart AI Import",
  "الصق نصاً أو رسالة واتساب لاستخراج المواعيد تلقائياً": "Paste text or a WhatsApp message to extract events",
  "تغيير طريقة الإضافة": "Change Entry Method",
  "عنوان الموعد أو المهمة": "Event or Task Title",
  "التصنيف / المادة": "Category / Subject",
  "+ تعديل التصنيفات": "+ Edit Categories",
  "نوع الموعد": "Event Type",
  "اكتب النوع المخصص:": "Enter a custom type:",
  "حفظ بالقائمة": "Save to List",
  "التاريخ": "Date",
  "اليوم": "Today",
  "غداً": "Tomorrow",
  "بعد غد": "The Day After Tomorrow",
  "وقت التنبيه": "Alert Time",
  "10:30 ص": "10:30 AM",
  "9 ص": "9 AM",
  "12 م": "12 PM",
  "4 م": "4 PM",
  "8 م": "8 PM",
  "تفعيل التنبيه": "Enable Alert",
  "في الموعد بالضبط": "At the Event Time",
  "قبل بـ 15 دقيقة": "15 Minutes Before",
  "قبل بـ 30 دقيقة": "30 Minutes Before",
  "قبل بساعة": "1 Hour Before",
  "المدة المقدرة (دقيقة)": "Estimated Duration (minutes)",
  "الأولوية": "Priority",
  "عاجل جداً": "Urgent",
  "مرتفعة": "High",
  "متوسطة": "Medium",
  "عادية": "Normal",
  "لون البطاقة المميز": "Card Accent Color",
  "لون التصنيف": "Category Color",
  "ملاحظات وتفاصيل": "Notes & Details",
  "حفظ الموعد": "Save Event",
  "الصق نصاً (رسالة واتساب، جدول امتحانات، أو قائمة مهام):": "Paste text (WhatsApp message, exam schedule, or task list):",
  "استخراج وتصنيف المواعيد تلقائياً": "Extract and Categorize Events",
  "ملف JSON": "JSON File",
  "المواعيد المستخرجة (0):": "Extracted Events (0):",
  "إضافة الكل للجدول": "Add All to Schedule",
  "خيارات متقدمة (تصدير نسخة أو نسخ برومبت AI خارجي)": "Advanced Options (Export or Copy an AI Prompt)",
  "نسخ برومبت للـ AI الخارجي": "Copy Prompt for External AI",
  "تصدير جدولي (JSON)": "Export Schedule (JSON)",
  "دليل ميقات التفاعلي — تعرف على كل شيء بالتفصيل": "MIQAT Interactive Guide",
  "لوحة القيادة والتخصيص": "Dashboard & Customization",
  "المواعيد والذكاء الاصطناعي": "Events & AI",
  "التركيز والمنبهات": "Focus & Alarms",
  "التصنيفات والألوان": "Categories & Colors",
  "الأوضاع والإعدادات": "Themes & Settings",
  "بدء الجولة السريعة على الشاشة": "Start the Quick Tour",
  "فهمت، إغلاق": "Got It, Close",
  "تخطي الجولة": "Skip Tour",
  "السابق": "Previous",
  "التالي": "Next",
  "تنبيه ميقات": "MIQAT Alert",
  "موعد منبه": "Alarm Event",
  "غفوة 5 دقائق": "Snooze 5 Minutes",
  "إيقاف المنبه": "Stop Alarm",
  "استراحة للعين والتركيز": "Eye & Focus Break",
  "وقت الاستراحة القصيرة": "Short Break Time",
  "🔒 الوضع الصارم مفعّل — أرح عينيك (اضغط 5 مرات للطوارئ: 0/5)": "🔒 Strict mode is active — rest your eyes (tap 5 times for emergency: 0/5)",
  "تأجيل 3 دقائق": "Snooze 3 Minutes",
  "تخطي": "Skip",
  "تفعيل تجربة التنبيهات والشاشة الكاملة": "Enable Notifications & Fullscreen",
  "للحصول على تجربة": "For the full",
  "الكاملة على المتصفح أو تطبيق كروم المثبّت، اسمح لميقات بالأذونات التالية:": "experience in your browser or installed Chrome app, allow MIQAT the following permissions:",
  "إشعارات النظام لتنبيهك بالمواعيد والراحات حتى في الخلفية": "System notifications for events and breaks, even in the background",
  "الدخول في وضع ملء الشاشة تلقائياً عند حلول وقت الراحة": "Automatically enter full screen when break time begins",
  "تشغيل أصوات المنبهات والنغمات مباشرة دون حظر من المتصفح": "Play alarm sounds without browser restrictions",
  "لاحقاً": "Later",
  "موافقة وتفعيل الآن": "Allow & Enable Now",
  "تثبيت ميقات كتطبيق على جهازك": "Install MIQAT on Your Device",
  "💻 على الكمبيوتر (Windows - Chrome / Edge):": "💻 On Desktop (Windows — Chrome / Edge):",
  "اضغط على أيقونة": "Select the",
  "التثبيت (Install)": "Install",
  "الموجودة في أقصى يمين/يسار شريط العنوان بالأعلى، أو من قائمة المتصفح (⋮) اختر": "button in the address bar, or choose",
  "تثبيت ميقات (Install app)": "Install app",
  "ليصبح برنامجاً مستقلاً على سطح المكتب.": "to add MIQAT as a standalone desktop app.",
  "📱 على الهاتف (Android / iPhone):": "📱 On Mobile (Android / iPhone):",
  "في أندرويد (Chrome): القائمة (⋮) ←": "Android (Chrome): Menu (⋮) →",
  "تثبيت التطبيق": "Install app",
  "في آيفون (Safari): زر المشاركة (Share) ←": "iPhone (Safari): Share button →",
  "إضافة إلى الشاشة الرئيسية": "Add to Home Screen",
  "حسناً": "OK",
  "من نحن — عن منصة ميقات (MIQAT)": "About MIQAT",
  "ميقات | MIQAT": "MIQAT",
  "مساعدك الذكي لتنظيم الوقت والمواعيد والمذاكرة والعمل، مع استيراد الجداول بالذكاء الاصطناعي، مؤقت التركيز، حماية العين والراحات الذكية، والمنبهات التفاعلية.": "Your smart assistant for time, events, study, and work, with AI schedule import, focus timers, eye-care breaks, and interactive alarms.",
  "تصميم وتطوير المنصة": "Designed & Developed By",
  "يحيى وائل (Yahia Wael)": "Yahia Wael",
  "صُمم موقع وتطبيق ميقات ليكون رفيقك اليومي البسيط والقوي في نفس الوقت — سواء كنت طالباً أو موظفاً أو صاحب عمل حر.": "MIQAT is designed to be your simple yet powerful daily companion — whether you are a student, employee, or freelancer.",
  "عندك فكرة، اقتراح، أو محتاج دعم فني؟": "Have an idea, suggestion, or need technical support?",
  "يسعدني تواصلك المباشر لأي فكرة تطوير أو مساعدة على الرقم:": "Contact me directly with ideas or for help:",
  "تواصل واتساب": "WhatsApp",
  "اتصال مباشر": "Call",
  "نسخ الرقم": "Copy Number",
  "إغلاق": "Close",
  "جاري التحقق من بيانات الدخول...": "Verifying your sign-in...",
  "جاري إنشاء حسابك الجديد...": "Creating your account...",
  "تم التأكيد! جاري فتح مساحتك...": "Verified! Opening your workspace...",
  "بيانات الدخول غير صحيحة": "Invalid sign-in details",
  "تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى": "Could not connect to the server. Please try again.",
  "تعذر الاتصال بالخادم": "Could not connect to the server",
  "تعذر حفظ الإعدادات": "Could not save your settings",
  "حدث خطأ أثناء الاتصال بالخادم": "A network error occurred",
  "يجب الإبقاء على تصنيف واحد على الأقل": "At least one category is required",
  "أهلاً بك! لنجهّز مساحتك في 3 خطوات": "Welcome! Set up your workspace in 3 steps",
  "اختر دولتك": "Choose Your Country",
  "1. الدولة": "1. Country",
  "2. الفئة والمسار": "2. Track",
  "3. التصنيفات والمواد": "3. Categories",
  "يساعدنا هذا في ضبط النظام الدراسي والتوقيت المناسب لك.": "This helps us configure your school system and time zone.",
  "مصر": "Egypt",
  "السعودية": "Saudi Arabia",
  "الإمارات": "United Arab Emirates",
  "الكويت": "Kuwait",
  "قطر": "Qatar",
  "الأردن": "Jordan",
  "المغرب": "Morocco",
  "دولة أخرى": "Other Country",
  "ما هو مجالك أو صفتك الحالية؟": "Which best describes you?",
  "سنقوم بتجهيز التصنيفات والمواد المناسبة لك تلقائياً.": "We will prepare suitable categories for you.",
  "طالب مدرسة": "School Student",
  "ابتدائي / إعدادي / ثانوي": "Primary / Middle / High School",
  "طالب جامعي": "University Student",
  "حسب الكلية والتخصص": "Based on your faculty and major",
  "موظف / عمل حر": "Employee / Freelancer",
  "مشاريع واجتماعات": "Projects and Meetings",
  "تنظيم يومي عام": "Personal Planning",
  "أهداف وعادات شخصية": "Personal Goals and Habits",
  "اختر المرحلة / الصف الدراسي:": "Choose Your School Stage:",
  "اختر الكلية أو التخصص:": "Choose Your Faculty or Major:",
  "المرحلة الابتدائية": "Primary School",
  "المرحلة الإعدادية / المتوسطة": "Middle School",
  "المرحلة الثانوية": "High School",
  "الحلقة الأولى (الصف 1 - 4)": "Cycle 1 (Grades 1–4)",
  "الحلقة الثانية (الصف 5 - 8)": "Cycle 2 (Grades 5–8)",
  "الحلقة الثالثة - الثانوي (الصف 9 - 12)": "Cycle 3 / High School (Grades 9–12)",
  "المرحلة الابتدائية (الصف 1 - 6)": "Primary School (Grades 1–6)",
  "المرحلة المتوسطة (الصف 1 - 3)": "Middle School (Grades 1–3)",
  "المرحلة الثانوية (نظام المسارات)": "High School (Track System)",
  "الهندسة والعمارة": "Engineering & Architecture",
  "الطب والصيدلة والعلوم الصحية": "Medicine, Pharmacy & Health Sciences",
  "الحاسبات والذكاء الاصطناعي": "Computing & Artificial Intelligence",
  "التجارة والاقتصاد والإدارة": "Business, Economics & Management",
  "الآداب والحقوق واللغات": "Arts, Law & Languages",
  "تخصص جامعي آخر": "Other University Major",
  "اختر المرحلة الدراسية:": "Choose Your School Stage:",
  "المرحلة الإعدادية / المتوسطة": "Middle School",
  "تصنيفاتك وموادك الجاهزة": "Your Ready-to-Use Categories",
  "يمكنك تعديل أي اسم أو لون أو إضافة تصنيفات جديدة الآن أو لاحقاً من الإعدادات.": "Edit names and colors, or add categories now or later in Settings.",
  "توليد التصنيفات": "Create Categories",
  "اعتماد التصنيفات وبدء الجولة": "Save Categories & Start the Tour",
  "أضف تصنيفاً أو مادة إضافية...": "Add another category or subject...",
  "ابحث عن مهمة أو تصنيف...": "Search tasks or categories...",
  "عنوان التنبيه...": "Alert title...",
  "أضف نوعاً مخصصاً...": "Add a custom type...",
  "اكتب هدفك هنا...": "Enter your goal...",
  "0 دقيقة": "0m",
  "ابحث بالاسم أو المعرّف...": "Search by name or ID...",
  "تصفية حسب التصنيف": "Filter by category",
  "تصفية حسب النوع": "Filter by type",
  "وقت المنبه": "Alarm time",
  "عنوان المنبه": "Alarm label",
  "صوت المنبه": "Alarm sound",
  "نوع مخصص جديد": "New custom type",
  "اختيار لون الواجهة": "Choose interface color",
  "تفعيل الأصوات": "Enable sounds",
  "ابحث عن مستخدم": "Search users",
  "تصنيف المهمة": "Task category",
  "وقت الموعد": "Event time",
  "وقت التذكير": "Reminder time",
  "اختر لون المهمة": "Choose task color",
  "اختر لون التصنيف": "Choose category color",
  "معاينة نص الطلب": "Prompt preview",
  "مثال: أحمد محمود": "Example: Ahmed Mahmoud",
  "هل تريد تفعيل أصوات المنبهات والتنبيهات؟": "Would you like to enable alarm and alert sounds?",
  "🔊 نعم، صوت + إشعارات": "🔊 Yes, sounds and notifications",
  "🔕 لا، إشعارات صامتة فقط": "🔕 No, silent notifications only",
  "٠١٠••••••••": "010XXXXXXXX",
  "مثال: مراجعة الدرس الثالث": "Example: Review lesson three",
  "مثال: تدريب عملي": "Example: Practical training",
  "أضف تفاصيل إضافية هنا...": "Add more details...",
  "مثال: الفيزياء": "Example: Physics",
  "إظهار / إخفاء القائمة": "Show / hide menu",
  "تعرف على كل شيء بالتفصيل": "Explore the complete guide",
  "من نحن | تواصل معنا": "About us | Contact us",
  "القائمة": "Menu",
  "النظام يعمل بنجاح": "System is running",
  "تحريك لأعلى": "Move up",
  "تحريك لأسفل": "Move down",
  "إظهار / إخفاء": "Show / hide",
  "اختر لوناً مخصصاً": "Choose a custom color",
  "الإنجليزية": "English",
  "تبديل العرض المربع / الأفقي": "Toggle grid / list layout",
  "تغيير الشهر": "Change month",
  "إتمام": "Complete",
  "بدء التركيز": "Start focus",
  "حذف": "Delete",
  "ابحث عن مهمة أو تصنيف": "Search tasks and categories",
  "لا توجد أنواع مخصصة بعد": "No custom types yet",
  "لا توجد مواعيد هنا": "No scheduled items here",
  "لا توجد حركات مسجلة": "No activity recorded",
  "لا توجد جلسات مسجلة بعد": "No focus sessions recorded yet",
  "-- جلسة تركيز عامة --": "-- General Focus Session --",
  "جلسة تركيز حرة": "General Focus Session",
  "جلسة تركيز جارية": "Focus session in progress",
  "جلسة التركيز قيد التشغيل...": "Focus session running...",
  "انتهى وقت الجلسة! أحسنت": "Session complete! Well done.",
  "تم تسجيل %d دقيقة في سجلك": "Logged %d minutes",
  "لا توجد مواعيد أو مهام": "No events or tasks",
  "لا توجد تصنيفات": "No categories",
  "لا توجد منبهات": "No alarms",
  "لا توجد جلسات": "No sessions",
  "تسجيل دخول ناجح": "Signed in successfully",
  "إتمام الإعداد الأولي": "Setup completed",
  "المستخدم غير موجود": "User not found",
  "تعديل من لوحة الإشراف العام": "Updated by the admin dashboard",
  "المتصفح لا يدعم إشعارات سطح المكتب": "This browser does not support desktop notifications",
  "تم تفعيل إشعارات المتصفح بنجاح!": "Browser notifications enabled",
  "يرجى السماح بالإشعارات من إعدادات المتصفح": "Allow notifications in your browser settings",
  "تعذر تفعيل إشعارات المتصفح": "Could not enable browser notifications",
  "تعذر التحديث": "Could not refresh",
  "خطأ أثناء جلب البيانات": "Could not fetch data",
  "عدت إلى حساب المشرف": "Returned to the admin account",
  "تصدير ملف الجدول": "Schedule exported",
  "تم تنزيل ملف الجدول": "Schedule downloaded",
  "تم نسخ الرقم: ": "Number copied: ",
  "رقم الدعم: ": "Support number: ",
  "أهلاً بك يا ": "Welcome, ",
  "! لنجهّز مساحتك في 3 خطوات": "! Set up your workspace in 3 steps",
  "غداً: ": "Tomorrow: ",
  " مواعيد": " events",
  " مكتمل": " complete",
  "تعديل تصنيف: ": "Edited category: ",
  "إضافة تصنيف: ": "Added category: ",
  "أحسنت! استراحة موفقة 👏": "Well done! Enjoy your break 👏",
  "تم تأجيل الاستراحة 3 دقائق": "Break postponed for 3 minutes",
  "🔇 تم إيقاف جميع الأصوات والمنبهات (اضغط مرة أخرى خلال 10 ثوانٍ لإعادة التحميل القسري عند الحاجة)": "🔇 All sounds and alarms stopped (press again within 10 seconds to force reload)",
  "إخفاء كلمة المرور": "Hide password",
  "إظهار كلمة المرور": "Show password",
  "القائمة الجانبية": "Sidebar",
  "بحث المستخدمين": "Search users",
  "المهام اليومية": "Daily Tasks",
  "العمل والمشاريع": "Work & Projects",
  "شخصي وصحة": "Personal & Health",
  "التعلم والتطوير": "Learning & Growth"
};

const UI_TRANSLATIONS_AR = Object.fromEntries(
  Object.entries(UI_TRANSLATIONS_EN).map(([arabic, english]) => [english, arabic])
);
UI_TRANSLATIONS_AR["Pause timer"] = "إيقاف مؤقت";
UI_TRANSLATIONS_AR["Reset timer"] = "إعادة ضبط المؤقت";
UI_TRANSLATIONS_AR["English"] = "الإنجليزية";
UI_TRANSLATIONS_AR["Notify"] = "التنبيهات";
UI_TRANSLATIONS_AR["Notifications"] = "التنبيهات";
UI_TRANSLATIONS_AR["0m"] = "0 دقيقة";

const I18N = DICT;
let uiTranslationObserver = null;

function translateUiText(value, lang) {
  const text = String(value ?? "");
  const targetLang = lang === "en" ? "en" : "ar";
  const dictionary = targetLang === "en" ? UI_TRANSLATIONS_EN : UI_TRANSLATIONS_AR;
  if (dictionary[text]) return dictionary[text];
  if (targetLang === "en") {
    const colorLabel = text.match(/^اختيار اللون (#[0-9a-f]{6})$/i);
    if (colorLabel) return `Choose color ${colorLabel[1]}`;
  } else {
    const colorLabel = text.match(/^Choose color (#[0-9a-f]{6})$/i);
    if (colorLabel) return `اختيار اللون ${colorLabel[1]}`;
  }
  if (targetLang === "en") {
    let match = text.match(/^غداً: (\d+) مواعيد$/);
    if (match) return `Tomorrow: ${match[1]} events`;
    match = text.match(/^(\d+) من (\d+) مكتمل$/);
    if (match) return `${match[1]} of ${match[2]} complete`;
    match = text.match(/^تم تسجيل (\d+) دقيقة في سجلك$/);
    if (match) return `Logged ${match[1]} minutes`;
    match = text.match(/^تم ضبط المنبه على (.+)$/);
    if (match) return `Alarm set for ${match[1]}`;
    match = text.match(/^إضافة موعد بتاريخ (.+)$/);
    if (match) return `Add event on ${match[1]}`;
  } else {
    let match = text.match(/^Tomorrow: (\d+) events$/);
    if (match) return `غداً: ${match[1]} مواعيد`;
    match = text.match(/^(\d+) of (\d+) complete$/);
    if (match) return `${match[1]} من ${match[2]} مكتمل`;
    match = text.match(/^Logged (\d+) minutes$/);
    if (match) return `تم تسجيل ${match[1]} دقيقة في سجلك`;
    match = text.match(/^Alarm set for (.+)$/);
    if (match) return `تم ضبط المنبه على ${match[1]}`;
    match = text.match(/^Add event on (.+)$/);
    if (match) return `إضافة موعد بتاريخ ${match[1]}`;
  }
  return text;
}

function translateUiNode(node, lang) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest("script, style, noscript")) return;
    const raw = node.nodeValue;
    const trimmed = raw.trim();
    const dictionary = lang === "en" ? UI_TRANSLATIONS_EN : UI_TRANSLATIONS_AR;
    const translated = dictionary[trimmed];
    if (translated) {
      const start = raw.indexOf(trimmed);
      node.nodeValue = raw.slice(0, start) + translated + raw.slice(start + trimmed.length);
    }
    return;
  }
  if (!(node instanceof Element) || node.matches("script, style, noscript")) return;
  [node, ...node.querySelectorAll("*")].forEach(element => {
    ["placeholder", "title", "aria-label", "alt"].forEach(attribute => {
      if (!element.hasAttribute(attribute)) return;
      const value = element.getAttribute(attribute);
      const translated = translateUiText(value, lang);
      if (translated !== value) element.setAttribute(attribute, translated);
    });
  });
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateUiNode(walker.currentNode, lang);
}

function translateUiTree(lang) {
  translateUiNode(document.body, lang);
  if (uiTranslationObserver || !document.body) return;
  uiTranslationObserver = new MutationObserver(records => {
    const currentLang = document.documentElement.lang === "en" ? "en" : "ar";
    records.forEach(record => {
      if (record.type === "characterData" || record.type === "attributes") {
        translateUiNode(record.target, currentLang);
      } else {
        record.addedNodes.forEach(node => translateUiNode(node, currentLang));
      }
    });
  });
  uiTranslationObserver.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["placeholder", "title", "aria-label", "alt"]
  });
}

// ==========================================
// SESSION & STORAGE HELPERS (NO PASSWORDS STORED)
// ==========================================
function getSession() {
  try {
    const raw = safeStorageGet("miqat_session");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && parsed.user && parsed.user.userId) {
      return parsed;
    }
  } catch (e) {}
  return null;
}

function saveSession(token, user) {
  return safeStorageSet("miqat_session", JSON.stringify({ token, user }));
}

function clearSession() {
  return safeStorageRemove("miqat_session");
}

function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPass = input.type === "password";
  input.type = isPass ? "text" : "password";
  if (btn) {
    btn.innerHTML = `<i data-lucide="${isPass ? "eye-off" : "eye"}" style="width:17px;height:17px;"></i>`;
    btn.setAttribute("aria-label", isPass ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
    if (window.lucide) lucide.createIcons();
  }
}

function getPreferredTheme() {
  const saved = safeStorageGet("miqat_theme");
  if (saved === "soft-light" || saved === "dim" || saved === "soft-dark") return saved;
  return "soft-light";
}

function getPreferredLang() {
  const saved = safeStorageGet("miqat_lang");
  return saved === "en" ? "en" : "ar";
}

function getPreferredAccent() {
  const saved = safeStorageGet("miqat_accent", "#3730A3");
  return /^#[0-9a-f]{6}$/i.test(saved) ? saved : "#3730A3";
}

function applyTheme(theme) {
  const valid = (theme === "dim" || theme === "soft-dark") ? theme : "soft-light";
  document.documentElement.setAttribute("data-theme", valid);
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute("content", valid === "soft-light" ? "#F3F4F6" : valid === "dim" ? "#1E293B" : "#0F172A");
  }
}

function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "");
  if (clean.length !== 6) return { r: 55, g: 48, b: 163 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function adjustHex(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v) => Math.max(0, Math.min(255, v + amount));
  return "#" + [clamp(r), clamp(g), clamp(b)].map(v => v.toString(16).padStart(2, "0")).join("");
}

function applyAccentColor(hex, themeMode) {
  hex = /^#[0-9a-f]{6}$/i.test(String(hex || "")) ? hex : "#3730A3";
  const mode = themeMode || document.documentElement.getAttribute("data-theme") || "soft-light";
  const palette = ACCENT_PALETTES.find(
    p => p.primary.toLowerCase() === String(hex).toLowerCase() || p.darkPrimary.toLowerCase() === String(hex).toLowerCase()
  );
  const isDarkish = mode === "dim" || mode === "soft-dark";
  const primary = palette ? (isDarkish ? palette.darkPrimary : palette.primary) : hex;
  const hover = palette ? (isDarkish ? adjustHex(palette.darkPrimary, 16) : palette.hover) : adjustHex(hex, isDarkish ? 16 : -18);
  const { r, g, b } = hexToRgb(primary);
  const soft = isDarkish ? `rgba(${r}, ${g}, ${b}, 0.18)` : (palette ? palette.soft : `rgba(${r}, ${g}, ${b}, 0.12)`);
  const textCol = isDarkish ? adjustHex(primary, 42) : primary;

  const root = document.documentElement.style;
  root.setProperty("--accent-primary", primary);
  root.setProperty("--accent-hover", hover);
  root.setProperty("--accent-soft", soft);
  root.setProperty("--accent-text", textCol);

  const picker = document.getElementById("customAccentPicker");
  if (picker) picker.value = primary;
}

function applyLanguage(lang) {
  const validLang = lang === "en" ? "en" : "ar";
  const isAr = validLang === "ar";
  document.documentElement.lang = validLang;
  document.documentElement.dir = isAr ? "rtl" : "ltr";

  const strings = I18N[validLang] || I18N.ar;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const k = el.getAttribute("data-i18n");
    if (strings[k]) el.textContent = strings[k];
  });

  document.title = (isAr ? UI_TRANSLATIONS_AR[document.title] : UI_TRANSLATIONS_EN[document.title]) || document.title;
  document.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"]').forEach(meta => {
    const content = meta.getAttribute("content") || "";
    const dictionary = isAr ? UI_TRANSLATIONS_AR : UI_TRANSLATIONS_EN;
    if (dictionary[content]) meta.setAttribute("content", dictionary[content]);
  });
  translateUiTree(validLang);

  if (window.lucide) lucide.createIcons();
}

// ==========================================
// NETWORK & UI HELPERS
// ==========================================
async function cloudPost(payload) {
  const body = JSON.stringify(payload);
  const requestStartedAt = Date.now();
  const options = {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body
  };
  // keepalive payloads are limited by browsers; fall back safely for large sync requests.
  if (payload.keepalive === true && body.length <= 60000) {
    options.keepalive = true;
  }
  const res = await fetch(CLOUD_ENDPOINT, options);
  const responseReceivedAt = Date.now();
  const responseDate = Date.parse(res.headers.get("Date") || "");
  if (Number.isFinite(responseDate)) {
    window.miqatServerOffsetMs = responseDate - ((requestStartedAt + responseReceivedAt) / 2);
  }
  if (!res.ok) throw new Error(`Cloud request failed (${res.status})`);
  const data = await res.json();
  const serverNow = Date.parse(data.serverNow || data.serverTime || "");
  if (Number.isFinite(serverNow)) window.miqatServerOffsetMs = serverNow - responseReceivedAt;
  return data;
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function toLocalISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayISO() { return toLocalISO(new Date()); }
function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalISO(d);
}

function format12Hour(hhmm, lang) {
  if (!hhmm || !hhmm.includes(":")) return hhmm || "";
  const [hStr, mStr] = hhmm.split(":");
  let h = parseInt(hStr, 10);
  const isAr = (lang || getPreferredLang()) === "ar";
  const suffix = h >= 12 ? (isAr ? "م" : "PM") : (isAr ? "ص" : "AM");
  h = h % 12 || 12;
  return `${h}:${mStr} ${suffix}`;
}

function showKineticLoader(msgAr, msgEn, progressPct = 50) {
  const overlay = document.getElementById("kineticLoader");
  const caption = document.getElementById("kineticLoaderText");
  const bar = document.getElementById("kineticLoaderProgress");
  const lang = getPreferredLang();
  if (caption) caption.textContent = lang === "ar" ? msgAr : msgEn;
  if (bar) bar.style.width = progressPct + "%";
  if (overlay) overlay.classList.add("active");
}

function hideKineticLoader() {
  const overlay = document.getElementById("kineticLoader");
  if (overlay) overlay.classList.remove("active");
}

function burstTaskConfetti(x, y) {
  const colors = ["#4F46E5", "#14B8A6", "#F59E0B", "#EC4899", "#3B82F6", "#10B981"];
  for (let i = 0; i < 22; i++) {
    const dot = document.createElement("div");
    dot.className = "confetti-piece";
    dot.style.left = x + "px";
    dot.style.top = y + "px";
    dot.style.backgroundColor = colors[i % colors.length];
    document.body.appendChild(dot);

    const angle = (Math.PI * 2 * i) / 22 + (Math.random() * 0.4);
    const dist = 48 + Math.random() * 68;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 22;
    const rot = Math.random() * 360;

    requestAnimationFrame(() => {
      dot.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.35)`;
      dot.style.opacity = "0";
    });

    setTimeout(() => dot.remove(), 800);
  }
}

const MIQAT_RINGTONES = {
  classic: {
    nameAr: "نغمة ميقات الكلاسيكية",
    nameEn: "MIQAT Classic Chime",
    play(ctx, now) {
      [[523.25, 0], [659.25, 0.14], [783.99, 0.28], [1046.5, 0.42], [783.99, 0.62], [1046.5, 0.78]].forEach(([f, t]) => {
        playToneNote(ctx, f, now + t, 0.45, "triangle", 0.22);
      });
    }
  },
  dawn: {
    nameAr: "فجر هادئ (متصاعد)",
    nameEn: "Gentle Dawn",
    play(ctx, now) {
      [[392.0, 0], [493.88, 0.18], [587.33, 0.36], [783.99, 0.54], [987.77, 0.76]].forEach(([f, t]) => {
        playToneNote(ctx, f, now + t, 0.65, "sine", 0.24);
      });
    }
  },
  bell: {
    nameAr: "جرس تنبيه واضح",
    nameEn: "Crisp Alarm Bell",
    play(ctx, now) {
      [0, 0.22, 0.44, 0.78, 1.0].forEach((t) => {
        playToneNote(ctx, 1174.66, now + t, 0.18, "triangle", 0.28);
        playToneNote(ctx, 1760.0, now + t, 0.14, "sine", 0.14);
      });
    }
  },
  digital: {
    nameAr: "نبض رقمي حديث",
    nameEn: "Digital Pulse",
    play(ctx, now) {
      [[880, 0], [880, 0.16], [1174.66, 0.34], [880, 0.56], [1318.5, 0.74]].forEach(([f, t]) => {
        playToneNote(ctx, f, now + t, 0.14, "square", 0.11);
      });
    }
  },
  zen: {
    nameAr: "أجراس راحة هادئة",
    nameEn: "Zen Bells",
    play(ctx, now) {
      [[440, 0], [554.37, 0.25], [659.25, 0.5], [880, 0.8]].forEach(([f, t]) => {
        playToneNote(ctx, f, now + t, 0.9, "sine", 0.2);
      });
    }
  }
};

let _miqatAudioCtx = null;
let _miqatAlarmLoopTimer = null;
let _miqatAlarmAutoStopTimer = null;

function getMiqatAudioContext() {
  if (!_miqatAudioCtx) {
    _miqatAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (_miqatAudioCtx.state === "suspended") {
    _miqatAudioCtx.resume().catch(() => {});
  }
  return _miqatAudioCtx;
}

// Unlock Web Audio automatically on first user gesture so background breaks & notifications always play sound
["pointerdown", "keydown", "touchstart"].forEach((evt) => {
  document.addEventListener(evt, () => {
    try { getMiqatAudioContext(); } catch (e) {}
  }, { once: true, passive: true });
});

function isSoundEnabled() {
  if (window._miqatEmergencyMuteUntil && Date.now() < window._miqatEmergencyMuteUntil) return false;
  return safeStorageGet("miqat_sound_enabled") !== "0";
}

function setSoundEnabled(enabled) {
  safeStorageSet("miqat_sound_enabled", enabled ? "1" : "0");
}

function playSoftBreakSound(kind = "micro") {
  if (!isSoundEnabled()) return;
  try {
    showFloatingStopAudioButton();
    setTimeout(() => {
      if (!_miqatAlarmLoopTimer) hideFloatingStopAudioButton();
    }, 1800);
    const ctx = getMiqatAudioContext();
    const run = () => {
      const now = ctx.currentTime;
      if (kind === "done") {
        playToneNote(ctx, 587.33, now, 0.28, "sine", 0.11);
        playToneNote(ctx, 880.0, now + 0.14, 0.42, "sine", 0.11);
      } else if (kind === "rest") {
        playToneNote(ctx, 440.0, now, 0.45, "sine", 0.12);
        playToneNote(ctx, 554.37, now + 0.16, 0.5, "sine", 0.12);
        playToneNote(ctx, 659.25, now + 0.34, 0.65, "sine", 0.11);
      } else {
        // Gentle, light soft chime for short eye-rest breaks
        playToneNote(ctx, 659.25, now, 0.26, "sine", 0.09);
        playToneNote(ctx, 880.0, now + 0.13, 0.36, "sine", 0.08);
      }
    };
    if (ctx.state === "suspended") ctx.resume().then(run).catch(() => {});
    else run();
  } catch (e) {}
}

function playSoftNotificationSound() {
  if (!isSoundEnabled()) return;
  try {
    showFloatingStopAudioButton();
    setTimeout(() => {
      if (!_miqatAlarmLoopTimer) hideFloatingStopAudioButton();
    }, 1400);
    const ctx = getMiqatAudioContext();
    const run = () => {
      const now = ctx.currentTime;
      playToneNote(ctx, 740.0, now, 0.14, "sine", 0.075);
      playToneNote(ctx, 987.77, now + 0.09, 0.22, "sine", 0.07);
    };
    if (ctx.state === "suspended") ctx.resume().then(run).catch(() => {});
    else run();
  } catch (e) {}
}

function playToneNote(ctx, freq, startTime, duration, type = "sine", peakGain = 0.2) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function getSelectedAlarmSound() {
  return safeStorageGet("miqat_alarm_sound", "classic");
}

function setSelectedAlarmSound(soundId) {
  const valid = MIQAT_RINGTONES[soundId] ? soundId : "classic";
  safeStorageSet("miqat_alarm_sound", valid);
  return valid;
}

function playRingtone(soundId, forcePreview = false) {
  if (!isSoundEnabled() && !forcePreview) return;
  try {
    const ctx = getMiqatAudioContext();
    const tone = MIQAT_RINGTONES[soundId || getSelectedAlarmSound()] || MIQAT_RINGTONES.classic;
    tone.play(ctx, ctx.currentTime);
  } catch (e) {}
}

function triggerChimeSound(soundId) {
  playRingtone(soundId, false);
}

function showFloatingStopAudioButton() {
  if (!document.body) return false;
  let btn = document.getElementById("miqatFloatingStopAudio");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "miqatFloatingStopAudio";
    btn.type = "button";
    btn.style.cssText = "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:99999;background:#EF4444;color:#FFFFFF;border:2px solid #FFFFFF;border-radius:999px;padding:0.7rem 1.45rem;font-family:inherit;font-size:0.95rem;font-weight:800;box-shadow:0 12px 32px rgba(239,68,68,0.5);cursor:pointer;display:flex;align-items:center;gap:8px;";
    btn.textContent = "🔇 إيقاف صوت المنبه";
    btn.onclick = () => {
      stopAlarmLoop();
      if (typeof dismissRingingAlarm === "function") dismissRingingAlarm();
    };
    document.body.appendChild(btn);
  }
  btn.style.display = "flex";
  return btn.isConnected && btn.style.display !== "none";
}

function hideFloatingStopAudioButton() {
  const btn = document.getElementById("miqatFloatingStopAudio");
  if (btn) btn.style.display = "none";
}

function startAlarmLoop(soundId) {
  stopAlarmLoop();
  if (!isSoundEnabled()) return;
  const chosen = soundId || getSelectedAlarmSound();
  const stopBtnVisible = showFloatingStopAudioButton();
  playRingtone(chosen);

  if (stopBtnVisible) {
    // Stop button is guaranteed visible on screen: ring for 10 seconds unless stopped early
    _miqatAlarmLoopTimer = setInterval(() => playRingtone(chosen), 2500);
    _miqatAlarmAutoStopTimer = setTimeout(() => {
      stopAlarmLoop();
    }, 10000);
  } else {
    // Fallback if UI is unavailable: play once (~2 seconds) and stop
    _miqatAlarmAutoStopTimer = setTimeout(() => {
      stopAlarmLoop();
    }, 2400);
  }
}

function stopAlarmLoop() {
  if (_miqatAlarmLoopTimer) {
    clearInterval(_miqatAlarmLoopTimer);
    _miqatAlarmLoopTimer = null;
  }
  if (_miqatAlarmAutoStopTimer) {
    clearTimeout(_miqatAlarmAutoStopTimer);
    _miqatAlarmAutoStopTimer = null;
  }
  hideFloatingStopAudioButton();
  // Immediately silence any in-flight oscillator if user clicked Stop early
  if (_miqatAudioCtx) {
    try { _miqatAudioCtx.close(); } catch (e) {}
    _miqatAudioCtx = null;
  }
}

function sendMiqatNotification(title, options = {}) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const lang = typeof appState !== "undefined" ? appState.lang : getPreferredLang();
    title = translateUiText(title, lang);
    options = { ...options, body: translateUiText(options.body || "", lang) };
    try {
      new Notification(title, options);
    } catch (err) {
      // Android Chrome requires ServiceWorkerRegistration.showNotification()
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(title, options))
          .catch(() => {});
      }
    }
  } catch (e) {}
}

function stopAllMiqatAudioAndAlarms() {
  const now = Date.now();
  const isSecondPressWithin10s = window._miqatLastStopAudioPress && (now - window._miqatLastStopAudioPress) <= 10000;
  window._miqatLastStopAudioPress = now;

  // Mute all audio outputs immediately for at least 15 seconds
  window._miqatEmergencyMuteUntil = now + 15000;
  stopAlarmLoop();

  if (typeof dismissRingingAlarm === "function") {
    try { dismissRingingAlarm(); } catch (e) {}
  }
  if (typeof closeBreakModal === "function" && document.getElementById("notifyBreakOverlay")?.classList.contains("open")) {
    try { closeBreakModal(false); } catch (e) {}
  }
  if (typeof notifyRuntime !== "undefined" && typeof appState !== "undefined") {
    const cfg = appState.workspace?.profile?.notify || { microEveryMin: 20, restEveryMin: 50 };
    if (notifyRuntime.microRemSec <= 0) notifyRuntime.microRemSec = (cfg.microEveryMin || 20) * 60;
    if (notifyRuntime.restRemSec <= 0) notifyRuntime.restRemSec = (cfg.restEveryMin || 50) * 60;
    if (typeof saveNotifyRuntimeState === "function") try { saveNotifyRuntimeState(); } catch (e) {}
  }
  if (_miqatAudioCtx) {
    try { _miqatAudioCtx.close(); } catch (e) {}
    _miqatAudioCtx = null;
  }

  if (isSecondPressWithin10s) {
    // Second press within 10s: emergency full tear-down via clean reload
    window.miqatAllowUnload = true;
    if (typeof saveNotifyRuntimeState === "function") try { saveNotifyRuntimeState(); } catch (e) {}
    if (typeof saveFocusTimerState === "function") try { saveFocusTimerState(); } catch (e) {}
    window.location.reload();
    return;
  }

  if (typeof toast === "function") {
    toast("🔇 تم إيقاف جميع الأصوات والمنبهات (اضغط مرة أخرى خلال 10 ثوانٍ لإعادة التحميل القسري عند الحاجة)");
  }
}

function toast(text, level = "info") {
  const stack = document.getElementById("toastStack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "toast-msg";
  if (level === "danger") el.style.borderInlineStartColor = "var(--danger)";
  if (level === "warning") {
    el.style.borderInlineStartColor = "var(--warning)";
    if (!document.getElementById("alarmRingingOverlay")?.classList.contains("open")) {
      playSoftNotificationSound();
    }
  }
  const lang = typeof appState !== "undefined" ? appState.lang : getPreferredLang();
  el.textContent = translateUiText(text, lang);
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function attachGlobalButtonRipples() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn");
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "btn-ripple-circle";
    ripple.style.left = (e.clientX - rect.left) + "px";
    ripple.style.top = (e.clientY - rect.top) + "px";
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  });
}

// ==========================================
// SMART AI SCHEDULE EXTRACTOR (TEXT & JSON)
// ==========================================
function smartParseScheduleText(rawInput, categories) {
  let text = String(rawInput || "").trim();
  if (!text) return [];

  // 1) Try JSON first (handles AI output or exported JSON)
  const cleanJson = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  if (cleanJson.startsWith("{") || cleanJson.startsWith("[")) {
    try {
      const parsed = JSON.parse(cleanJson);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.tasks) ? parsed.tasks : []);
      if (arr.length) {
        return arr.map((item, i) => normalizeExtractedTask(item, categories, i)).filter(Boolean);
      }
    } catch (e) {}
  }

  // 2) Natural Language Arabic / English Parser (WhatsApp messages, exam schedules, task lists)
  const rawLines = text
    .split(/\r?\n+/)
    .map(l => l.replace(/^[\s\-•*✔✅📌📅⏰🔹🔸0-9.)]+(?=\s)/, "").trim())
    .filter(l => l.length >= 2);

  // Smart multi-line grouping: merge a date/time-only line with its adjacent title line
  const dateOrTimeOnlyRe = /^(?:(?:يوم|بتاريخ|تاريخ|في|الساعة|ساعة|الوقت|وقت|من|إلى|الى|صباحا|صباحاً|مساء|مساءً|ص|م|am|pm|today|tomorrow|اليوم|غدا|غداً|بكرة|بكره|الأحد|الاحد|الإثنين|الاثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)\b|\d{1,4}[\/:\-\.]\d{1,2}(?:[\/:\-\.]\d{2,4})?|\d{1,2}|\s|[,،•\-–—:])+$/i;
  const lines = [];
  for (let i = 0; i < rawLines.length; i++) {
    const cur = rawLines[i];
    if (dateOrTimeOnlyRe.test(cur)) {
      if (lines.length > 0) {
        lines[lines.length - 1] += " " + cur;
      } else if (i + 1 < rawLines.length) {
        rawLines[i + 1] = cur + " " + rawLines[i + 1];
      }
    } else {
      lines.push(cur);
    }
  }

  const now = new Date();
  const weekdaysMap = [
    { re: /(الأحد|الاحد|\bsunday\b|\bsun\b)/i, day: 0 },
    { re: /(الإثنين|الاثنين|\bmonday\b|\bmon\b)/i, day: 1 },
    { re: /(الثلاثاء|\btuesday\b|\btue\b)/i, day: 2 },
    { re: /(الأربعاء|الاربعاء|\bwednesday\b|\bwed\b)/i, day: 3 },
    { re: /(الخميس|\bthursday\b|\bthu\b)/i, day: 4 },
    { re: /(الجمعة|\bfriday\b|\bfri\b)/i, day: 5 },
    { re: /(السبت|\bsaturday\b|\bsat\b)/i, day: 6 }
  ];

  const defaultCatId = categories[0]?.id || "cat_daily";

  return lines.map((line, idx) => {
    let working = line;
    let dateStr = todayISO();
    let timeStr = "10:00";

    // Date matching: YYYY-MM-DD
    const isoMatch = working.match(/\b(20\d{2})[-\/](\d{1,2})[-\/](\d{1,2})\b/);
    // DD/MM/YYYY or DD-MM-YYYY or DD/MM
    const dmyMatch = working.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](20\d{2}|\d{2}))?\b/);

    if (isoMatch) {
      dateStr = `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
      working = working.replace(isoMatch[0], " ");
    } else if (dmyMatch) {
      const dd = parseInt(dmyMatch[1], 10);
      const mm = parseInt(dmyMatch[2], 10);
      let yy = dmyMatch[3] ? parseInt(dmyMatch[3], 10) : now.getFullYear();
      if (yy < 100) yy += 2000;
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        dateStr = `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
        working = working.replace(dmyMatch[0], " ");
      }
    } else if (/بعد\s*(غد|بكرة|بكره)|day after tomorrow/i.test(working)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 2);
      dateStr = toLocalISO(d);
      working = working.replace(/بعد\s*(غد|بكرة|بكره)|day after tomorrow/gi, " ");
    } else if (/غد[اً]?|بكرة|بكره|\btomorrow\b/i.test(working)) {
      dateStr = tomorrowISO();
      working = working.replace(/غد[اً]?|بكرة|بكره|\btomorrow\b/gi, " ");
    } else if (/اليوم|\btoday\b/i.test(working)) {
      dateStr = todayISO();
      working = working.replace(/اليوم|\btoday\b/gi, " ");
    } else {
      for (const wd of weekdaysMap) {
        if (wd.re.test(working)) {
          const target = new Date(now);
          let diff = (wd.day - now.getDay() + 7) % 7;
          if (diff === 0) diff = 7;
          target.setDate(now.getDate() + diff);
          dateStr = toLocalISO(target);
          working = working.replace(wd.re, " ");
          break;
        }
      }
    }

    // Time matching: 10:30 ص / 4 م / 14:00 / الساعة 9 مساء
    const timeMatch = working.match(/(?:الساعة\s*)?(\d{1,2})(?::(\d{2}))?\s*(صباحاً|صباحا|مساءً|مساءا|ص|م|am|pm)?/i);
    if (timeMatch) {
      const hasIndicator = Boolean(timeMatch[2] || timeMatch[3] || /الساعة/.test(timeMatch[0]));
      let hr = parseInt(timeMatch[1], 10);
      const min = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const period = (timeMatch[3] || "").toLowerCase();

      if (hasIndicator && hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
        if ((period === "م" || period === "مساءً" || period === "مساءا" || period === "pm") && hr < 12) {
          hr += 12;
        } else if ((period === "ص" || period === "صباحاً" || period === "صباحا" || period === "am") && hr === 12) {
          hr = 0;
        }
        timeStr = `${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
        working = working.replace(timeMatch[0], " ");
      }
    }

    // Type detection
    let type = "task";
    let priority = "high";
    if (/كويز|اختبار قصير|\bquiz\b/i.test(line)) { type = "quiz"; priority = "urgent"; }
    else if (/امتحان|ميدترم|فاينال|\bexam\b|\bmidterm\b|\bfinal\b/i.test(line)) { type = "exam"; priority = "urgent"; }
    else if (/محاضرة|حصة|درس|\blecture\b/i.test(line)) { type = "lecture"; priority = "medium"; }
    else if (/مذاكرة|مراجعة|\bstudy\b|\breview\b/i.test(line)) { type = "study"; priority = "medium"; }
    else if (/اجتماع|ميتنج|\bmeeting\b/i.test(line)) { type = "meeting"; priority = "high"; }
    else if (/مشروع|\bproject\b/i.test(line)) { type = "project"; priority = "high"; }
    else if (/عرض|\bpresentation\b/i.test(line)) { type = "presentation"; priority = "high"; }
    else if (/تسليم|ديدلاين|\bdeadline\b/i.test(line)) { type = "deadline"; priority = "urgent"; }
    else if (/مكالمة|اتصال|\bcall\b/i.test(line)) { type = "call"; priority = "medium"; }
    else if (/تذكير|\breminder\b/i.test(line)) { type = "reminder"; priority = "medium"; }

    // Category matching by name or keywords
    let matchedCatId = defaultCatId;
    const lowerLine = line.toLowerCase();
    for (const c of categories) {
      const wordsAr = (c.nameAr || "").split(/[\s،,&()]+/).filter(w => w.length >= 3);
      const wordsEn = (c.nameEn || "").toLowerCase().split(/[\s,&()]+/).filter(w => w.length >= 3);
      if ([...wordsAr, ...wordsEn].some(w => lowerLine.includes(w.toLowerCase()))) {
        matchedCatId = c.id;
        break;
      }
    }

    const cleanTitle = working.replace(/\s{2,}/g, " ").replace(/^[:\-،\s]+|[:\-،\s]+$/g, "").trim() || line;

    return {
      id: "t_" + Date.now() + "_" + idx,
      title: cleanTitle.slice(0, 120),
      type,
      categoryId: matchedCatId,
      date: dateStr,
      time: timeStr,
      duration: type === "quiz" || type === "exam" ? 45 : 60,
      priority,
      color: "",
      alertEnabled: true,
      reminderOffset: 15,
      notes: cleanTitle !== line ? line : "",
      completed: false
    };
  });
}

function normalizeExtractedTask(item, categories, idx) {
  if (!item || !item.title) return null;
  const defaultCatId = categories[0]?.id || "cat_daily";
  const catId = categories.some(c => c.id === item.categoryId) ? item.categoryId : defaultCatId;
  const rawType = String(item.type || "task").trim();
  const isBuiltIn = BUILTIN_TASK_TYPES.some(b => b.id === rawType);

  return {
    id: "t_" + Date.now() + "_" + idx,
    title: String(item.title).trim(),
    type: isBuiltIn ? rawType : "custom_" + rawType,
    typeLabel: isBuiltIn ? undefined : rawType,
    categoryId: catId,
    date: /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : todayISO(),
    time: /^\d{2}:\d{2}$/.test(item.time) ? item.time : "10:00",
    duration: Number(item.duration) || 60,
    priority: ["urgent", "high", "medium", "low"].includes(item.priority) ? item.priority : "high",
    color: item.color || "",
    alertEnabled: item.alertEnabled !== false,
    reminderOffset: Number(item.reminderOffset) || 0,
    isImportant: Boolean(item.isImportant),
    notes: String(item.notes || "").trim(),
    completed: Boolean(item.completed)
  };
}

// ==========================================
// NOTIFY BREAK EXERCISES & PWA INSTALL ENGINE
// ==========================================
const NOTIFY_EXERCISES = {
  micro: [
    { ar: "قاعدة 20-20-20: انظر لشيء يبعد 6 أمتار لمدة 20 ثانية لإراحة عينيك.", en: "20-20-20 Rule: Look at something 20 feet away for 20 seconds." },
    { ar: "ارمش بعينيك ببطء 10 مرات متتالية لترطيب العين وتقليل الجفاف.", en: "Blink slowly 10 times to refresh and lubricate your eyes." },
    { ar: "عدّل جلستك، ارفع رأسك، وأرخِ كتفيك بعيداً عن الأذنين.", en: "Check your posture: sit tall and relax your shoulders." },
    { ar: "تنفس بعمق: شهيق 4 ثوانٍ، حبس 4 ثوانٍ، زفير بطيء 4 ثوانٍ.", en: "Box breathing: inhale 4s, hold 4s, exhale slowly 4s." }
  ],
  rest: [
    { ar: "قم من مقعدك وامشِ قليلاً في الغرفة، واشرب كوباً من الماء.", en: "Stand up, walk around for a minute, and drink a glass of water." },
    { ar: "تمرين الرقبة: أمل رأسك بلطف لليمين 15 ثانية ثم لليسار 15 ثانية.", en: "Neck stretch: gently tilt your head right for 15s, then left for 15s." },
    { ar: "تمديد الكتفين والظهر: شبّك يديك وارفع ذراعيك للأعلى لمدة 20 ثانية.", en: "Shoulder & back stretch: interlace fingers and reach upward for 20s." },
    { ar: "إراحة المعصمين: مد ذراعك للأمام واثنِ كفك بلطف للأعلى ثم للأسفل.", en: "Wrist stretch: extend your arm and gently stretch your palm up and down." }
  ]
};

let deferredPwaPrompt = null;

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  document.querySelectorAll(".pwa-install-btn").forEach(btn => {
    btn.style.display = "inline-flex";
  });
});

window.addEventListener("appinstalled", () => {
  deferredPwaPrompt = null;
  document.querySelectorAll(".pwa-install-btn").forEach(btn => {
    btn.style.display = "none";
  });
  toast("تم تثبيت تطبيق ميقات على جهازك بنجاح!");
});

async function triggerPwaInstall() {
  if (deferredPwaPrompt) {
    deferredPwaPrompt.prompt();
    const choice = await deferredPwaPrompt.userChoice;
    if (choice.outcome === "accepted") {
      deferredPwaPrompt = null;
    }
    return;
  }
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  if (isStandalone) {
    toast("التطبيق مثبت ويعمل بالفعل على جهازك!");
  } else {
    const m = document.getElementById("pwaInstallModal");
    if (m) {
      m.classList.add("open");
      if (window.lucide) lucide.createIcons();
    } else {
      toast("لتثبيت ميقات: اضغط أيقونة التثبيت في شريط عنوان المتصفح (أو القائمة ← تثبيت التطبيق).");
    }
  }
}

