// What the AI works out for a place is kept in this browser, so it is only ever worked out once.
// 'notes' holds small answers (photo readings, which model fits a landmark, "nothing suitable"), 'files' holds the model files.
const V = 'v5:', DAY = 864e5; let db;
const open = () => db ||= new Promise((ok, no) => { const q = indexedDB.open('mirror-world', 1); q.onupgradeneeded = () => { q.result.createObjectStore('notes'); q.result.createObjectStore('files'); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const run = async (s, mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export async function recall(key) { try { const v = await run('notes', 'readonly', s => s.get(V + key)); return v && (!v.till || v.till > Date.now()) ? v : null; } catch { return null; } }
export async function keep(key, v, days = 0) { try { await run('notes', 'readwrite', s => s.put({ ...v, at: Date.now(), till: days && Date.now() + days * DAY }, V + key)); return true; } catch { return false; } }
export async function all(prefix) { try { return await run('notes', 'readonly', s => s.getAll(IDBKeyRange.bound(V + prefix, V + prefix + '\uffff'))); } catch { return []; } }
export async function file(uid) { try { return await run('files', 'readonly', s => s.get(uid)) || null; } catch { return null; } }
// saves a model file; the longest unused landmarks make room when the space for them runs out
export async function keepFile(uid, buf, room) { const L = (await all('model:')).sort((a, b) => a.at - b.at); let sum = L.reduce((s, e) => s + e.size, buf.byteLength); const drop = async e => { sum -= e.size; await run('notes', 'readwrite', s => s.delete(V + 'model:' + e.key)); await run('notes', 'readwrite', s => s.delete(V + (e.span ? 'spans:' : 'done:') + e.area)); await run('files', 'readwrite', s => s.delete(e.uid)); };
  try { while (sum > room && L.length) await drop(L.shift()); for (;;) try { await run('files', 'readwrite', s => s.put(buf, uid)); return true; } catch (e) { if (!L.length) throw e; await drop(L.shift()); } } catch { return false; } }
