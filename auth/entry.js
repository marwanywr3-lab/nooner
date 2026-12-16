/* يُجمَّع إلى public/vendor/clerk-auth.js بواسطة esbuild (انظر package.json: build:auth).
   يبني Clerk مع واجهته الجاهزة من البداية، لأن واجهة الـ UI تُقرأ من الخيارات عند الإنشاء فقط. */
import { Clerk } from '@clerk/clerk-js';
import { ClerkUI } from '@clerk/ui/entry';

window.NoonerClerk = {
  create(publishableKey) {
    return new Clerk(publishableKey, { ui: { ClerkUI } });
  }
};
