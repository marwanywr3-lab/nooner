/* نصوص الواجهة. الإنجليزية هي الافتراضية. */
(function (root) {
  'use strict';

  var en = {
    deletedPage: 'Deleted page',
    addIcon: 'Add icon',
    closeTab: 'Close tab',
    newTab: 'New tab',
    back: 'Back',
    forward: 'Forward',
    home: 'Home',
    collapse: 'Show or hide sidebar',
    private: 'Private',
    share: 'Share',
    copyLink: 'Copy link',
    workspace: 'nooner',
    help: 'Help',
    apps: 'Templates',
    templates: 'Templates',
    nav_docs: 'Docs',
    nav_projects: 'Projects',
    nav_tasks: 'Tasks',
    nav_meetings: 'Meetings',
    startTitle: 'Getting started',
    startPage: 'Create a page',
    startFav: 'Star a page',
    startBackup: 'Export a backup',
    linkCopied: 'Link copied. It opens on this device only.',
    pageCopied: 'Page copied as Markdown',
    copyFailed: 'Could not copy',
    help_slash: 'Block menu',
    help_undo: 'Undo',
    localNote: 'Your pages are saved in this browser only.',
    t_doc: 'Document',
    t_docBody: '## Summary\n> \n## Details\n- ',
    t_project: 'Project',
    t_projectBody: '## Goal\n> \n## Milestones\n1. \n2. \n## Next steps\n- [ ] ',
    t_tasks: 'Task list',
    t_tasksBody: '- [ ] \n- [ ] \n- [ ] ',
    search: 'Search', newPage: 'New page', fromTemplate: 'From template', pages: 'Pages', favorites: 'Favorites',
    trash: 'Trash', backup: 'Back up', restore: 'Import backup', theme: 'Toggle dark mode', language: 'Switch to Arabic', otherLanguage: 'العربية',
    pagesNav: 'Pages', showSidebar: 'Show sidebar', path: 'Path', pageOptions: 'Page options', changeIcon: 'Change page icon',
    untitled: 'Untitled', pageTitle: 'Page title', close: 'Close', 
    
    
    bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough', code: 'Code', link: 'Link', 
    saved: 'Saved', notSaved: 'Not saved', saveFailed: 'Could not save: browser storage is full or blocked. Back up now.',
    addBlock: 'Add block', blockOptions: 'Block options and drag', foldUnfold: 'Fold or unfold', completeTask: 'Complete task',
    words: 'words', chars: 'characters', showSubpages: 'Show subpages', subpageIn: 'Subpage in',
    ph_text: 'Write, or type / for commands', ph_h1: 'Heading 1', ph_h2: 'Heading 2', ph_h3: 'Heading 3', ph_bullet: 'List item', ph_number: 'List item', ph_todo: 'To-do', ph_toggle: 'Toggle heading', ph_quote: 'Quote', ph_callout: 'Callout', ph_code: 'Code',
    k_text: 'Text', k_h1: 'Heading 1', k_h2: 'Heading 2', k_h3: 'Heading 3', k_todo: 'To-do list', k_bullet: 'Bulleted list', k_number: 'Numbered list', k_toggle: 'Toggle section', k_quote: 'Quote', k_callout: 'Callout', k_code: 'Code', k_divider: 'Divider', k_page: 'Subpage',
    duplicate: 'Duplicate', moveUp: 'Move up', moveDown: 'Move down', indent: 'Indent', outdent: 'Outdent', delete: 'Delete', turnInto: 'Turn into', color: 'Color',
    c_none: 'Default', c_gray: 'Gray', c_red: 'Red', c_green: 'Green', c_blue: 'Blue', c_yellow: 'Yellow background', c_bluebg: 'Blue background',
    linkPrompt: 'Link starting with https://', badLink: 'That link is not valid', confirmTitle: 'Confirm', confirm: 'Confirm', ok: 'OK',
    searchPlaceholder: 'Search titles and content', noResults: 'No results', restoreOne: 'Restore', deleteForever: 'Delete forever',
    confirmDelete: 'Permanently delete “{name}” and all its subpages? This cannot be undone.', trashEmpty: 'Trash is empty', templateDialog: 'New page from template',
    favAdd: 'Add to favorites', favRemove: 'Remove from favorites', duplicatePage: 'Duplicate page', moveTo: 'Move to…', topLevel: 'Top level', moveDialog: 'Move page to',
    exportMd: 'Download Markdown', toTrash: 'Move to trash', movedToTrash: 'Moved to trash', badBackup: 'That file is not a valid backup',
    confirmImport: 'Replace all your current pages with this backup ({n} pages)?', copySuffix: ' (copy)', page: 'Page', 
    
    copyFailed: 'Could not copy',
    
    
    
    
    
    
    seedTitle: 'Start here',
    seed: 'This is your notebook. Type `/` on an empty line to add a new kind of block.\n## Try it\n- [ ] Create a new page from the sidebar\n- [ ] Drag the ⋮⋮ handle to reorder blocks\n- [ ] Select text to format it\n- [ ] Switch the language from the button at the top\n> Your pages are saved in this browser only. Back them up from the sidebar.',
    t_meeting: 'Meeting notes', t_meetingBody: '## Attendees\n- \n## Topics\n- \n## Decisions\n- \n## Tasks\n- [ ] ',
    t_week: 'Weekly plan', t_weekBody: '## Top three goals\n1. \n2. \n3. \n## Tasks\n- [ ] \n---\n## End of week review',
    t_study: 'Study notes', t_studyBody: '## Main idea\n> \n## Details\n- \n## Review questions\n- [ ] '
  };

  var ar = {
    deletedPage: 'صفحة محذوفة',
    addIcon: 'أضف أيقونة',
    closeTab: 'أغلق التبويب',
    newTab: 'تبويب جديد',
    back: 'رجوع',
    forward: 'تقدم',
    home: 'الرئيسية',
    collapse: 'إظهار أو إخفاء الشريط الجانبي',
    private: 'خاصة',
    share: 'مشاركة',
    copyLink: 'انسخ الرابط',
    workspace: 'nooner',
    help: 'مساعدة',
    apps: 'القوالب',
    templates: 'القوالب',
    nav_docs: 'المستندات',
    nav_projects: 'المشاريع',
    nav_tasks: 'المهام',
    nav_meetings: 'الاجتماعات',
    startTitle: 'ابدأ من هنا',
    startPage: 'أنشئ صفحة',
    startFav: 'أضف صفحة للمفضلة',
    startBackup: 'خذ نسخة احتياطية',
    linkCopied: 'نُسخ الرابط. يفتح على هذا الجهاز فقط.',
    pageCopied: 'نُسخت الصفحة بصيغة Markdown',
    copyFailed: 'تعذّر النسخ',
    help_slash: 'قائمة الكتل',
    help_undo: 'تراجع',
    localNote: 'صفحاتك محفوظة في هذا المتصفح فقط.',
    t_doc: 'مستند',
    t_docBody: '## الملخص\n> \n## التفاصيل\n- ',
    t_project: 'مشروع',
    t_projectBody: '## الهدف\n> \n## المراحل\n1. \n2. \n## الخطوات التالية\n- [ ] ',
    t_tasks: 'قائمة مهام',
    t_tasksBody: '- [ ] \n- [ ] \n- [ ] ',
    search: 'بحث', newPage: 'صفحة جديدة', fromTemplate: 'من قالب', pages: 'الصفحات', favorites: 'المفضلة',
    trash: 'المهملات', backup: 'نسخة احتياطية', restore: 'استيراد نسخة', theme: 'تبديل الوضع الليلي', language: 'التبديل إلى الإنجليزية', otherLanguage: 'English',
    pagesNav: 'الصفحات', showSidebar: 'إظهار الشريط الجانبي', path: 'المسار', pageOptions: 'خيارات الصفحة', changeIcon: 'تغيير أيقونة الصفحة',
    untitled: 'بلا عنوان', pageTitle: 'عنوان الصفحة', close: 'إغلاق', 
    
    
    bold: 'غليظ', italic: 'مائل', underline: 'تسطير', strike: 'شطب', code: 'كود', link: 'رابط', 
    saved: 'حُفظ', notSaved: 'لم يُحفظ', saveFailed: 'تعذّر الحفظ: مساحة المتصفح ممتلئة أو محظورة. خذ نسخة احتياطية الآن.',
    addBlock: 'أضف كتلة', blockOptions: 'خيارات الكتلة وسحبها', foldUnfold: 'طي أو فتح', completeTask: 'إنجاز المهمة',
    words: 'كلمة', chars: 'حرف', showSubpages: 'إظهار الصفحات الفرعية', subpageIn: 'صفحة فرعية في',
    ph_text: 'اكتب، أو / للأوامر', ph_h1: 'عنوان كبير', ph_h2: 'عنوان متوسط', ph_h3: 'عنوان صغير', ph_bullet: 'عنصر قائمة', ph_number: 'عنصر قائمة', ph_todo: 'مهمة', ph_toggle: 'عنوان قابل للطي', ph_quote: 'اقتباس', ph_callout: 'ملاحظة', ph_code: 'كود',
    k_text: 'نص', k_h1: 'عنوان 1', k_h2: 'عنوان 2', k_h3: 'عنوان 3', k_todo: 'قائمة مهام', k_bullet: 'قائمة نقطية', k_number: 'قائمة مرقمة', k_toggle: 'قسم قابل للطي', k_quote: 'اقتباس', k_callout: 'ملاحظة بارزة', k_code: 'كود', k_divider: 'فاصل', k_page: 'صفحة فرعية',
    duplicate: 'تكرار', moveUp: 'نقل للأعلى', moveDown: 'نقل للأسفل', indent: 'زيادة المسافة البادئة', outdent: 'تقليل المسافة البادئة', delete: 'حذف', turnInto: 'حوّل إلى', color: 'اللون',
    c_none: 'عادي', c_gray: 'رمادي', c_red: 'أحمر', c_green: 'أخضر', c_blue: 'أزرق', c_yellow: 'خلفية صفراء', c_bluebg: 'خلفية زرقاء',
    linkPrompt: 'رابط يبدأ بـ https://', badLink: 'الرابط غير صالح', confirmTitle: 'تأكيد', confirm: 'تأكيد', ok: 'حسنًا',
    searchPlaceholder: 'ابحث في العناوين والمحتوى', noResults: 'لا نتائج', restoreOne: 'استعادة', deleteForever: 'حذف نهائي',
    confirmDelete: 'حذف «{name}» وكل صفحاتها الفرعية نهائيًا؟ لا يمكن التراجع.', trashEmpty: 'المهملات فارغة', templateDialog: 'صفحة من قالب',
    favAdd: 'أضف إلى المفضلة', favRemove: 'إزالة من المفضلة', duplicatePage: 'تكرار الصفحة', moveTo: 'نقل إلى…', topLevel: 'المستوى الأعلى', moveDialog: 'انقل الصفحة إلى',
    exportMd: 'تنزيل Markdown', toTrash: 'نقل إلى المهملات', movedToTrash: 'نُقلت إلى المهملات', badBackup: 'الملف ليس نسخة احتياطية صالحة',
    confirmImport: 'استبدال كل صفحاتك الحالية بمحتوى النسخة ({n} صفحة)؟', copySuffix: ' (نسخة)', page: 'صفحة', 
    
    copyFailed: 'تعذّر النسخ',
    
    
    
    
    
    
    seedTitle: 'ابدأ هنا',
    seed: 'هذا دفترك. اكتب `/` في سطر فارغ لإضافة نوع جديد من الكتل.\n## جرّب\n- [ ] أنشئ صفحة جديدة من الشريط الجانبي\n- [ ] اسحب المقبض ⋮⋮ لترتيب الكتل\n- [ ] ظلّل نصًا لتنسيقه\n- [ ] غيّر اللغة من الزر في الأعلى\n> بياناتك محفوظة في هذا المتصفح فقط. خذ نسخة احتياطية من الشريط الجانبي.',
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
