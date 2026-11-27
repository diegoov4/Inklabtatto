// Base de datos SQLite dentro de un Durable Object (consistencia fuerte, sin servicios extra).
// Expone una interfaz compatible con D1: db.prepare(sql).bind(...).first() / .all() / .run()
import { DurableObject } from 'cloudflare:workers';
import { SCHEMA, MIGRATIONS } from './schema.js';

export class Store extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      for (const stmt of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) this.sql.exec(stmt);
      for (const m of MIGRATIONS) { try { this.sql.exec(m); } catch { /* ya aplicada */ } }
    });
  }

  query(sql, params = []) {
    const cur = this.sql.exec(sql, ...params);
    const results = cur.toArray();
    const changes = cur.rowsWritten;
    const last = /^\s*insert/i.test(sql) ? this.sql.exec('SELECT last_insert_rowid() AS id').one().id : null;
    return { results, meta: { changes, last_row_id: last } };
  }
}

export function makeDB(env) {
  const stub = env.STORE.get(env.STORE.idFromName('main'));
  const run = (sql, params) => stub.query(sql, params);
  return {
    prepare(sql) {
      let params = [];
      const st = {
        bind(...p) { params = p.map((v) => (v === undefined ? null : v)); return st; },
        async first() { const r = await run(sql, params); return r.results[0] || null; },
        async all() { return run(sql, params); },
        async run() { return run(sql, params); },
      };
      return st;
    },
  };
}
