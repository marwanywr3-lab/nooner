/* يُجمَّع إلى public/vendor/clerk-auth.js بواسطة esbuild (انظر package.json: build:auth).
   Clerk يقرأ خيار الواجهة (ui.ClerkUI) عند load() وليس عند الإنشاء، لذلك نصدّر ClerkUI مع Clerk. */
import { Clerk } from '@clerk/clerk-js';
import { ClerkUI } from '@clerk/ui/entry';

window.NoonerClerk = {
  create(publishableKey) {
    return new Clerk(publishableKey);
  },
  UI: ClerkUI
};
