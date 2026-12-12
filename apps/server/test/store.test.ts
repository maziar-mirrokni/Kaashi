import type { RecordValues } from '@kaashi/shared';
import { validate as isUuid, version as uuidVersion } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { syncTables } from '../src/db/sync.js';
import { PostgresRecordStore } from '../src/records/postgres-store.js';
import {
  MemoryRecordStore,
  type RecordStore,
  type RecordStoreOptions,
} from '../src/records/store.js';
import { resetDatabase, type TestDatabase, testEngines } from './helpers/databases.js';
import { item, schemaMap, vendor } from './helpers/schemas.js';

const schemas = schemaMap(vendor, item);

/** A clock that moves forward one second on every call. */
function steppingClock(start = Date.UTC(2026, 10, 30, 9, 0, 0)) {
  let time = start;
  return () => {
    const date = new Date(time);
    time += 1000;
    return date;
  };
}

interface StoreFactory {
  name: string;
  setup(): Promise<void>;
  /** A store over an empty database. */
  create(options?: RecordStoreOptions): Promise<RecordStore>;
  teardown(): Promise<void>;
}

const memory: StoreFactory = {
  name: 'MemoryRecordStore',
  async setup() {},
  async create(options) {
    return new MemoryRecordStore(options);
  },
  async teardown() {},
};

const databaseStores: StoreFactory[] = testEngines.map((engine) => {
  let test: TestDatabase | undefined;
  return {
    name: `PostgresRecordStore on ${engine.name}`,
    async setup() {
      test = await engine.create();
    },
    async create(options) {
      if (!test) throw new Error('setup() was not called');
      await resetDatabase(test.db);
      await syncTables(test.db, schemas);
      return new PostgresRecordStore(test.db, schemas, options);
    },
    async teardown() {
      await test?.dispose();
    },
  };
});

const vendorA: RecordValues = { name: 'A', rating: 3 };
const vendorB: RecordValues = { name: 'B', rating: null };

describe.each([memory, ...databaseStores])('$name', (factory) => {
  beforeAll(() => factory.setup());
  afterAll(() => factory.teardown());

  let store: RecordStore;
  beforeEach(async () => {
    store = await factory.create();
  });

  it('assigns UUID v7 ids that sort in creation order', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 50; i++) {
      ids.push((await store.create('vendor', { name: `v${i}`, rating: i })).id);
    }

    for (const id of ids) {
      expect(isUuid(id)).toBe(true);
      expect(uuidVersion(id)).toBe(7);
    }
    expect([...ids].sort()).toEqual(ids);
    expect((await store.list('vendor')).map((record) => record.id)).toEqual(ids);
  });

  it('creates records with system fields first and ISO 8601 UTC timestamps', async () => {
    store = await factory.create({
      generateId: () => '01a22fa4-9699-75ef-b410-645009f031a1',
      now: steppingClock(),
    });

    const record = await store.create('vendor', vendorB);

    expect(record).toEqual({
      id: '01a22fa4-9699-75ef-b410-645009f031a1',
      created_at: '2026-11-30T09:00:00.000Z',
      updated_at: '2026-11-30T09:00:00.000Z',
      name: 'B',
      rating: null,
    });
    expect(Object.keys(record)).toEqual(['id', 'created_at', 'updated_at', 'name', 'rating']);
    expect(await store.get('vendor', record.id)).toEqual(record);
  });

  it('lists records per object, oldest first', async () => {
    const first = await store.create('vendor', vendorA);
    const second = await store.create('vendor', vendorB);
    await store.create('item', { title: 'Paper', quantity: 5 });

    expect(await store.list('vendor')).toEqual([first, second]);
  });

  it('replaces values, keeping id and created_at and updating updated_at', async () => {
    store = await factory.create({ now: steppingClock() });
    const created = await store.create('vendor', vendorA);

    const replaced = await store.replace('vendor', created.id, vendorB);

    expect(replaced).toEqual({
      id: created.id,
      created_at: '2026-11-30T09:00:00.000Z',
      updated_at: '2026-11-30T09:00:01.000Z',
      name: 'B',
      rating: null,
    });
    expect(await store.get('vendor', created.id)).toEqual(replaced);
  });

  it.each([
    ['an unknown id', '01a22fa4-9699-75ef-b410-645009f031a1'],
    ['a malformed id', 'not-a-uuid'],
  ])('returns nothing or false for %s', async (_, id) => {
    await store.create('vendor', vendorA);

    expect(await store.get('vendor', id)).toBeUndefined();
    expect(await store.replace('vendor', id, vendorB)).toBeUndefined();
    expect(await store.delete('vendor', id)).toBe(false);
  });

  it('keeps objects apart', async () => {
    const created = await store.create('vendor', vendorA);

    expect(await store.get('item', created.id)).toBeUndefined();
    expect(await store.delete('item', created.id)).toBe(false);
  });

  it('deletes records', async () => {
    const created = await store.create('vendor', vendorA);

    expect(await store.delete('vendor', created.id)).toBe(true);
    expect(await store.get('vendor', created.id)).toBeUndefined();
    expect(await store.list('vendor')).toEqual([]);
  });

  it('returns text and numbers exactly as stored', async () => {
    const created = await store.create('vendor', {
      name: "  Ünïcødé “quotes” ' ; --",
      rating: -0.125,
    });

    expect(await store.get('vendor', created.id)).toMatchObject({
      name: "  Ünïcødé “quotes” ' ; --",
      rating: -0.125,
    });
  });

  it('returns copies, so changing a returned record does not change the store', async () => {
    const created = await store.create('vendor', vendorA);

    created.name = 'changed';
    const listed = await store.list('vendor');
    if (listed[0]) listed[0].name = 'changed too';

    expect((await store.get('vendor', created.id))?.name).toBe('A');
  });
});
