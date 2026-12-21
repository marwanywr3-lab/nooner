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
    k_table: 'Table', k_database: 'Task board / database', k_image: 'Image', k_bookmark: 'Link bookmark', k_timer: 'Focus timer', k_link: 'Link to a page',
    ph_table: 'Table', ph_database: 'Database', ph_image: 'Image', ph_bookmark: 'Link', ph_timer: 'Timer',
    w_name: 'Name', w_status: 'Status', w_priority: 'Priority', w_due: 'Due', w_s1: 'To do', w_s2: 'In progress', w_s3: 'Done', w_p1: 'Low', w_p2: 'Medium', w_p3: 'High',
    w_addItem: 'New item', w_addCol: 'Add column', w_addRow: 'Add row', w_delRow: 'Delete row', w_delCol: 'Delete column', w_renameCol: 'Rename column',
    w_viewTable: 'Table', w_viewBoard: 'Board', w_viewCal: 'Calendar', w_noStatus: 'No status', w_colName: 'Column name', w_colType: 'Type',
    w_tText: 'Text', w_tSelect: 'Select', w_tNumber: 'Number', w_tDate: 'Date', w_tCheck: 'Checkbox', w_options: 'Options, separated by commas',
    w_today: 'Today', w_untitledItem: 'Untitled', w_noDate: 'No date', w_cancel: 'Cancel', w_unscheduled: 'No due date', w_deleteItem: 'Delete item',
    w_header: 'Header row', w_clearCell: 'Clear',
    w_chooseImage: 'Choose an image', w_imageUrl: 'Or paste an image link (https)', w_caption: 'Caption', w_imageBig: 'The image is too large, even after compression', w_imageBad: 'Could not read this image',
    w_pasteLink: 'Paste a link and press Enter', w_linkTitle: 'Title (optional)', w_openLink: 'Open link',
    w_focus: 'Focus timer', w_start: 'Start', w_pause: 'Pause', w_reset: 'Reset', w_min: 'min', w_timeUp: 'Time is up',
    w_newBoard: 'New whiteboard', w_board: 'Whiteboard', w_pickPage: 'Link to a page',
    w_toolSelect: 'Select', w_toolHand: 'Pan', w_toolSticky: 'Sticky note', w_toolRect: 'Rectangle', w_toolEllipse: 'Ellipse', w_toolTriangle: 'Triangle',
    w_toolDiamond: 'Diamond', w_toolStar: 'Star', w_toolArrow: 'Arrow', w_toolLine: 'Line', w_toolText: 'Text', w_toolPen: 'Pen', w_toolConnect: 'Connector',
    w_toolEraser: 'Eraser', w_toolImage: 'Image', w_toolMarker: 'Marker', w_toolHighlighter: 'Highlighter', w_toolBrush: 'Brush', w_toolPencil: 'Pencil',
    w_fit: 'Fit to content', w_zoomIn: 'Zoom in', w_zoomOut: 'Zoom out', w_front: 'Bring to front', w_back: 'Send to back', w_lock: 'Lock', w_unlock: 'Unlock',
    w_fill: 'Fill', w_color: 'Color', w_size: 'Size', w_empty: 'Double-click to add a note, or pick a tool on the left',
    w_toTasks: 'Turn sticky notes into tasks', w_tasksCreated: 'Created a task board with {n} items', w_noSticky: 'This board has no sticky notes',
    w_exportPng: 'Download PNG', w_printPdf: 'Print or save as PDF', w_boardCount: '{n} items',
    t_board: 'Brainstorm board', t_boardBody: 'Problem|Ideas|Next steps|Risks', t_tracker: 'Project tracker', t_trackerBody: '## Project tracker\nTrack work as cards, a table, or on a calendar.',
    nav_boards: 'Boards',
    k_command: 'Shell commands', k_filetree: 'File tree', ph_command: 'Commands', ph_filetree: 'File tree',
    w_addCmd: 'Add command', w_copy: 'Copy', w_copied: 'Copied', w_cmdPh: 'command', w_preset: 'Preset', w_pNode: 'Node app', w_pPy: 'Python package', w_pWeb: 'Web app',
    w_files: '{n} entries', w_treePh: 'Describe folders and files, one per line', w_total: 'Total',
    w_type: 'Type', w_points: 'Points', w_feature: 'feature', w_bugT: 'bug', w_chore: 'chore', w_backlog: 'Backlog', w_doing: 'In progress', w_review: 'Review',
    w_open: 'Open', w_investigating: 'Investigating', w_fixed: 'Fixed', w_severity: 'Severity', w_sLow: 'Low', w_sMed: 'Medium', w_sHigh: 'High', w_sCrit: 'Critical', w_reported: 'Reported',
    w_method: 'Method', w_path: 'Path', w_desc: 'Description', w_auth: 'Auth',
    t_dev: 'Dev plan', t_devBody: '## Goal\nOne sentence: what are we building and for whom?\n## Requirements\n- [ ] \n## Architecture\n- Stack: \n- Data model: \n- Key modules: \n## Milestones\n1. \n2. \n3. \n## Risks\n- \n## Test plan\n- [ ] Unit tests\n- [ ] Integration tests\n- [ ] Manual check\n## Definition of done\n- [ ] Tests pass\n- [ ] Code reviewed\n- [ ] Deployed',
    t_sprint: 'Sprint board', t_sprintBody: '## Sprint goal\nWhat must be true at the end of this sprint?',
    t_api: 'API plan', t_apiBody: '## API plan\nList every endpoint before writing code.',
    t_release: 'Release checklist', t_releaseBody: '## Before release\n- [ ] All tests pass\n- [ ] Changelog written\n- [ ] Version bumped\n- [ ] Migrations reviewed\n## Release\n- [ ] Tag and publish\n- [ ] Deploy\n- [ ] Smoke test\n## After release\n- [ ] Monitor errors\n- [ ] Announce',
    t_bug: 'Bug tracker', t_bugBody: '## Bug tracker\nOne row per bug: steps to reproduce, severity, status.',
    nav_dev: 'Dev plan', nav_sprint: 'Sprint board',
    term_mode: 'Terminal mode', term_normal: 'Normal mode', term_welcome: 'nooner terminal. Type help for commands.',
    term_help: 'ls                 list pages\nopen <n|title>     open a page\nnew [title]        new page\nboard              new whiteboard\ndev | sprint | api | bug | release   dev templates\nfind <text>        search pages\nrm <n|title>       move a page to trash\ntheme              toggle light/dark\nclear              clear output\nexit               leave terminal mode',
    term_unknown: 'command not found: {c}', term_opened: 'opened: {t}', term_none: 'no match for "{q}"', term_created: 'created: {t}', term_trashed: 'moved to trash: {t}', term_empty: '(no pages)',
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
    k_table: 'جدول', k_database: 'لوحة مهام / قاعدة بيانات', k_image: 'صورة', k_bookmark: 'رابط', k_timer: 'مؤقّت تركيز', k_link: 'رابط لصفحة',
    ph_table: 'جدول', ph_database: 'قاعدة بيانات', ph_image: 'صورة', ph_bookmark: 'رابط', ph_timer: 'مؤقّت',
    w_name: 'الاسم', w_status: 'الحالة', w_priority: 'الأولوية', w_due: 'الاستحقاق', w_s1: 'للتنفيذ', w_s2: 'قيد التنفيذ', w_s3: 'تم', w_p1: 'منخفضة', w_p2: 'متوسطة', w_p3: 'عالية',
    w_addItem: 'عنصر جديد', w_addCol: 'إضافة عمود', w_addRow: 'إضافة صف', w_delRow: 'حذف الصف', w_delCol: 'حذف العمود', w_renameCol: 'إعادة تسمية العمود',
    w_viewTable: 'جدول', w_viewBoard: 'لوحة', w_viewCal: 'تقويم', w_noStatus: 'بلا حالة', w_colName: 'اسم العمود', w_colType: 'النوع',
    w_tText: 'نص', w_tSelect: 'اختيار', w_tNumber: 'رقم', w_tDate: 'تاريخ', w_tCheck: 'خانة', w_options: 'الخيارات، افصل بينها بفاصلة',
    w_today: 'اليوم', w_untitledItem: 'بلا عنوان', w_noDate: 'بلا تاريخ', w_cancel: 'إلغاء', w_unscheduled: 'بلا موعد', w_deleteItem: 'حذف العنصر',
    w_header: 'صف العناوين', w_clearCell: 'مسح',
    w_chooseImage: 'اختر صورة', w_imageUrl: 'أو الصق رابط صورة (https)', w_caption: 'وصف الصورة', w_imageBig: 'الصورة كبيرة حتى بعد الضغط', w_imageBad: 'ما قدرت أقرأ هذي الصورة',
    w_pasteLink: 'الصق الرابط واضغط Enter', w_linkTitle: 'العنوان (اختياري)', w_openLink: 'فتح الرابط',
    w_focus: 'مؤقّت التركيز', w_start: 'ابدأ', w_pause: 'إيقاف مؤقت', w_reset: 'إعادة', w_min: 'د', w_timeUp: 'انتهى الوقت',
    w_newBoard: 'لوح جديد', w_board: 'لوح', w_pickPage: 'رابط لصفحة',
    w_toolSelect: 'تحديد', w_toolHand: 'تحريك اللوح', w_toolSticky: 'ورقة ملاحظة', w_toolRect: 'مستطيل', w_toolEllipse: 'دائرة', w_toolTriangle: 'مثلث',
    w_toolDiamond: 'معين', w_toolStar: 'نجمة', w_toolArrow: 'سهم', w_toolLine: 'خط', w_toolText: 'نص', w_toolPen: 'قلم', w_toolConnect: 'موصّل',
    w_toolEraser: 'ممحاة', w_toolImage: 'صورة', w_toolMarker: 'ماركر', w_toolHighlighter: 'هايلايتر', w_toolBrush: 'فرشاة', w_toolPencil: 'رصاص',
    w_fit: 'ملاءمة المحتوى', w_zoomIn: 'تكبير', w_zoomOut: 'تصغير', w_front: 'إلى الأمام', w_back: 'إلى الخلف', w_lock: 'قفل', w_unlock: 'فك القفل',
    w_fill: 'تعبئة', w_color: 'اللون', w_size: 'السماكة', w_empty: 'انقر مرتين لإضافة ملاحظة، أو اختر أداة من الشريط',
    w_toTasks: 'حوّل الملاحظات إلى مهام', w_tasksCreated: 'أنشأت لوحة مهام فيها {n} عنصر', w_noSticky: 'ما في ملاحظات لاصقة في هذا اللوح',
    w_exportPng: 'تنزيل PNG', w_printPdf: 'طباعة أو حفظ PDF', w_boardCount: '{n} عنصر',
    t_board: 'لوح عصف ذهني', t_boardBody: 'المشكلة|الأفكار|الخطوات القادمة|المخاطر', t_tracker: 'متابعة مشروع', t_trackerBody: '## متابعة مشروع\nتابع شغلك كبطاقات أو جدول أو تقويم.',
    nav_boards: 'الألواح',
    k_command: 'أوامر الشيل', k_filetree: 'شجرة الملفات', ph_command: 'أوامر', ph_filetree: 'شجرة الملفات',
    w_addCmd: 'إضافة أمر', w_copy: 'نسخ', w_copied: 'تم النسخ', w_cmdPh: 'الأمر', w_preset: 'قالب جاهز', w_pNode: 'تطبيق Node', w_pPy: 'حزمة Python', w_pWeb: 'تطبيق ويب',
    w_files: '{n} عنصر', w_treePh: 'اكتب المجلدات والملفات، كل واحد في سطر', w_total: 'المجموع',
    w_type: 'النوع', w_points: 'النقاط', w_feature: 'ميزة', w_bugT: 'خطأ', w_chore: 'صيانة', w_backlog: 'المؤجل', w_doing: 'قيد التنفيذ', w_review: 'مراجعة',
    w_open: 'مفتوح', w_investigating: 'قيد الفحص', w_fixed: 'تم الحل', w_severity: 'الخطورة', w_sLow: 'منخفضة', w_sMed: 'متوسطة', w_sHigh: 'عالية', w_sCrit: 'حرجة', w_reported: 'تاريخ البلاغ',
    w_method: 'الطريقة', w_path: 'المسار', w_desc: 'الوصف', w_auth: 'التوثيق',
    t_dev: 'خطة برمجة', t_devBody: '## الهدف\nجملة وحدة: وش نبني ولمن؟\n## المتطلبات\n- [ ] \n## البنية\n- التقنيات: \n- نموذج البيانات: \n- الوحدات الأساسية: \n## المراحل\n1. \n2. \n3. \n## المخاطر\n- \n## خطة الاختبار\n- [ ] اختبارات الوحدة\n- [ ] اختبارات التكامل\n- [ ] فحص يدوي\n## تعريف الإنجاز\n- [ ] الاختبارات تنجح\n- [ ] مراجعة الكود\n- [ ] النشر',
    t_sprint: 'لوحة سبرنت', t_sprintBody: '## هدف السبرنت\nوش لازم يكون جاهز بنهاية هذا السبرنت؟',
    t_api: 'تخطيط API', t_apiBody: '## تخطيط API\nاكتب كل نقطة نهاية قبل ما تبدأ الكود.',
    t_release: 'قائمة الإصدار', t_releaseBody: '## قبل الإصدار\n- [ ] كل الاختبارات تنجح\n- [ ] كتابة سجل التغييرات\n- [ ] رفع رقم النسخة\n- [ ] مراجعة الترحيلات\n## الإصدار\n- [ ] وسم ونشر\n- [ ] النشر على الخادم\n- [ ] فحص سريع\n## بعد الإصدار\n- [ ] مراقبة الأخطاء\n- [ ] الإعلان',
    t_bug: 'متابعة الأخطاء', t_bugBody: '## متابعة الأخطاء\nصف لكل خطأ: خطوات التكرار والخطورة والحالة.',
    nav_dev: 'خطة برمجة', nav_sprint: 'لوحة سبرنت',
    term_mode: 'وضع التيرمنال', term_normal: 'الوضع العادي', term_welcome: 'تيرمنال nooner. اكتب help لعرض الأوامر.',
    term_help: 'ls                 عرض الصفحات\nopen <n|title>     فتح صفحة\nnew [title]        صفحة جديدة\nboard              لوح جديد\ndev | sprint | api | bug | release   قوالب البرمجة\nfind <text>        بحث في الصفحات\nrm <n|title>       نقل صفحة للمهملات\ntheme              تبديل فاتح/داكن\nclear              مسح الشاشة\nexit               الخروج من وضع التيرمنال',
    term_unknown: 'الأمر غير موجود: {c}', term_opened: 'تم الفتح: {t}', term_none: 'ما لقيت "{q}"', term_created: 'تم الإنشاء: {t}', term_trashed: 'نُقلت للمهملات: {t}', term_empty: '(ما فيه صفحات)',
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
