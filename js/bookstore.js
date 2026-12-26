/* حفظ الدفاتر على هذا الجهاز فقط (IndexedDB): ملفات PDF والكتابة عليها. لا شيء منها يذهب إلى الخادم. */
(function (root) {
  'use strict';
  var K = root.BookCore, dbp = null;

  function db() {
    return dbp || (dbp = new Promise(function (resolve, reject) {
      var r = indexedDB.open('nooner-books', 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore('files', { keyPath: 'id' });                            /* {id, data: Blob} */
        r.result.createObjectStore('ink', { keyPath: 'id' }).createIndex('book', 'book');  /* {id, book, d} */
      };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); dbp = null; }; resolve(r.result); };
      r.onerror = function () { dbp = null; reject(r.error); };
    }));
  }
  function run(store, mode, fn) {
    return db().then(function (d) { return new Promise(function (resolve, reject) {
      var tx = d.transaction(store, mode), out = fn(tx.objectStore(store));
      tx.oncomplete = function () { resolve(out && 'result' in out ? out.result : undefined); };
      tx.onerror = tx.onabort = function () { reject(tx.error || new Error('idb')); };
    }); });
  }
  function get(store, id) { return run(store, 'readonly', function (s) { return s.get(id); }); }
  function inkOf(book) { return run('ink', 'readonly', function (s) { return s.index('book').getAll(book); }); }
  function saveInk(book, id, items) { return run('ink', 'readwrite', function (s) { s.put({ id: id, book: book, d: K.encode(items) }); }); }

  root.BookStore = {
    ink: function (book) { return inkOf(book).then(function (list) { var o = {}; list.forEach(function (r) { o[r.id] = K.decode(r.d); }); return o; }); },
    saveInk: saveInk,
    file: function (id) { return get('files', id).then(function (r) { if (!r) throw new Error('missing'); return r.data instanceof Blob ? r.data : new Blob([r.data], { type: 'application/pdf' }); }); },
    addFile: function (id, data) {
      /* نطلب من المتصفح ألا يمسح الملفات من نفسه عند ضيق المساحة. */
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      return run('files', 'readwrite', function (s) { s.put({ id: id, data: data }); });
    },
    /* نسخ الكتابة إلى أوراق صفحة مكررة. */
    copy: async function (book, pairs) { for (var i = 0; i < pairs.length; i++) { var r = await get('ink', pairs[i][0]); if (r) await saveInk(book, pairs[i][1], K.decode(r.d)); } },
    /* بعد الحذف النهائي. keep: ملفات ما زال دفتر آخر يستعملها. */
    drop: async function (book, files, keep) {
      var recs = await inkOf(book);
      await run('ink', 'readwrite', function (s) { recs.forEach(function (r) { s.delete(r.id); }); });
      await run('files', 'readwrite', function (s) { files.forEach(function (id) { if (keep.indexOf(id) < 0) s.delete(id); }); });
    }
  };
})(window);
