import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import I18n from '../public/js/i18n.js';
import C from '../public/js/core.js';
import Icons from '../public/js/icons.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const { en, ar } = I18n.dictionaries;

test('الإنجليزية هي الافتراضية والعربية خيار', () => {
  assert.equal(C.defaultState().lang, 'en');
  assert.equal(C.normalize({ pages: {}, lang: 'ar' }).lang, 'ar');
  assert.equal(C.normalize({ pages: {}, lang: 'fr' }).lang, 'en');
  assert.equal(I18n.t('newPage'), 'New page');
  I18n.apply('ar');
  assert.equal(I18n.t('newPage'), 'صفحة جديدة');
  I18n.apply('en');
});

test('القاموسان متطابقان في المفاتيح', () => {
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
});

test('كل مفتاح مستعمل موجود في القاموس', () => {
  const used = new Set();
  for (const m of read('public/index.html').matchAll(/data-i18n(?:-aria|-ph|-empty)?="(\w+)"/g)) used.add(m[1]);
  for (const m of read('public/js/app.js').matchAll(/\bt\('(\w+)'[,)]/g)) used.add(m[1]);
  for (const m of read('public/js/app.js').matchAll(/(?:nav|key): '((?:nav|t)_\w+)'/g)) used.add(m[1]).add(m[1].startsWith('t_') ? `${m[1]}Body` : m[1]);
  for (const type of C.TYPES) used.add(`k_${type}`);
  for (const type of C.TYPES.filter((x) => x !== 'divider' && x !== 'page')) used.add(`ph_${type}`);
  assert.ok(used.size > 80);
  assert.deepEqual([...used].filter((key) => !(key in en)), []);
});

test('كل أيقونة مستعملة موجودة، ولا رموز تعبيرية في الواجهة', () => {
  const sources = ['public/index.html', 'public/js/app.js'].map(read).join('\n');
  const used = [...C.ICONS];
  for (const m of sources.matchAll(/(?:data-icon="|icon: ')([a-z0-9-]+)/g)) used.push(m[1]);
  assert.deepEqual(used.filter((name) => !(name in Icons.PATHS)), []);
  assert.doesNotMatch(sources + read('public/js/i18n.js'), /\p{Extended_Pictographic}/u);
});
