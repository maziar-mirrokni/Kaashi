import { validate as isUuid, version as uuidVersion } from 'uuid';
import { describe, expect, it } from 'vitest';
import { MemoryRecordStore } from '../src/records/store.js';

/** A clock that moves forward one second on every call. */
function steppingClock(start = Date.UTC(2026, 10, 30, 9, 0, 0)) {
  let time = start;
  return () => {
    const date = new Date(time);
    time += 1000;
    return date;
  };
}

describe('MemoryRecordStore', () => {
  it('assigns UUID v7 ids that sort in creation order', async () => {
    const store = new MemoryRecordStore();
    const ids: string[] = [];
    for (let i = 0; i < 50; i++) {
      ids.push((await store.create('vendor', { name: `v${i}` })).id);
    }

    for (const id of ids) {
      expect(isUuid(id)).toBe(true);
      expect(uuidVersion(id)).toBe(7);
    }
    expect([...ids].sort()).toEqual(ids);
  });

  it('creates records with system fields first and ISO 8601 UTC timestamps', async () => {
    const store = new MemoryRecordStore({ generateId: () => 'id-1', now: steppingClock() });

    const record = await store.create('vendor', { name: 'Acme', rating: null });

    expect(record).toEqual({
      id: 'id-1',
      created_at: '2026-11-30T09:00:00.000Z',
      updated_at: '2026-11-30T09:00:00.000Z',
      name: 'Acme',
      rating: null,
    });
    expect(Object.keys(record)).toEqual(['id', 'created_at', 'updated_at', 'name', 'rating']);
  });

  it('lists records per object, oldest first', async () => {
    const store = new MemoryRecordStore();
    const first = await store.create('vendor', { name: 'A' });
    const second = await store.create('vendor', { name: 'B' });
    await store.create('item', { name: 'C' });

    expect(await store.list('vendor')).toEqual([first, second]);
    expect(await store.list('unknown')).toEqual([]);
  });

  it('replaces values, keeping id and created_at and updating updated_at', async () => {
    const store = new MemoryRecordStore({ now: steppingClock() });
    const created = await store.create('vendor', { name: 'A', rating: 3 });

    const replaced = await store.replace('vendor', created.id, { name: 'B', rating: null });

    expect(replaced).toEqual({
      id: created.id,
      created_at: '2026-11-30T09:00:00.000Z',
      updated_at: '2026-11-30T09:00:01.000Z',
      name: 'B',
      rating: null,
    });
    expect(await store.get('vendor', created.id)).toEqual(replaced);
  });

  it('returns nothing or false for records that do not exist', async () => {
    const store = new MemoryRecordStore();
    const created = await store.create('vendor', { name: 'A' });

    expect(await store.get('item', created.id)).toBeUndefined();
    expect(await store.replace('vendor', 'missing', { name: 'B' })).toBeUndefined();
    expect(await store.delete('vendor', 'missing')).toBe(false);
  });

  it('deletes records', async () => {
    const store = new MemoryRecordStore();
    const created = await store.create('vendor', { name: 'A' });

    expect(await store.delete('vendor', created.id)).toBe(true);
    expect(await store.get('vendor', created.id)).toBeUndefined();
    expect(await store.list('vendor')).toEqual([]);
  });

  it('returns copies, so changing a returned record does not change the store', async () => {
    const store = new MemoryRecordStore();
    const created = await store.create('vendor', { name: 'A' });

    created.name = 'changed';
    const listed = await store.list('vendor');
    if (listed[0]) listed[0].name = 'changed too';

    expect((await store.get('vendor', created.id))?.name).toBe('A');
  });
});
