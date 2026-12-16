/* نصوص الواجهة. الإنجليزية هي الافتراضية. */
(function (root) {
  'use strict';

  var en = {
    search: 'Search', newPage: 'New page', fromTemplate: 'From template', pages: 'Pages', favorites: 'Favorites',
    trash: 'Trash', backup: 'Back up', restore: 'Import backup', theme: 'Toggle dark mode', language: 'Switch to Arabic', otherLanguage: 'العربية',
    pagesNav: 'Pages', showSidebar: 'Show sidebar', path: 'Path', ai: '✨ AI', pageOptions: 'Page options', changeIcon: 'Change page icon',
    untitled: 'Untitled', pageTitle: 'Page title', assistant: '✨ Assistant', close: 'Close', model: 'Model',
    improve: 'Improve writing', fix: 'Fix mistakes', summarize: 'Summarize', continue: 'Continue writing', translate: 'Translate (Arabic ⇄ English)', todos: 'Extract tasks',
    askPlaceholder: 'Ask about the page or request something', yourRequest: 'Your request', send: 'Send', stop: 'Stop', insert: 'Insert below', replace: 'Replace text', copy: 'Copy',
    privacy: 'When you send, the selected text goes to the provider of the chosen model.',
    bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough', code: 'Code', link: 'Link', askAi: '✨ Ask',
    saved: 'Saved', notSaved: 'Not saved', saveFailed: 'Could not save: browser storage is full or blocked. Back up now.',
    deletedPage: '🚫 Deleted page', addBlock: 'Add block', blockOptions: 'Block options and drag', foldUnfold: 'Fold or unfold', completeTask: 'Complete task',
    words: 'words', chars: 'characters', showSubpages: 'Show subpages', subpageIn: 'Subpage in',
    ph_text: 'Write, or type / for commands', ph_h1: 'Heading 1', ph_h2: 'Heading 2', ph_h3: 'Heading 3', ph_bullet: 'List item', ph_number: 'List item', ph_todo: 'To-do', ph_toggle: 'Toggle heading', ph_quote: 'Quote', ph_callout: 'Callout', ph_code: 'Code',
    k_text: 'Text', k_h1: 'Heading 1', k_h2: 'Heading 2', k_h3: 'Heading 3', k_todo: 'To-do list', k_bullet: 'Bulleted list', k_number: 'Numbered list', k_toggle: 'Toggle section', k_quote: 'Quote', k_callout: 'Callout', k_code: 'Code', k_divider: 'Divider', k_page: 'Subpage',
    askAiLong: '✨ Ask AI', duplicate: 'Duplicate', moveUp: 'Move up', moveDown: 'Move down', indent: 'Indent', outdent: 'Outdent', delete: 'Delete', turnInto: 'Turn into', color: 'Color',
    c_none: 'Default', c_gray: 'Gray', c_red: 'Red', c_green: 'Green', c_blue: 'Blue', c_yellow: 'Yellow background', c_bluebg: 'Blue background',
    linkPrompt: 'Link starting with https://', badLink: 'That link is not valid', confirmTitle: 'Confirm', confirm: 'Confirm', ok: 'OK',
    searchPlaceholder: 'Search titles and content', noResults: 'No results', restoreOne: 'Restore', deleteForever: 'Delete forever',
    confirmDelete: 'Permanently delete “{name}” and all its subpages? This cannot be undone.', trashEmpty: 'Trash is empty', templateDialog: 'New page from template',
    favAdd: 'Add to favorites', favRemove: 'Remove from favorites', duplicatePage: 'Duplicate page', moveTo: 'Move to…', topLevel: 'Top level', moveDialog: 'Move page to',
    exportMd: 'Download Markdown', toTrash: 'Move to trash', movedToTrash: 'Moved to trash', badBackup: 'That file is not a valid backup',
    confirmImport: 'Replace all your current pages with this backup ({n} pages)?', copySuffix: ' (copy)', page: 'Page', docSuffix: 'nooner',
    scopeSelection: 'selected text', scopeBlock: 'selected block', scopePage: 'whole page', worksOn: 'Works on: ',
    noText: 'There is no text to work on', tooLong: 'The text is too long. Select part of it.', thinking: 'Thinking…', cutOff: 'The reply was cut off', failed: 'Request failed', serverDown: 'The server is not responding',
    goBack: 'Go back to the page you asked from first', inserted: 'Inserted. Ctrl+Z to undo', changed: 'The text changed since you asked. Use Insert instead.', replaced: 'Replaced. Ctrl+Z to undo', copied: 'Copied', copyFailed: 'Could not copy',
    hosted: 'AI is not available on this web link. It works when you run nooner on your computer with your own keys.',
    noSdk: 'The provider library is not installed. Run: npm install', needGemini: 'Add GEMINI_API_KEY to the .env file, then restart the server.',
    needClaude: 'Sign in with: ant auth login, or add ANTHROPIC_API_KEY to the .env file, then restart the server.',
    e_badRequest: 'Invalid or oversized request', e_model: 'Model not allowed', e_action: 'Unknown action', e_text: 'The text is empty or too long', e_instruction: 'The request is empty or too long', e_type: 'Unsupported type', e_forbidden: 'Rejected', e_unexpected: 'Something went wrong.',
    e_noSdk: 'The provider library is not installed. Run: npm install', e_refusal: 'The model declined this request.', truncated: 'The reply was long and stopped at the limit.',
    e_claudeAuth: 'Your Claude credentials are not valid.', e_claudeRate: 'Claude rate limit reached. Wait a moment.', e_claudeConnect: 'Could not connect to Claude.', e_claude: 'Claude returned an error ({status}).', e_claudeMissing: 'Claude credentials are not set. Use ant auth login or ANTHROPIC_API_KEY.',
    e_geminiMissing: 'Add GEMINI_API_KEY to the .env file, then restart the server.', e_geminiStream: 'Gemini returned an error during the reply.', e_geminiRate: 'Gemini rate limit reached. Wait a moment.', e_gemini: 'Gemini returned an error ({status}). Check the key and model.',
    seedTitle: 'Start here',
    seed: 'This is your notebook. Type `/` on an empty line to add a new kind of block.\n## Try it\n- [ ] Create a new page from the sidebar\n- [ ] Drag the ⋮⋮ handle to reorder blocks\n- [ ] Select text to format it\n- [ ] Switch the language from the top of the sidebar\n> Your pages are saved in this browser only. Back them up from the sidebar.',
    t_meeting: 'Meeting notes', t_meetingBody: '## Attendees\n- \n## Topics\n- \n## Decisions\n- \n## Tasks\n- [ ] ',
    t_week: 'Weekly plan', t_weekBody: '## Top three goals\n1. \n2. \n3. \n## Tasks\n- [ ] \n---\n## End of week review',
    t_study: 'Study notes', t_studyBody: '## Main idea\n> \n## Details\n- \n## Review questions\n- [ ] '
  };

  var ar = {
    search: 'بحث', newPage: 'صفحة جديدة', fromTemplate: 'من قالب', pages: 'الصفحات', favorites: 'المفضلة',
    trash: 'المهملات', backup: 'نسخة احتياطية', restore: 'استيراد نسخة', theme: 'تبديل الوضع الليلي', language: 'التبديل إلى الإنجليزية', otherLanguage: 'English',
    pagesNav: 'الصفحات', showSidebar: 'إظهار الشريط الجانبي', path: 'المسار', ai: '✨ الذكاء الاصطناعي', pageOptions: 'خيارات الصفحة', changeIcon: 'تغيير أيقونة الصفحة',
    untitled: 'بلا عنوان', pageTitle: 'عنوان الصفحة', assistant: '✨ المساعد', close: 'إغلاق', model: 'النموذج',
    improve: 'حسّن الصياغة', fix: 'صحّح الأخطاء', summarize: 'لخّص', continue: 'أكمل الكتابة', translate: 'ترجم (عربي ⇄ إنجليزي)', todos: 'استخرج المهام',
    askPlaceholder: 'اسأل عن الصفحة أو اطلب شيئًا', yourRequest: 'طلبك', send: 'أرسل', stop: 'إيقاف', insert: 'أدرج في الأسفل', replace: 'استبدل النص', copy: 'نسخ',
    privacy: 'عند الإرسال يذهب النص المحدد إلى مزود النموذج المختار.',
    bold: 'غليظ', italic: 'مائل', underline: 'تسطير', strike: 'شطب', code: 'كود', link: 'رابط', askAi: '✨ اسأل',
    saved: 'حُفظ', notSaved: 'لم يُحفظ', saveFailed: 'تعذّر الحفظ: مساحة المتصفح ممتلئة أو محظورة. خذ نسخة احتياطية الآن.',
    deletedPage: '🚫 صفحة محذوفة', addBlock: 'أضف كتلة', blockOptions: 'خيارات الكتلة وسحبها', foldUnfold: 'طي أو فتح', completeTask: 'إنجاز المهمة',
    words: 'كلمة', chars: 'حرف', showSubpages: 'إظهار الصفحات الفرعية', subpageIn: 'صفحة فرعية في',
    ph_text: 'اكتب، أو / للأوامر', ph_h1: 'عنوان كبير', ph_h2: 'عنوان متوسط', ph_h3: 'عنوان صغير', ph_bullet: 'عنصر قائمة', ph_number: 'عنصر قائمة', ph_todo: 'مهمة', ph_toggle: 'عنوان قابل للطي', ph_quote: 'اقتباس', ph_callout: 'ملاحظة', ph_code: 'كود',
    k_text: 'نص', k_h1: 'عنوان 1', k_h2: 'عنوان 2', k_h3: 'عنوان 3', k_todo: 'قائمة مهام', k_bullet: 'قائمة نقطية', k_number: 'قائمة مرقمة', k_toggle: 'قسم قابل للطي', k_quote: 'اقتباس', k_callout: 'ملاحظة بارزة', k_code: 'كود', k_divider: 'فاصل', k_page: 'صفحة فرعية',
    askAiLong: '✨ اسأل الذكاء الاصطناعي', duplicate: 'تكرار', moveUp: 'نقل للأعلى', moveDown: 'نقل للأسفل', indent: 'زيادة المسافة البادئة', outdent: 'تقليل المسافة البادئة', delete: 'حذف', turnInto: 'حوّل إلى', color: 'اللون',
    c_none: 'عادي', c_gray: 'رمادي', c_red: 'أحمر', c_green: 'أخضر', c_blue: 'أزرق', c_yellow: 'خلفية صفراء', c_bluebg: 'خلفية زرقاء',
    linkPrompt: 'رابط يبدأ بـ https://', badLink: 'الرابط غير صالح', confirmTitle: 'تأكيد', confirm: 'تأكيد', ok: 'حسنًا',
    searchPlaceholder: 'ابحث في العناوين والمحتوى', noResults: 'لا نتائج', restoreOne: 'استعادة', deleteForever: 'حذف نهائي',
    confirmDelete: 'حذف «{name}» وكل صفحاتها الفرعية نهائيًا؟ لا يمكن التراجع.', trashEmpty: 'المهملات فارغة', templateDialog: 'صفحة من قالب',
    favAdd: 'أضف إلى المفضلة', favRemove: 'إزالة من المفضلة', duplicatePage: 'تكرار الصفحة', moveTo: 'نقل إلى…', topLevel: 'المستوى الأعلى', moveDialog: 'انقل الصفحة إلى',
    exportMd: 'تنزيل Markdown', toTrash: 'نقل إلى المهملات', movedToTrash: 'نُقلت إلى المهملات', badBackup: 'الملف ليس نسخة احتياطية صالحة',
    confirmImport: 'استبدال كل صفحاتك الحالية بمحتوى النسخة ({n} صفحة)؟', copySuffix: ' (نسخة)', page: 'صفحة', docSuffix: 'nooner',
    scopeSelection: 'النص المظلّل', scopeBlock: 'الكتلة المختارة', scopePage: 'الصفحة كاملة', worksOn: 'يعمل على: ',
    noText: 'لا يوجد نص للعمل عليه', tooLong: 'النص طويل جدًا. ظلّل جزءًا منه.', thinking: 'يفكّر…', cutOff: 'انقطع الرد قبل اكتماله', failed: 'تعذّر الطلب', serverDown: 'الخادم لا يستجيب',
    goBack: 'ارجع إلى الصفحة التي طلبت منها أولًا', inserted: 'أُدرج. Ctrl+Z للتراجع', changed: 'تغيّر النص منذ الطلب. استخدم الإدراج.', replaced: 'استُبدل. Ctrl+Z للتراجع', copied: 'نُسخ', copyFailed: 'تعذّر النسخ',
    hosted: 'الذكاء الاصطناعي غير متاح في رابط الويب هذا. يعمل عند تشغيل nooner على جهازك بمفاتيحك.',
    noSdk: 'مكتبة المزود غير مثبتة. شغّل: npm install', needGemini: 'أضف GEMINI_API_KEY في ملف .env ثم أعد تشغيل الخادم.',
    needClaude: 'سجّل الدخول بالأمر ant auth login، أو أضف ANTHROPIC_API_KEY في ملف .env ثم أعد تشغيل الخادم.',
    e_badRequest: 'طلب غير صالح أو كبير جدًا', e_model: 'نموذج غير مسموح', e_action: 'إجراء غير معروف', e_text: 'النص فارغ أو طويل جدًا', e_instruction: 'الطلب فارغ أو طويل جدًا', e_type: 'نوع غير مدعوم', e_forbidden: 'مرفوض', e_unexpected: 'حدث خطأ غير متوقع.',
    e_noSdk: 'مكتبة المزود غير مثبتة. شغّل: npm install', e_refusal: 'رفض النموذج هذا الطلب.', truncated: 'الرد طويل وانقطع عند الحد الأقصى.',
    e_claudeAuth: 'بيانات دخول Claude غير صحيحة.', e_claudeRate: 'تجاوزت حد الطلبات. انتظر قليلًا.', e_claudeConnect: 'تعذّر الاتصال بـ Claude.', e_claude: 'خطأ من Claude ({status}).', e_claudeMissing: 'لم تُضبط بيانات دخول Claude. استخدم ant auth login أو ANTHROPIC_API_KEY.',
    e_geminiMissing: 'أضف GEMINI_API_KEY في ملف .env ثم أعد تشغيل الخادم.', e_geminiStream: 'خطأ من Gemini أثناء الرد.', e_geminiRate: 'تجاوزت حد الطلبات في Gemini. انتظر قليلًا.', e_gemini: 'خطأ من Gemini ({status}). تحقق من المفتاح والنموذج.',
    seedTitle: 'ابدأ هنا',
    seed: 'هذا دفترك. اكتب `/` في سطر فارغ لإضافة نوع جديد من الكتل.\n## جرّب\n- [ ] أنشئ صفحة جديدة من الشريط الجانبي\n- [ ] اسحب المقبض ⋮⋮ لترتيب الكتل\n- [ ] ظلّل نصًا لتنسيقه\n- [ ] غيّر اللغة من أعلى الشريط الجانبي\n> بياناتك محفوظة في هذا المتصفح فقط. خذ نسخة احتياطية من الشريط الجانبي.',
    t_meeting: 'محضر اجتماع', t_meetingBody: '## الحضور\n- \n## النقاط\n- \n## القرارات\n- \n## المهام\n- [ ] ',
    t_week: 'خطة الأسبوع', t_weekBody: '## أهم ثلاثة أهداف\n1. \n2. \n3. \n## المهام\n- [ ] \n---\n## مراجعة نهاية الأسبوع',
    t_study: 'ملاحظات دراسية', t_studyBody: '## الفكرة الرئيسية\n> \n## التفاصيل\n- \n## أسئلة للمراجعة\n- [ ] '
  };

  var dictionaries = { en: en, ar: ar };
  var current = 'en';

  function t(key, vars) {
    var text = Object.prototype.hasOwnProperty.call(dictionaries[current], key) ? dictionaries[current][key] : key;
    return text.replace(/\{(\w+)\}/g, function (m, name) { return vars && vars[name] !== undefined ? vars[name] : m; });
  }

  /* يطبق اللغة على المستند ونصوصه الثابتة. */
  function apply(lang) {
    current = lang === 'ar' ? 'ar' : 'en';
    if (typeof document === 'undefined') return;
    document.documentElement.lang = current;
    document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
    var each = function (attr, set) {
      document.querySelectorAll('[' + attr + ']').forEach(function (n) { set(n, t(n.getAttribute(attr))); });
    };
    each('data-i18n', function (n, v) { n.textContent = v; });
    each('data-i18n-aria', function (n, v) { n.setAttribute('aria-label', v); });
    each('data-i18n-ph', function (n, v) { n.setAttribute('placeholder', v); });
    each('data-i18n-empty', function (n, v) { n.setAttribute('data-placeholder', v); });
  }

  var api = { t: t, apply: apply, lang: function () { return current; }, dictionaries: dictionaries };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I18n = api;
})(this);
