import {release} from 'node:os';
import {macCalendar} from './mac-calendar/bridge.js';

export function calendarConfig(env = process.env) {
  const id = env.ATHENS_GOOGLE_CLIENT_ID?.trim() || '';
  return {
    clientId: /^[\w-]+\.apps\.googleusercontent\.com$/.test(id) ? id : '',
    mac: process.platform === 'darwin' && Number(release().split('.')[0]) >= 23
  };
}

export function calendarHandler({config = calendarConfig(), run = macCalendar} = {}) {
  return async (req, res, pathname) => {
    if (!pathname.startsWith('/api/calendar/')) return false;
    const reply = (status, body) => {
      res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
      res.end(JSON.stringify(body));
      return true;
    };
    if (pathname === '/api/calendar/config' && req.method === 'GET') return reply(200, config);
    if (pathname !== '/api/calendar/mac' || !config.mac) return reply(404, {error:'Mac calendars unavailable.'});
    const {host, origin} = req.headers;
    if (req.method !== 'POST' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
        origin !== 'http://' + host || req.headers['x-athens-calendar'] !== '1') {
      return reply(403, {error:'Forbidden'});
    }
    let args;
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) throw Error();
      }
      const {action, id, start, end} = JSON.parse(body);
      if (action === 'list') args = ['list'];
      else if (action === 'week' && typeof id === 'string' && id && !id.includes('\0') &&
               Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
               end > start && end - start <= 8 * 86400 && Math.abs(start) < 8640000000000) {
        args = ['week', id, String(start), String(end)];
      } else throw Error();
    } catch {
      return reply(400, {error:'Invalid calendar request.'});
    }
    try {
      const result = await run(args);
      return reply(result.error ? 403 : 200, result);
    } catch {
      return reply(503, {error:'Athens could not start the Mac calendar helper. Check that Xcode Command Line Tools are installed and try again.'});
    }
  };
}
