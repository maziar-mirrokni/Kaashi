// The database connection: a real PostgreSQL server when DATABASE_URL is set,
// otherwise PGlite (Postgres compiled to WebAssembly, running in-process).
// Both are used only through the small Database interface below.

import { mkdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

/** Runs SQL. Values are always passed as parameters (`$1`, `$2`, …), never in the SQL text. */
export interface Queryable {
  query<Row = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export interface Database extends Queryable {
  /** Which engine this is, for logging. */
  readonly description: string;
  /** Runs `work` in a transaction: committed if it resolves, rolled back if it throws. */
  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// --- Type parsing ----------------------------------------------------------

const DATE_OID = 1082;
const TIMESTAMPTZ_OID = 1184;

const TIMESTAMP_PATTERN =
  /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}(?:\.\d+)?)([+-]\d{2})(?::?(\d{2}))?(?::?(\d{2}))?$/;

/**
 * Converts Postgres's text form of a `timestamptz`, such as
 * `2026-11-30 14:03:12.481+00`, to ISO 8601 in UTC with milliseconds:
 * `2026-11-30T14:03:12.481Z`. Works in any session time zone.
 */
export function timestampToIso(text: string): string {
  const match = TIMESTAMP_PATTERN.exec(text);
  if (!match) throw new Error(`Unexpected timestamp from the database: ${text}`);
  const [, date, time, hours, minutes = '00', seconds] = match;
  const offset = `${hours}:${minutes}`;
  const parsed = new Date(`${date}T${time}${offset}`);
  // Offsets with seconds only exist for historical dates; apply them by hand.
  if (seconds) {
    const sign = hours?.startsWith('-') ? -1 : 1;
    parsed.setTime(parsed.getTime() - sign * Number(seconds) * 1000);
  }
  return parsed.toISOString();
}

/** Dates stay `YYYY-MM-DD` strings; timestamps become ISO 8601 strings in UTC. */
const PARSERS: Record<number, (text: string) => unknown> = {
  [DATE_OID]: (text) => text,
  [TIMESTAMPTZ_OID]: timestampToIso,
};

// --- PGlite ----------------------------------------------------------------

class PGliteDatabase implements Database {
  constructor(
    private readonly db: PGlite,
    readonly description: string,
  ) {}

  async query<Row>(sql: string, params: readonly unknown[] = []): Promise<Row[]> {
    return (await this.db.query<Row>(sql, [...params])).rows;
  }

  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) =>
      work({
        query: async <Row>(sql: string, params: readonly unknown[] = []) =>
          (await tx.query<Row>(sql, [...params])).rows,
      }),
    );
  }

  close(): Promise<void> {
    return this.db.close();
  }
}

/**
 * Opens PGlite. With a folder, data is kept there across restarts; without
 * one, it lives in memory and is lost on close (used by tests).
 */
export async function openPGlite(dataDir?: string): Promise<Database> {
  if (dataDir) await mkdir(dataDir, { recursive: true });
  const db = await PGlite.create(dataDir ?? 'memory://', { parsers: PARSERS });
  return new PGliteDatabase(db, dataDir ? `PGlite in ${dataDir}` : 'PGlite in memory');
}

// --- PostgreSQL --------------------------------------------------------------

class PostgresDatabase implements Database {
  constructor(
    private readonly pool: pg.Pool,
    readonly description: string,
  ) {}

  async query<Row>(sql: string, params: readonly unknown[] = []): Promise<Row[]> {
    return (await this.pool.query(sql, [...params])).rows as Row[];
  }

  async transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work({
        query: async <Row>(sql: string, params: readonly unknown[] = []) =>
          (await client.query(sql, [...params])).rows as Row[],
      });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  close(): Promise<void> {
    return this.pool.end();
  }
}

/** Connects to a PostgreSQL server, checking the connection before returning. */
export async function openPostgres(connectionString: string): Promise<Database> {
  const pool = new pg.Pool({
    connectionString,
    types: {
      getTypeParser: ((oid: number, format?: string) =>
        PARSERS[oid] ??
        pg.types.getTypeParser(oid, format as 'text')) as typeof pg.types.getTypeParser,
    },
  });
  // The server can close an idle connection: a restart, or a hosted database
  // such as Neon suspending when idle. The pool then drops that connection and
  // the next query opens a new one. Without this listener the pool's error
  // event would crash the process.
  pool.on('error', (error) => {
    console.warn(`Dropped a closed database connection: ${error.message}`);
  });
  try {
    await pool.query('SELECT 1');
  } catch (error) {
    await pool.end();
    throw error;
  }
  return new PostgresDatabase(pool, `PostgreSQL at ${describeUrl(connectionString)}`);
}

/** The host, port and database of a connection URL, without the user name or password. */
function describeUrl(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    return `${url.hostname}:${url.port || '5432'}${url.pathname}`;
  } catch {
    return 'the configured URL';
  }
}

/** Opens PostgreSQL when a connection URL is given, otherwise PGlite in `dataDir`. */
export function openDatabase(options: {
  url: string | undefined;
  dataDir: string;
}): Promise<Database> {
  return options.url ? openPostgres(options.url) : openPGlite(options.dataDir);
}

/** Quotes a table or column name. Names are validated schema names, but are quoted anyway. */
export function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}
