import assert from "node:assert/strict";
import test from "node:test";
import { readLocalTrips, writeLocalTrips } from "../site/trip-storage.mjs";
import { createTripSync } from "../site/trip-sync.mjs";

function setup() {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  const writes = [];
  const guest = [{ id: "guest", name: "Local" }];
  writeLocalTrips(storage, guest);
  return { storage, writes, guest };
}

test("empty cloud keeps guest data and only copies it on import", async () => {
  const { storage, writes, guest } = setup();
  const sync = createTripSync({ storage, list: async () => [], write: async (uid, trip) => writes.push([uid, trip]) });
  const scope = sync.open("first");

  assert.equal(await sync.refresh(scope), true);
  assert.deepEqual(scope.trips, []);
  assert.deepEqual(readLocalTrips(storage), guest);
  assert.deepEqual(writes, []);

  await sync.save(scope, sync.importGuest(scope));
  assert.deepEqual(writes, [["first", guest[0]]]);
  assert.deepEqual(sync.importGuest(scope), []);
  assert.deepEqual(sync.open("second").trips, []);
  assert.deepEqual(sync.open().trips, guest);
});

test("a late cloud response cannot replace another account's view", async () => {
  const { storage } = setup();
  let resolveFirst;
  const sync = createTripSync({
    storage,
    list: (uid) => uid === "first"
      ? new Promise((resolve) => { resolveFirst = resolve; })
      : Promise.resolve([{ id: "second-only" }]),
    write: async () => {},
  });
  const first = sync.open("first");
  const pending = sync.refresh(first);
  const second = sync.open("second");
  await sync.refresh(second);
  resolveFirst([{ id: "first-only" }]);

  assert.equal(await pending, false);
  assert.deepEqual(second.trips, [{ id: "second-only" }]);
  assert.deepEqual(sync.open("first").trips, []);
});

test("a failed write stays in the account cache and retries without replacing other trips", async () => {
  const { storage, writes } = setup();
  const remote = [{ id: "remote", name: "Other device" }];
  let offline = true;
  const sync = createTripSync({
    storage,
    list: async () => remote,
    write: async (uid, trip) => {
      if (offline) throw new Error("offline");
      writes.push([uid, trip]);
    },
  });
  const scope = sync.open("first");
  const draft = { id: "draft", name: "Offline" };
  scope.trips.push(draft);
  await assert.rejects(sync.save(scope, [draft]), /offline/);

  const reopened = sync.open("first");
  await sync.refresh(reopened);
  assert.deepEqual(reopened.trips, [...remote, draft]);
  offline = false;
  await sync.flush(reopened);
  assert.deepEqual(writes, [["first", draft]]);
  await sync.flush(sync.open("first"));
  assert.equal(writes.length, 1);
});

test("a fetched snapshot cannot roll back a write pending when refresh started", async () => {
  const { storage } = setup();
  let allowWrite;
  let allowFetch;
  const sync = createTripSync({
    storage,
    list: () => new Promise((resolve) => { allowFetch = resolve; }),
    write: () => new Promise((resolve) => { allowWrite = resolve; }),
  });
  const account = sync.open("first");
  const trip = { id: "trip", name: "Edited" };
  account.trips.push(trip);
  const writing = sync.save(account, [trip]);
  const refreshing = sync.refresh(account);
  await new Promise(setImmediate);
  allowWrite();
  await writing;
  allowFetch([{ id: "trip", name: "Old" }]);
  await refreshing;
  assert.deepEqual(account.trips, [trip]);
});
