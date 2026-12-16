/* الاتصال بمزودي النماذج. كل مزود مولّد يُخرج {text} ثم {note} اختياريًا. */
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const MAX_TOKENS = 16000;

export const MODELS = {
  'claude-haiku-5-5': 'anthropic',
  'claude-sonnet-5-5': 'anthropic',
  'gemini-3.8-flash': 'google',
  'gemini-4-hydrogen': 'google',
};

export class UserError extends Error {}

async function load(name) {
  try {
    return await import(name);
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND') throw new UserError('مكتبة المزود غير مثبتة. شغّل: npm install');
    throw error;
  }
}

async function* anthropic({ model, system, prompt, signal }) {
  const { default: Anthropic } = await load('@anthropic-ai/sdk');
  try {
    const client = new Anthropic();
    const params = {
      model,
      max_tokens: MAX_TOKENS,
      system,
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: prompt }],
    };
    // Sonnet 5.5: عند رفض الطلب يعيد الخادم تشغيله على نموذج بديل. لا يتوفر هذا لـ Haiku 5.5.
    const stream = model === 'claude-sonnet-5-5'
      ? client.beta.messages.stream(
        { ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { signal })
      : client.messages.stream(params, { signal });
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield { text: event.delta.text };
    }
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw new UserError('رفض النموذج هذا الطلب.');
    if (message.stop_reason === 'max_tokens') yield { note: 'الرد طويل وانقطع عند الحد الأقصى.' };
  } catch (error) {
    if (error instanceof UserError) throw error;
    if (error instanceof Anthropic.AuthenticationError) throw new UserError('بيانات دخول Claude غير صحيحة.');
    if (error instanceof Anthropic.RateLimitError) throw new UserError('تجاوزت حد الطلبات. انتظر قليلًا.');
    if (error instanceof Anthropic.APIConnectionError) throw new UserError('تعذّر الاتصال بـ Claude.');
    if (error instanceof Anthropic.APIError) throw new UserError(`خطأ من Claude (${error.status ?? 'غير معروف'}).`);
    if (/authentication|api[_ ]?key/i.test(error.message)) {
      throw new UserError('لم تُضبط بيانات دخول Claude. استخدم ant auth login أو ANTHROPIC_API_KEY.');
    }
    throw error;
  }
}

async function* google({ model, system, prompt, signal }) {
  const { GoogleGenAI } = await load('@google/genai');
  if (!process.env.GEMINI_API_KEY) throw new UserError('أضف GEMINI_API_KEY في ملف .env ثم أعد تشغيل الخادم.');
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const stream = await ai.interactions.create({
      model,
      input: prompt,
      system_instruction: system,
      store: false, // لا يحفظ Google المحادثة في خدمة Interactions
      stream: true,
    });
    for await (const event of stream) {
      if (signal.aborted) return;
      if (event.event_type === 'error') throw new UserError('خطأ من Gemini أثناء الرد.');
      if (event.event_type === 'step.delta' && event.delta.type === 'text') yield { text: event.delta.text };
    }
  } catch (error) {
    if (error instanceof UserError) throw error;
    if (error.status === 429) throw new UserError('تجاوزت حد الطلبات في Gemini. انتظر قليلًا.');
    if (error.status) throw new UserError(`خطأ من Gemini (${error.status}). تحقق من المفتاح والنموذج.`);
    throw error;
  }
}

export const providers = { anthropic, google };

async function installed(name) {
  try { import.meta.resolve(name); } catch { return false; }
  return true;
}

/* يخبر الواجهة بما هو جاهز دون كشف أي مفتاح. */
export async function status() {
  const profile = existsSync(path.join(homedir(), '.config', 'anthropic'))
    || existsSync(path.join(process.env.APPDATA ?? '', 'Anthropic'));
  return {
    anthropic: {
      sdk: await installed('@anthropic-ai/sdk'),
      key: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || profile),
    },
    google: { sdk: await installed('@google/genai'), key: Boolean(process.env.GEMINI_API_KEY) },
  };
}
