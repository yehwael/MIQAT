const CLOUD_ENDPOINT = "https://script.google.com/macros/s/AKfycbwjJi0qpf8JD9xPYeraZCN2pj94XgOITIVcOt2KoZxy2bx5HfTfxOWL_yCIF0bOO6RR/exec";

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
  if (countryCode === "SA") {
    return [
      { id: "primary", label: "المرحلة الابتدائية (الصف 1 - 6)" },
      { id: "intermediate", label: "المرحلة المتوسطة (الصف 1 - 3)" },
      { id: "high_tracks", label: "المرحلة الثانوية (نظام المسارات)" }
    ];
  }
  if (countryCode === "AE") {
    return [
      { id: "primary", label: "الحلقة الأولى (الصف 1 - 4)" },
      { id: "intermediate", label: "الحلقة الثانية (الصف 5 - 8)" },
      { id: "high_tracks", label: "الحلقة الثالثة - الثانوي (الصف 9 - 12)" }
    ];
  }
  return [
    { id: "primary", label: "المرحلة الابتدائية" },
    { id: "intermediate", label: "المرحلة الإعدادية / المتوسطة" },
    { id: "high_tracks", label: "المرحلة الثانوية" }
  ];
}

const UNI_MAJORS = [
  { id: "engineering", label: "الهندسة والعمارة", icon: "compass" },
  { id: "medical", label: "الطب والصيدلة والعلوم الصحية", icon: "heart-pulse" },
  { id: "cs", label: "الحاسبات والذكاء الاصطناعي", icon: "cpu" },
  { id: "commerce", label: "التجارة والاقتصاد والإدارة", icon: "briefcase" },
  { id: "arts", label: "الآداب والحقوق واللغات", icon: "book-open" },
  { id: "general_uni", label: "تخصص جامعي آخر", icon: "graduation-cap" }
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

// ==========================================
// SESSION & STORAGE HELPERS (NO PASSWORDS STORED)
// ==========================================
function getSession() {
  try {
    const raw = localStorage.getItem("miqat_session");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && parsed.user && parsed.user.userId) {
      return parsed;
    }
  } catch (e) {}
  return null;
}

function saveSession(token, user) {
  localStorage.setItem("miqat_session", JSON.stringify({ token, user }));
}

function clearSession() {
  localStorage.removeItem("miqat_session");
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
  const saved = localStorage.getItem("miqat_theme");
  if (saved === "soft-light" || saved === "dim" || saved === "soft-dark") return saved;
  return "soft-light";
}

function getPreferredLang() {
  return localStorage.getItem("miqat_lang") || "ar";
}

function getPreferredAccent() {
  return localStorage.getItem("miqat_accent") || "#3730A3";
}

function applyTheme(theme) {
  const valid = (theme === "dim" || theme === "soft-dark") ? theme : "soft-light";
  document.documentElement.setAttribute("data-theme", valid);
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
  const isAr = lang === "ar";
  document.documentElement.lang = lang;
  document.documentElement.dir = isAr ? "rtl" : "ltr";

  const strings = DICT[lang] || DICT.ar;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const k = el.getAttribute("data-i18n");
    if (strings[k]) el.textContent = strings[k];
  });

  if (window.lucide) lucide.createIcons();
}

// ==========================================
// NETWORK & UI HELPERS
// ==========================================
async function cloudPost(payload) {
  const res = await fetch(CLOUD_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  return await res.json();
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
  return localStorage.getItem("miqat_sound_enabled") !== "0";
}

function setSoundEnabled(enabled) {
  localStorage.setItem("miqat_sound_enabled", enabled ? "1" : "0");
}

function playSoftBreakSound(kind = "micro") {
  if (!isSoundEnabled() || document.hidden) return;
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
  if (!isSoundEnabled() || document.hidden) return;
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
  return localStorage.getItem("miqat_alarm_sound") || "classic";
}

function setSelectedAlarmSound(soundId) {
  const valid = MIQAT_RINGTONES[soundId] ? soundId : "classic";
  localStorage.setItem("miqat_alarm_sound", valid);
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
  if (!isSoundEnabled() || document.hidden) return;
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
  el.textContent = text;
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
  const lines = text
    .split(/\r?\n+/)
    .map(l => l.replace(/^[\s\-•*✔✅📌📅⏰🔹🔸0-9.)]+(?=\s)/, "").trim())
    .filter(l => l.length >= 3);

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

