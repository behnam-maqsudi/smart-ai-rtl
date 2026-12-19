(function () {
  const api = globalThis.AI_RTL_API;
  const RTL_RE = /[\u0600-\u065F\u066A-\u06EF\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF]/;
  const RTL_COUNT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF]/g;
  const LTR_COUNT_RE = /[A-Za-z]/g;
  const VALID_PALETTES = ['ink', 'term', 'sage', 'feroze', 'graphite'];
  const PALETTE_NAMES = {
    fa: { ink: 'جوهر و کاغذ', term: 'ترمینال نعنایی', sage: 'مریم‌گلی آرام', feroze: 'فیروزه و زعفران', graphite: 'گرافیت پرکنتراست' },
    ar: { ink: 'حبر وورق', term: 'طرفية نعناع', sage: 'مريمية هادئة', feroze: 'فيروز وزعفران', graphite: 'جرافيت عالي التباين' },
    en: { ink: 'Ink & Paper', term: 'Terminal Mint', sage: 'Calm Sage', feroze: 'Feroze & Saffron', graphite: 'Graphite Contrast' }
  };
  const colorSchemeQuery =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const COPY = {
    fa: {
      dir: 'rtl',
      wTitle: 'فارسی و انگلیسی، هر کدام در جهت درست خودش.',
      wSubtitle: 'راست‌چین هوشمند برای ChatGPT، Claude، Gemini، DeepSeek و هر سایتی که می‌نویسید — بدون به‌هم‌ریختگی کد و فرمول.',
      tryCtaBtn: 'همین‌جا امتحان کنید ↓',
      shortcutHint: 'تغییر سریع روی هر سایت',
      sbTitle: 'محیط آزمایش زنده',
      sbHint: 'بین حالت خام و RightFlow جابه‌جا شوید یا متن دلخواه خودتان را بنویسید.',
      modeOffBtn: 'بدون RightFlow',
      modeOnBtn: 'با RightFlow',
      modeBadgeOn: 'RightFlow فعال',
      modeBadgeOff: 'حالت خام (بدون افزونه)',
      presetMixedBtn: 'مخلوط',
      presetArabicBtn: 'عربی',
      presetCodeBtn: 'کد',
      presetMathBtn: 'فرمول',
      resetSandboxBtn: 'بازنشانی نمونه',
      privacyNote: 'صددرصد آفلاین و محلی — هیچ متنی از مرورگر شما خارج نمی‌شود.',
      f1Title: 'تشخیص هوشمند خط‌به‌خط',
      f1Desc: 'هر پاراگراف و خط با توجه به زبان غالب خودش راست‌چین یا چپ‌چین می‌شود تا متن‌های دوزبانه خوانا بمانند.',
      f2Title: 'حفاظت از کد و فرمول',
      f2Desc: 'بلوک‌های کد، دستورهای ترمینال، URLها و فرمول‌های ریاضی همیشه چپ‌به‌راست و بدون جابه‌جایی نمادها می‌مانند.',
      f3Title: 'تنظیمات اختصاصی هر سایت',
      f3Desc: 'برای هر سایت می‌توانید جهت، فونت و اندازه متن دلخواه خودتان را جداگانه تنظیم کنید یا با یک کلیک سایت جدید اضافه کنید.',
      themeTitle: 'تغییر تم روشن/تاریک'
    },
    ar: {
      dir: 'rtl',
      wTitle: 'العربية والإنجليزية، كلٌّ في اتجاهه الصحيح.',
      wSubtitle: 'دعم ذكي للاتجاه من اليمين إلى اليسار على ChatGPT وClaude وGemini وDeepSeek دون إفساد الأكواد أو المعادلات.',
      tryCtaBtn: 'جرّب الآن ↓',
      shortcutHint: 'تبديل سريع على أي موقع',
      sbTitle: 'بيئة التجربة المباشرة',
      sbHint: 'بدّل بين الوضع الافتراضي وRightFlow أو اكتب نصك الخاص مباشرة.',
      modeOffBtn: 'بدون RightFlow',
      modeOnBtn: 'مع RightFlow',
      modeBadgeOn: 'RightFlow مفعّل',
      modeBadgeOff: 'الوضع الخام (بدون إضافة)',
      presetMixedBtn: 'مختلط',
      presetArabicBtn: 'عربي',
      presetCodeBtn: 'كود',
      presetMathBtn: 'معادلات',
      resetSandboxBtn: 'إعادة ضبط المثال',
      privacyNote: 'محلي بالكامل — لا يغادر أي نص متصفحك إطلاقاً.',
      f1Title: 'كشف ذكي لكل سطر',
      f1Desc: 'يُضبط اتجاه كل فقرة وسطر حسب لغته الغالبة لتبقى النصوص ثنائية اللغة واضحة ومرتبة.',
      f2Title: 'حماية الأكواد والمعادلات',
      f2Desc: 'تبقى مقاطع البرمجة والروابط والمعادلات الرياضية دائماً من اليسار إلى اليمين دون انقلاب الرموز.',
      f3Title: 'إعدادات مخصصة لكل موقع',
      f3Desc: 'خصّص الاتجاه والخط وحجم النص لكل موقع على حدة أو أضف مواقع جديدة بنقرة واحدة.',
      themeTitle: 'تبديل المظهر الفاتح/الداكن'
    },
    en: {
      dir: 'ltr',
      wTitle: 'Persian, Arabic & English — each flowing in its natural direction.',
      wSubtitle: 'Smart bidirectional RTL formatting for ChatGPT, Claude, Gemini, DeepSeek, and the web — keeping code and math intact.',
      tryCtaBtn: 'Try it live ↓',
      shortcutHint: 'Quick toggle on any site',
      sbTitle: 'Live Bidirectional Sandbox',
      sbHint: 'Toggle between raw browser layout and RightFlow, or type your own mixed text.',
      modeOffBtn: 'Without RightFlow',
      modeOnBtn: 'With RightFlow',
      modeBadgeOn: 'RightFlow Active',
      modeBadgeOff: 'Raw Browser Layout',
      presetMixedBtn: 'Mixed',
      presetArabicBtn: 'Arabic',
      presetCodeBtn: 'Code',
      presetMathBtn: 'Math',
      resetSandboxBtn: 'Reset Sample',
      privacyNote: '100% local & offline — zero text ever leaves your browser.',
      f1Title: 'Smart Per-Line Detection',
      f1Desc: 'Every paragraph and line aligns to its dominant language so bilingual chats stay effortlessly readable.',
      f2Title: 'Code & Math Protection',
      f2Desc: 'Inline code, terminal commands, URLs, and formulas stay strictly LTR without flipped symbols.',
      f3Title: 'Per-Site Customization',
      f3Desc: 'Override direction mode, font family, and text size for any domain or add new sites in one click.',
      themeTitle: 'Toggle light/dark theme'
    }
  };

  let currentLang = 'fa';
  let currentPreset = 'mixed';
  let currentMode = 'on';

  function createMixedParagraph(parts) {
    const p = document.createElement('p');
    parts.forEach((part) => {
      if (typeof part === 'string') {
        p.appendChild(document.createTextNode(part));
      } else if (part.code) {
        const code = document.createElement('code');
        code.textContent = part.code;
        p.appendChild(code);
      } else if (part.bdi) {
        const bdi = document.createElement('bdi');
        bdi.dir = 'ltr';
        bdi.textContent = part.bdi;
        p.appendChild(bdi);
      }
    });
    return p;
  }

  function renderPresetNodes(preset) {
    const frag = document.createDocumentFragment();

    if (preset === 'arabic') {
      frag.appendChild(createMixedParagraph([
        'مرحباً! يدعم RightFlow النصوص العربية والفارسية والإنجليزية في آنٍ واحد مع الحفاظ على ترتيب علامات الترقيم.'
      ]));
      frag.appendChild(createMixedParagraph([
        'لإرسال الطلب استخدم الأمر ',
        { code: 'curl -X POST https://api.example.com/v2/chat' },
        ' ثم تحقق من حالة الاستجابة ',
        { bdi: '200 OK' },
        '.'
      ]));
      frag.appendChild(createMixedParagraph([
        'Pure English sentences still align cleanly to the left without manual switching.'
      ]));
      return frag;
    }

    if (preset === 'code') {
      frag.appendChild(createMixedParagraph([
        'نکته: در پایتون یا جاوااسکریپت می‌توانید مسیر ',
        { code: 'GET /api/v1/users?active=true' },
        ' را صدا بزنید و خروجی ',
        { code: 'JSON.parse(res)' },
        ' را بگیرید:'
      ]));
      const pre = document.createElement('pre');
      pre.textContent = [
        '// کامنت فارسی کنار کد همیشه مرتب می‌ماند',
        'async function fetchUsers(token) {',
        '  const res = await fetch("/api/v1/users", { headers: { Authorization: token } });',
        '  return res.json();',
        '}'
      ].join('\n');
      frag.appendChild(pre);
      frag.appendChild(createMixedParagraph([
        'اگر خطایی رخ داد، کد وضعیت ',
        { code: '401 Unauthorized' },
        ' برگردانده می‌شود.'
      ]));
      return frag;
    }

    if (preset === 'math') {
      frag.appendChild(createMixedParagraph([
        'رابطه هم‌ارزی جرم و انرژی به صورت ',
        { bdi: 'E = mc²' },
        ' نوشته می‌شود و مقدار ',
        { bdi: 'c ≈ 3 × 10⁸ m/s' },
        ' ثابت است.'
      ]));
      frag.appendChild(createMixedParagraph([
        'در الگوریتم مرتب‌سازی ادغامی پیچیدگی زمانی برابر ',
        { code: 'O(n log n)' },
        ' و پیچیدگی فضایی ',
        { code: 'O(n)' },
        ' است.'
      ]));
      frag.appendChild(createMixedParagraph([
        'Notice how inline math like ',
        { bdi: 'f(x) = x² + 2x - 1' },
        ' stays readable inside both RTL and LTR paragraphs.'
      ]));
      return frag;
    }

    // Default: 'mixed'
    frag.appendChild(createMixedParagraph([
      'سلام! این یک پاراگراف فارسی است که داخل آن دستور ',
      { code: 'GET /api/v1/users' },
      ' و مقدار ',
      { bdi: 'status: 200 OK' },
      ' بدون به‌هم‌ریختگی نمایش داده می‌شود.'
    ]));
    frag.appendChild(createMixedParagraph([
      'This pure English paragraph automatically aligns neatly to the left edge.'
    ]));
    frag.appendChild(createMixedParagraph([
      'مرحباً! جملات عربی نیز همراه با فرمول ',
      { bdi: 'E = mc²' },
      ' و مثال‌های ',
      { code: 'TypeScript' },
      ' به‌صورت خودکار راست‌چین می‌شوند.'
    ]));
    return frag;
  }

  function applyPalette(palette) {
    const resolved = VALID_PALETTES.includes(palette) ? palette : 'ink';
    document.documentElement.dataset.palette = resolved;
    document.querySelectorAll('.pdot[data-palette-opt]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.paletteOpt === resolved ? 'true' : 'false');
    });
  }

  function applyTheme(theme) {
    const resolved =
      theme === 'auto'
        ? colorSchemeQuery && colorSchemeQuery.matches
          ? 'dark'
          : 'light'
        : theme === 'light'
        ? 'light'
        : 'dark';
    document.documentElement.dataset.theme = resolved;
    document.body.dataset.theme = resolved;
    const sun = document.getElementById('wThemeSun');
    const moon = document.getElementById('wThemeMoon');
    if (sun && moon) {
      sun.style.display = resolved === 'dark' ? 'block' : 'none';
      moon.style.display = resolved === 'light' ? 'block' : 'none';
    }
  }

  function detectDirection(text) {
    const rtlCount = (text.match(RTL_COUNT_RE) || []).length;
    const ltrCount = (text.match(LTR_COUNT_RE) || []).length;
    if (rtlCount > 0 && rtlCount >= ltrCount * 0.35) return 'rtl';
    if (RTL_RE.test(text) && ltrCount === 0) return 'rtl';
    return 'ltr';
  }

  function updateSandbox() {
    const section = document.getElementById('sandboxSection');
    const editor = document.getElementById('sandboxEditor');
    if (!section || !editor) return;

    const isOff = currentMode === 'off';
    section.dataset.mode = currentMode;

    Array.from(editor.children).forEach((child) => {
      if (child.tagName === 'PRE') {
        if (isOff) {
          child.removeAttribute('data-sb-dir');
        } else {
          child.setAttribute('data-sb-dir', 'ltr');
        }
        return;
      }

      if (isOff) {
        child.removeAttribute('data-sb-dir');
        return;
      }

      const txt = (child.textContent || '').trim();
      const dir = txt ? detectDirection(txt) : 'rtl';
      child.setAttribute('data-sb-dir', dir);
    });

    if (isOff) {
      editor.removeAttribute('dir');
    } else {
      editor.setAttribute('dir', 'auto');
    }
  }

  function loadPreset(preset) {
    currentPreset = preset || 'mixed';
    const editor = document.getElementById('sandboxEditor');
    if (!editor) return;

    editor.replaceChildren(renderPresetNodes(currentPreset));
    document.querySelectorAll('.chip[data-preset]').forEach((chip) => {
      const pressed = chip.dataset.preset === currentPreset;
      chip.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    });
    updateSandbox();
  }

  function updateModeBadge() {
    const t = COPY[currentLang] || COPY.fa;
    const badge = document.getElementById('sbModeBadge');
    const offBtn = document.getElementById('modeOffBtn');
    const onBtn = document.getElementById('modeOnBtn');

    if (offBtn && onBtn) {
      const isOff = currentMode === 'off';
      offBtn.classList.toggle('is-active', isOff);
      offBtn.setAttribute('aria-pressed', isOff ? 'true' : 'false');
      onBtn.classList.toggle('is-active', !isOff);
      onBtn.setAttribute('aria-pressed', !isOff ? 'true' : 'false');
    }

    if (badge) {
      const isOn = currentMode === 'on';
      badge.textContent = isOn ? t.modeBadgeOn : t.modeBadgeOff;
      badge.className = 'mode-badge ' + (isOn ? 'mode-badge--on' : 'mode-badge--off');
    }
  }

  function applyLang(lang) {
    currentLang = COPY[lang] ? lang : 'fa';
    const t = COPY[currentLang];
    document.documentElement.lang = currentLang;
    document.documentElement.dir = t.dir;

    const textIds = [
      'wTitle', 'wSubtitle', 'tryCtaBtn', 'shortcutHint',
      'sbTitle', 'sbHint', 'modeOffBtn', 'modeOnBtn',
      'presetMixedBtn', 'presetArabicBtn', 'presetCodeBtn', 'presetMathBtn',
      'resetSandboxBtn', 'privacyNote',
      'f1Title', 'f1Desc', 'f2Title', 'f2Desc', 'f3Title', 'f3Desc'
    ];
    textIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el && typeof t[id] === 'string') {
        el.textContent = t[id];
      }
    });

    const themeBtn = document.getElementById('welcomeThemeBtn');
    if (themeBtn) {
      themeBtn.title = t.themeTitle;
      themeBtn.setAttribute('aria-label', t.themeTitle);
    }

    document.querySelectorAll('.pill-btn[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });

    const pNames = PALETTE_NAMES[currentLang] || PALETTE_NAMES.en;
    document.querySelectorAll('.pdot[data-palette-opt]').forEach((btn) => {
      const label = pNames[btn.dataset.paletteOpt];
      if (label) {
        btn.title = label;
        btn.setAttribute('aria-label', label);
      }
    });

    updateModeBadge();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.pill-btn[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.lang;
        applyLang(lang);
        if (api && api.hasNativeBrowserNamespace()) {
          const ns = api.getNamespace();
          if (ns && ns.storage && ns.storage.local) {
            api.callAsync(ns.storage.local, 'set', [{ language: lang }]).catch(() => {});
          }
        }
      });
    });

    const themeBtn = document.getElementById('welcomeThemeBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        if (api && api.hasNativeBrowserNamespace()) {
          const ns = api.getNamespace();
          if (ns && ns.storage && ns.storage.local) {
            api.callAsync(ns.storage.local, 'set', [{ theme: next }]).catch(() => {});
          }
        }
      });
    }

    document.querySelectorAll('.mode-seg__btn[data-sb-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentMode = btn.dataset.sbMode === 'off' ? 'off' : 'on';
        updateModeBadge();
        updateSandbox();
      });
    });

    document.querySelectorAll('.chip[data-preset]').forEach((chip) => {
      chip.addEventListener('click', () => {
        loadPreset(chip.dataset.preset);
      });
    });

    const resetBtn = document.getElementById('resetSandboxBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => loadPreset(currentPreset));
    }

    const editor = document.getElementById('sandboxEditor');
    if (editor) {
      editor.addEventListener('input', updateSandbox);
    }

    document.querySelectorAll('.pdot[data-palette-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pal = btn.dataset.paletteOpt;
        applyPalette(pal);
        if (api && api.hasNativeBrowserNamespace()) {
          const ns = api.getNamespace();
          if (ns && ns.storage && ns.storage.local) {
            api.callAsync(ns.storage.local, 'set', [{ palette: pal }]).catch(() => {});
          }
        }
      });
    });

    loadPreset('mixed');
    applyLang('fa');
    applyPalette('ink');
    applyTheme('auto');

    if (api && api.hasNativeBrowserNamespace()) {
      const ns = api.getNamespace();
      if (ns && ns.storage && ns.storage.local) {
        api.callAsync(ns.storage.local, 'get', [{ language: 'fa', theme: 'auto', palette: 'ink' }])
          .then((res) => {
            if (res && res.language) applyLang(res.language);
            if (res && res.palette) applyPalette(res.palette);
            if (res && res.theme) applyTheme(res.theme);
          })
          .catch(() => {});
      }
    }
  });
})();
