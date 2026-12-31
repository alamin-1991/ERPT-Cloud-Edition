
import { httpServerHandler } from 'cloudflare:node';
import seedCalendar from '../server/data/takwim-johor-2027.json' with { type: 'json' };

// Bina aplikasi Express pada permintaan Worker pertama.
let workerHandlerPromise;

export default {
  async fetch(request, env, ctx) {
    // Salurkan binding sebenar daripada Cloudflare.
    globalThis.__ERPT_CLOUDFLARE_ENV__ = env;
    globalThis.__ERPT_CLOUDFLARE_SEED_CALENDAR__ = seedCalendar;

    // Inisialisasi aplikasi dan D1 dalam konteks permintaan.
    if (!workerHandlerPromise) {
      workerHandlerPromise = (async () => {
        const { app } = await import('../server/index.js');
        app.listen(3000);
        return httpServerHandler({ port: 3000 });
      })();
    }

    const handler = await workerHandlerPromise;
    return handler.fetch(request, env, ctx);
  }
};
