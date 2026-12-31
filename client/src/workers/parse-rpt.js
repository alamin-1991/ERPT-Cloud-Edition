export async function parseRPTInWorker(file, meta, onProgress = () => {}) {
  if (!file) throw new Error('Pilih fail RPT dahulu.');
  const buffer = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./rpt-parser.worker.js', import.meta.url), { type:'module' });
    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let settled = false;
    const finish = callback => value => {
      if (settled) return;
      settled = true;
      worker.terminate();
      callback(value);
    };
    const succeed = finish(resolve);
    const fail = finish(reject);
    worker.onmessage = event => {
      const message = event.data || {};
      if (message.id !== id) return;
      if (message.type === 'progress') onProgress(message.message || 'Sedang membaca fail...');
      else if (message.type === 'done') succeed(message.result);
      else if (message.type === 'error') fail(new Error(message.error || 'Parser gagal membaca fail.'));
    };
    worker.onerror = event => fail(new Error(event.message || 'Web Worker parser tidak dapat dijalankan.'));
    worker.onmessageerror = () => fail(new Error('Keputusan parser tidak dapat dipindahkan daripada Web Worker.'));
    worker.postMessage({ id, fileName:file.name, buffer, meta }, [buffer]);
  });
}
