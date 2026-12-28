import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import seedCalendar from '../server/data/takwim-johor-2027.json' with { type: 'json' };

// Workers provides bindings through this environment object. The existing
// Express application is loaded only after the bindings are available.
globalThis.__ERPT_CLOUDFLARE_ENV__ = env;
globalThis.__ERPT_CLOUDFLARE_SEED_CALENDAR__ = seedCalendar;

const { app } = await import('../server/index.js');
app.listen(3000);

export default httpServerHandler({ port: 3000 });
