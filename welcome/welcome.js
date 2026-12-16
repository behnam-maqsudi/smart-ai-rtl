(function () {
  'use strict';

  const RTL_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF]/;
  const COPY = {
    fa: {
      dir: 'rtl',
      wTitle: 'به Smart AI RTL خوش آمدید',
      wSubtitle: 'راست‌چین هوشمند فارسی، عربی و RTL برای تمام هوش مصنوعی‌ها و وب‌سایت‌ها',
      f1Title: 'تشخیص هوشمند جملات ترکیبی',
      f1Desc: 'هر خط یا پاراگراف دارای متن فارسی/عربی به‌صورت خودکار راست‌چین می‌شود، در حالی که کدها، فرمول‌های ریاضی و متون تماماً انگلیسی چپ‌چین می‌مانند.',
      f2Title: 'میانبر سریع و منوی کلیک راست',
      f2Desc: 'در هر سایتی کافی است کلیدهای Alt + Shift + R را بزنید یا کلیک راست کنید تا حالت RTL برای آن سایت تغییر کند.',
      f3Title: 'افزودن هر سایت با یک کلیک',
      f3Desc: 'اگر وارد سایت جدیدی شدید که در لیست نیست، اکستنشن متن فارسی/عربی را تشخیص می‌دهد و با یک کلیک همان سایت را به لیست اضافه می‌کند.',
      sbTitle: 'تست زنده همین الان (کادر ترکیبی فارسی/عربی و انگلیسی)',
      sbHint: 'در کادر زیر تایپ کنید و Enter بزنید؛ خط‌های انگلیسی چپ‌چین و خط‌های دارای فارسی یا عربی بلافاصله راست‌چین می‌شوند:',
      privacyNote: '🔒 حریم خصوصی ۱۰۰٪: بدون ردیابی، بدون تبلیغات و بدون ارسال هیچ داده‌ای به بیرون.'
    },
    ar: {
      dir: 'rtl',
      wTitle: 'مرحباً بك في Smart AI RTL',
      wSubtitle: 'محاذاة ذكية تلقائية للغة العربية والفارسية في ChatGPT وClaude وGemini وجميع المواقع',
      f1Title: 'اكتشاف ذكي للجمل المختلطة',
      f1Desc: 'تُحاَذى الفقرات العربية والفارسية لليمين تلقائياً مع بقاء الأكواد البرمجية والمعادلات الرياضية والفقرات الإنجليزية من اليسار لليمين.',
      f2Title: 'اختصار سريع وقائمة الزر الأيمن',
      f2Desc: 'اضغط Alt + Shift + R أو استخدم قائمة النقر بالزر الأيمن في أي موقع لتفعيل أو إيقاف المحاذاة فوراً.',
      f3Title: 'إضافة أي موقع بنقرة واحدة',
      f3Desc: 'عند زيارة موقع جديد غير موجود في القائمة، يكتشف تلقائياً وجود نص عربي أو فارسي ويتيح لك إضافته بنقرة واحدة.',
      sbTitle: 'اختبار حي مباشر (عربي / فارسي + إنجليزي)',
      sbHint: 'اكتب في المربع أدناه واضغط Enter لتجربة المحاذاة الفورية لكل سطر:',
      privacyNote: '🔒 خصوصية 100%: بدون تتبع، بدون إعلانات، وبدون جمع أي بيانات.'
    },
    en: {
      dir: 'ltr',
      wTitle: 'Welcome to Smart AI RTL',
      wSubtitle: 'Smart Persian, Arabic & RTL layout for ChatGPT, Claude, Gemini, DeepSeek, and any website',
      f1Title: 'Smart Mixed-Sentence Detection',
      f1Desc: 'Any line containing RTL text automatically aligns right while code blocks, math formulas, and pure English paragraphs stay cleanly LTR.',
      f2Title: 'Quick Shortcut & Context Menu',
      f2Desc: 'Press Alt + Shift + R or right-click anywhere on a webpage to toggle RTL for the current site.',
      f3Title: 'One-Click Site Addition',
      f3Desc: 'Visit any website not in the default list—if RTL text is present, add that domain to your Smart RTL list in a single click.',
      sbTitle: 'Live Interactive Sandbox',
      sbHint: 'Type Persian, Arabic, and English lines below and press Enter to see per-line RTL/LTR switching in action:',
      privacyNote: '🔒 100% Privacy-First: Zero tracking, zero ads, and zero hidden network requests.'
    }
  };

  function updateSandbox() {
    const editor = document.getElementById('sandboxEditor');
    if (!editor) return;
    Array.from(editor.children).forEach((child) => {
      const txt = (child.textContent || '').trim();
      const isRtl = RTL_RE.test(txt);
      child.style.direction = isRtl ? 'rtl' : 'ltr';
      child.style.textAlign = isRtl ? 'right' : 'left';
    });
  }

  function applyLang(lang) {
    const dict = COPY[lang] || COPY.fa;
    document.documentElement.lang = lang;
    document.documentElement.dir = dict.dir;
    Object.keys(dict).forEach((k) => {
      if (k === 'dir') return;
      const el = document.getElementById(k);
      if (el) el.textContent = dict[k];
    });
    document.querySelectorAll('.pill-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === lang);
    });
  }

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
  });

  const editor = document.getElementById('sandboxEditor');
  if (editor) {
    editor.addEventListener('input', updateSandbox);
    updateSandbox();
  }

  const extApi = globalThis.AI_RTL_API;
  const api = extApi ? extApi.getNamespace() : (typeof browser !== 'undefined' ? browser : chrome);
  if (api && api.storage && api.storage.local) {
    const req = extApi
      ? extApi.callAsync(api.storage.local, 'get', { language: 'fa' })
      : Promise.resolve(api.storage.local.get({ language: 'fa' }));
    req.then((res) => applyLang((res && res.language) || 'fa')).catch(() => applyLang('fa'));
  } else {
    applyLang('fa');
  }
})();
