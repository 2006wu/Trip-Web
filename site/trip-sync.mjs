import { readLocalTrips, writeLocalTrips } from "./trip-storage.mjs";

function accountKey(uid) {
  return `trip-web-account-v1:${encodeURIComponent(uid)}`;
}

function readAccount(storage, uid) {
  try {
    const saved = JSON.parse(storage.getItem(accountKey(uid)));
    if (Array.isArray(saved?.trips) && Array.isArray(saved.pending)) return saved;
  } catch {
    // An unreadable account cache does not change the guest archive.
  }
  return { trips: [], pending: [] };
}

export function createTripSync({ storage, list, write }) {
  let active;

  function open(uid = null) {
    const saved = uid ? readAccount(storage, uid) : { trips: readLocalTrips(storage), pending: [] };
    const pending = new Map(saved.trips
      .filter((trip) => saved.pending.includes(trip.id))
      .map((trip) => [trip.id, structuredClone(trip)]));
    active = { uid, trips: saved.trips, pending, edits: new Map(), revision: 0, queue: Promise.resolve() };
    return active;
  }

  function persist(scope) {
    if (scope.uid) {
      storage.setItem(accountKey(scope.uid), JSON.stringify({
        trips: scope.trips,
        pending: [...scope.pending.keys()],
      }));
    } else {
      writeLocalTrips(storage, scope.trips);
    }
  }

  async function refresh(scope) {
    const revision = scope.revision;
    const pendingAtStart = new Set(scope.pending.keys());
    const remote = await list(scope.uid);
    if (scope !== active) return false;
    const trips = new Map(remote.map((trip) => [trip.id, trip]));
    for (const trip of scope.trips) {
      if (pendingAtStart.has(trip.id) || scope.pending.has(trip.id) || scope.edits.get(trip.id) > revision) {
        trips.set(trip.id, trip);
      }
    }
    scope.trips.splice(0, scope.trips.length, ...trips.values());
    persist(scope);
    return true;
  }

  function flush(scope) {
    if (scope !== active || !scope.uid) return Promise.resolve();
    scope.queue = scope.queue.catch(() => {}).then(async () => {
      while (scope === active && scope.pending.size) {
        const [id, trip] = scope.pending.entries().next().value;
        await write(scope.uid, trip);
        if (scope === active && scope.pending.get(id) === trip) {
          scope.pending.delete(id);
          persist(scope);
        }
      }
    });
    return scope.queue;
  }

  function save(scope, changed) {
    if (scope !== active) return Promise.resolve();
    if (scope.uid) {
      for (const trip of changed) {
        scope.pending.set(trip.id, structuredClone(trip));
        scope.edits.set(trip.id, ++scope.revision);
      }
    }
    persist(scope);
    return flush(scope);
  }

  function importGuest(scope) {
    if (scope !== active || !scope.uid) return [];
    const known = new Set(scope.trips.map((trip) => trip.id));
    const imported = [];
    for (const trip of readLocalTrips(storage)) {
      if (!trip?.id || known.has(trip.id)) continue;
      known.add(trip.id);
      imported.push(trip);
    }
    scope.trips.push(...imported);
    return imported;
  }

  return { open, refresh, save, flush, importGuest };
}
