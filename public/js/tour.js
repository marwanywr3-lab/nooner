/* شرح الموقع بالصور والكلام. يظهر مرة واحدة على كل جهاز، ويُفتح من المساعدة أو الإعدادات متى أردت.
   الصور رسومات صغيرة للواجهة نفسها، فتتبع اللغة والوضع (داكن أو فاتح) بلا ملفات إضافية. */
(function () {
  'use strict';
  var N = window.Nooner, KEY = 'nooner.tour.v1';
  var T = {
    ar: {
      tour: 'شرح الموقع', next: 'التالي', prev: 'السابق', done: 'ابدأ الاستخدام', skip: 'تخطي', step: '{n} من {all}', lang: 'English',
      s1: 'أهلًا بك في nooner', p1: 'اكتب في أي صفحة، واضغط / لتضيف عنوانًا أو مهمة أو جدولًا. الصفحات كلها في القائمة الجانبية.',
      s2: 'يومي: كل مهامك في مكان واحد', p2: 'اكتب "أكلم سارة بكرة الساعة 5" ويفهم الموعد. "يومي" يجمع المتأخرة ومهام اليوم من كل صفحاتك.',
      s3: 'التقط الفكرة بسرعة', p3: 'اضغط Ctrl+J من أي مكان، أو افتح الأوامر من القائمة. الفكرة تنحفظ في صفحة "الوارد" وترتبها بعدين.',
      s4: 'تذكيرات في وقتها', p4: 'شغّلها من الإعدادات واسمح بالإشعارات. سجّل دخولك لتوصلك حتى والموقع مقفل، وعلى الآيفون أضف الموقع للشاشة الرئيسية أولًا.',
      s5: 'خصوصيتك وأمان كتابتك', p5: 'من زر (•••) أعلى الصفحة: ترجع لنسخة سابقة، أو تقفلها بكلمة مرور. انتبه: كلمة المرور المنسية لا تُسترجع.',
      s6: 'LINA تساعدك', p6: 'اطلب منها تلخص أو ترتب، أو تحوّل ملاحظتك إلى مهام بمواعيد. تحتاج تسجيل دخول.',
      a1: 'خطة الأسبوع', a2: 'عنوان', a3: 'مهمة', a4: 'جدول', d1: 'أكلم سارة', d2: 'بكرة، 5:00 م', d3: 'تسليم التقرير', d4: 'اليوم', d5: 'دفع الإيجار', d6: 'كل شهر',
      c1: 'فكرة للمشروع الجديد', c2: 'الوارد', r1: 'موعد الطبيب', r2: 'nooner، الآن', h1: 'سجل النسخ', h2: 'قفل بكلمة مرور', h3: 'أمس، 9:40 م',
      l1: 'حوّل ملاحظتي إلى مهام', l2: 'تم. أضفت 3 مهام بمواعيدها.'
    },
    en: {
      tour: 'Site tour', next: 'Next', prev: 'Back', done: 'Start using it', skip: 'Skip', step: '{n} of {all}', lang: 'العربية',
      s1: 'Welcome to nooner', p1: 'Write on any page, and press / to add a heading, a task or a table. All your pages are in the side menu.',
      s2: 'My Day: all your tasks in one place', p2: 'Type "call Sara tomorrow at 5pm" and the date is understood. My Day gathers overdue and today\'s tasks from every page.',
      s3: 'Catch a thought quickly', p3: 'Press Ctrl+J anywhere, or open Commands from the menu. It is saved to your Inbox page to sort later.',
      s4: 'Reminders on time', p4: 'Turn them on in Settings and allow notifications. Sign in to get them when the site is closed. On iPhone, add the site to the Home Screen first.',
      s5: 'Your privacy and your writing', p5: 'From the (•••) button at the top of a page: go back to an earlier version, or lock it with a password. A forgotten password cannot be recovered.',
      s6: 'LINA helps you', p6: 'Ask it to summarize or tidy up, or to turn your note into tasks with dates. Needs sign-in.',
      a1: 'Week plan', a2: 'Heading', a3: 'Task', a4: 'Table', d1: 'Call Sara', d2: 'Tomorrow, 5:00 PM', d3: 'Send the report', d4: 'Today', d5: 'Pay rent', d6: 'Every month',
      c1: 'An idea for the new project', c2: 'Inbox', r1: 'Doctor appointment', r2: 'nooner, now', h1: 'Page history', h2: 'Lock with a password', h3: 'Yesterday, 9:40 PM',
      l1: 'Turn my note into tasks', l2: 'Done. I added 3 tasks with their dates.'
    }
  };
  function t(k) { return T[window.I18n.lang()][k]; }

  function el(tag, cls, kids, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    (kids || []).forEach(function (k) { n.appendChild(k); });
    return n;
  }
  function ico(name, size) { return window.Icons.icon(name, size || 16); }
  function text(k, cls) { return el('span', cls, null, t(k)); }
  function line(cls, kids) { return el('div', 'tour-line' + (cls ? ' ' + cls : ''), kids); }
  function box() { return el('span', 'tour-box'); }
  function card(kids) { return el('div', 'tour-card', kids); }

  var SLIDES = [
    ['s1', 'p1', function () { return card([line('tour-h', [ico('file-text'), text('a1')]), line('', [el('kbd', '', null, '/')]), card([line('', [ico('type'), text('a2')]), line('on', [ico('square-check'), text('a3')]), line('', [ico('table'), text('a4')])])]); }],
    ['s2', 'p2', function () {
      var task = function (name, when, icon, cls) { return line('', [box(), text(name, 'tour-grow'), el('span', 'tour-chip' + (cls || ''), [ico(icon, 13), text(when)])]); };
      return card([line('tour-h', [ico('sun'), el('span', '', null, N && window.I18n.t('myDay'))]), task('d1', 'd2', 'calendar'), task('d3', 'd4', 'calendar'), task('d5', 'd6', 'repeat')]);
    }],
    ['s3', 'p3', function () { return el('div', 'tour-stack', [line('tour-keys', [el('kbd', '', null, 'Ctrl'), el('kbd', '', null, 'J')]), card([line('tour-field', [text('c1')]), line('tour-end', [el('span', 'tour-chip', [ico('inbox', 13), text('c2')])])])]); }],
    ['s4', 'p4', function () { return el('div', 'tour-stack', [el('div', 'tour-bell', [ico('bell', 40)]), card([line('', [ico('calendar'), el('div', 'tour-grow', [el('strong', '', null, t('r1')), el('small', '', null, t('r2'))])])])]); }],
    ['s5', 'p5', function () { return el('div', 'tour-stack', [card([line('tour-h', [el('span', 'tour-grow'), el('span', 'tour-dots', null, '•••')]), line('', [ico('history'), text('h1', 'tour-grow'), el('small', '', null, t('h3'))]), line('on', [ico('lock'), text('h2')])])]); }],
    ['s6', 'p6', function () {
      var logo = el('img', 'tour-lina'); logo.src = 'icons/lina.png'; logo.alt = '';
      return card([line('tour-end', [text('l1', 'tour-bubble me')]), line('', [logo, text('l2', 'tour-bubble')])]);
    }]
  ];

  var dialog = el('dialog', 'tour'), at = 0;
  dialog.id = 'tour';
  document.body.appendChild(dialog);

  function btn(label, cls, run) {
    var b = el('button', cls, null, label);
    b.type = 'button';
    b.addEventListener('click', run);
    return b;
  }
  function draw() {
    var s = SLIDES[at], last = at === SLIDES.length - 1, pic = el('div', 'tour-pic', [s[2]()]);
    pic.setAttribute('aria-hidden', 'true');
    var title = el('h3', '', null, t(s[0]));
    title.id = 'tourTitle';
    dialog.setAttribute('aria-labelledby', 'tourTitle');
    dialog.textContent = '';
    dialog.appendChild(el('div', 'tour-top', [el('small', 'muted', null, t('step').replace('{n}', at + 1).replace('{all}', SLIDES.length)),
      btn(t('lang'), 'btn', function () { N.language(); draw(); }), btn(t('skip'), 'tour-skip', close)]));
    dialog.appendChild(pic);
    dialog.appendChild(title);
    dialog.appendChild(el('p', '', null, t(s[1])));
    var dots = el('div', 'tour-steps', SLIDES.map(function (_, i) { return el('i', i === at ? 'on' : ''); }));
    var back = btn(t('prev'), 'btn', function () { go(-1); });
    back.style.visibility = at ? 'visible' : 'hidden';
    var next = btn(t(last ? 'done' : 'next'), 'btn primary', function () { if (last) close(); else go(1); });
    dialog.appendChild(el('div', 'tour-foot', [back, dots, next]));
    if (dialog.open) next.focus();
  }
  function go(d) { at = Math.max(0, Math.min(SLIDES.length - 1, at + d)); draw(); }
  function remember() { try { localStorage.setItem(KEY, 'seen'); } catch (e) { /* التخزين ممتلئ */ } }
  function close() { dialog.close(); }
  function open() {
    var other = document.getElementById('dialog');
    if (other.open) other.close();
    at = 0; draw();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.tour-foot .primary').focus();
  }
  dialog.addEventListener('close', remember);
  dialog.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var forward = e.key === (document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    e.preventDefault();
    go(forward ? 1 : -1);
  });

  window.NoonerTour = { open: open, label: function () { return t('tour'); } };

  /* أول زيارة فقط، ولا نقاطع من جاء لغرض محدد: رابط صفحة، أو التقاط سريع، أو "يومي". */
  var seen = null;
  try { seen = localStorage.getItem(KEY); } catch (e) { seen = 'seen'; }
  if (!seen && !location.hash && !document.querySelector('.wk-modal') && document.getElementById('day').hidden) open();
})();
