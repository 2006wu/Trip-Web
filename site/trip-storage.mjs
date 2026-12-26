const storageKey = "trip-web-files-v1";

export function readLocalTrips(storage) {
  try {
    const trips = JSON.parse(storage.getItem(storageKey));
    return Array.isArray(trips) ? trips : [];
  } catch {
    return [];
  }
}

export function writeLocalTrips(storage, trips) {
  storage.setItem(storageKey, JSON.stringify(trips));
}
