import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { openDatabase, quoteIdentifier, timestampToIso } from '../src/db/database.js';
import { type TestDatabase, testEngines } from './helpers/databases.js';

describe('timestampToIso', () => {
  it.each([
    ['2026-11-30 14:03:12.481+00', '2026-11-30T14:03:12.481Z'],
    ['2026-11-30 14:03:12+00', '2026-11-30T14:03:12.000Z'],
    ['2026-11-30 15:03:12.481234+01', '2026-11-30T14:03:12.481Z'],
    ['2026-11-30 09:33:12.481-04:30', '2026-11-30T14:03:12.481Z'],
    ['1900-01-01 00:19:32+00:19:32', '1900-01-01T00:00:00.000Z'],
  ])('converts %s', (text, iso) => {
    expect(timestampToIso(text)).toBe(iso);
  });

  it('rejects text that is not a timestamp', () => {
    expect(() => timestampToIso('yesterday')).toThrow(/Unexpected timestamp/);
  });
});

describe('quoteIdentifier', () => {
  it('quotes names and escapes double quotes', () => {
    expect(quoteIdentifier('vendor')).toBe('"vendor"');
    expect(quoteIdentifier('a"b')).toBe('"a""b"');
  });
});

describe.each(testEngines)('the database on $name', (engine) => {
  let test: TestDatabase;

  beforeAll(async () => {
    test = await engine.create();
    await test.db.query('CREATE TABLE t (n integer)');
  });

  afterAll(async () => {
    await test?.dispose();
  });

  it('passes values as parameters and returns dates and timestamps as strings', async () => {
    const rows = await test.db.query(
      `SELECT $1::text AS text, $2::date AS date, $3::timestamptz AS ts,
              $4::double precision AS n, $5::boolean AS b`,
      ["it's", '2024-02-29', '2026-11-30T14:03:12.481Z', 4.5, true],
    );

    expect(rows).toEqual([
      { text: "it's", date: '2024-02-29', ts: '2026-11-30T14:03:12.481Z', n: 4.5, b: true },
    ]);
  });

  it('returns timestamps in UTC whatever the session time zone', async () => {
    await test.db.transaction(async (tx) => {
      await tx.query("SET LOCAL TIME ZONE 'Asia/Kolkata'");
      const rows = await tx.query(`SELECT '2026-11-30T14:03:12.481Z'::timestamptz AS ts`);
      expect(rows).toEqual([{ ts: '2026-11-30T14:03:12.481Z' }]);
    });
  });

  it('commits a transaction that succeeds', async () => {
    await test.db.transaction((tx) => tx.query('INSERT INTO t VALUES (1)'));

    expect(await test.db.query('SELECT n FROM t')).toEqual([{ n: 1 }]);
  });

  it('rolls back a transaction that fails', async () => {
    await expect(
      test.db.transaction(async (tx) => {
        await tx.query('INSERT INTO t VALUES (2)');
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');

    expect(await test.db.query('SELECT n FROM t')).toEqual([{ n: 1 }]);
  });
});

const postgresEngine = testEngines.find((engine) => engine.name === 'PostgreSQL');

describe.skipIf(!postgresEngine)('a PostgreSQL connection closed by the server', () => {
  it('is dropped from the pool, and the next query opens a new one', async () => {
    const location = await (postgresEngine as NonNullable<typeof postgresEngine>).createLocation();
    const db = await openDatabase({ url: location.databaseUrl, dataDir: '' });
    const admin = new pg.Client({ connectionString: location.databaseUrl });
    await admin.connect();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      // The pool keeps this connection open, idle, after the query.
      const [first] = await db.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const pid = (first as { pid: number }).pid;

      // The server closes it, as Neon does when it suspends an idle database.
      await admin.query('SELECT pg_terminate_backend($1)', [pid]);
      await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce(), { timeout: 5_000 });

      const [second] = await db.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      expect((second as { pid: number }).pid).not.toBe(pid);
      expect(warn.mock.calls[0]?.[0]).toMatch(/^Dropped a closed database connection/);
    } finally {
      warn.mockRestore();
      await admin.end();
      await db.close();
      await location.remove();
    }
  });
});
