import assert from "node:assert/strict";
import test from "node:test";
import { createTrip, ensureDayCount, moveItineraryStop, normalizeTrips } from "../site/itinerary.mjs";
import { readLocalTrips, writeLocalTrips } from "../site/trip-storage.mjs";

test("moves a stop to the end of its own day, then to a different day", () => {
  const trip = createTrip("示範旅程");
  const [first, second, third] = trip.days[0].stops;
  ensureDayCount(trip, 2);

  assert.equal(moveItineraryStop(trip, 0, first.id, 0, 3), true);
  assert.deepEqual(trip.days[0].stops, [second, third, first]);
  assert.equal(moveItineraryStop(trip, 0, first.id, 1, 0), true);
  assert.deepEqual(trip.days.map((day) => day.stops), [[second, third], [first]]);
});

test("uses the existing local key and fills fields in saved trips", () => {
  const records = new Map([
    ["trip-web-files-v1", JSON.stringify([{ createdAt: "100", days: [{ stops: [{ id: "old" }] }] }])],
  ]);
  const storage = {
    getItem: (key) => records.get(key),
    setItem: (key, value) => records.set(key, value),
  };

  const trips = readLocalTrips(storage);
  normalizeTrips(trips);
  assert.equal(trips[0].createdAt, 100);
  assert.equal(trips[0].days[0].stops[0].id, "old");
  assert.deepEqual(trips[0].days[0].stops[0].photos, []);

  writeLocalTrips(storage, trips);
  assert.deepEqual(readLocalTrips(storage), trips);
  assert.equal(records.size, 1);
  records.set("trip-web-files-v1", "{");
  assert.deepEqual(readLocalTrips(storage), []);
  records.set("trip-web-files-v1", "{}");
  assert.deepEqual(readLocalTrips(storage), []);
});
