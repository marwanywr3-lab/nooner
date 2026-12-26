# nooner

A block-based notes app with nested pages and page tabs. Dark by default with a light theme, English by default with Arabic (RTL) as an option, on desktop, tablet and phone. No database: your pages are saved in your browser.

**Open it:** https://marwanywr3-lab.github.io/nooner/

Your pages stay on the device and browser you wrote them in. Back them up from the menu at the bottom of the sidebar; clearing browser data deletes them.

## Run locally
Requires Node 22+. There is nothing to install.

```powershell
npm start
```

Then open http://localhost:4180

## Test
```powershell
npm test
```

## Icons
[Lucide](https://lucide.dev), ISC license (`public/js/icons.LICENSE.txt`).

## LINA Correct

تثبيت القلم لحظة بعد الرسم يرتب ما رُسم. الأشكال تُعرف على الجهاز (`public/js/shapes.js`)، والكتابة تُقرأ في الخادم (`worker/correct.js`) بنموذج Claude Haiku 5.5 ثم تُكتب بخط Playpen Sans Arabic كخطوط قلم.
يحتاج الخادم سرًا باسم `ANTHROPIC_API_KEY` (Cloudflare ← الـ Worker ← Settings ← Variables and Secrets). بدونه تعمل الأشكال فقط. الحد 200 تحويل يوميًا لكل مستخدم.
