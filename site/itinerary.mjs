const defaultStops = ["抵達後放行李", "第一個想去的景點", "晚餐與散步"];

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createTrip(name) {
  return {
    id: createId("trip"),
    name,
    createdAt: Date.now(),
    days: [
      {
        id: createId("day"),
        stops: defaultStops.map((stopName) => createStop(stopName, "")),
      },
    ],
  };
}

export function createStop(name, note, details = {}) {
  return {
    id: createId("stop"),
    name,
    note,
    transport: details.transport || "",
    budget: details.budget || "",
    address: details.address || "",
    mapUrl: details.mapUrl || "",
    done: false,
    photos: [],
    rating: 0,
    review: "",
  };
}

export function normalizeTrips(trips) {
  trips.forEach((trip) => {
    trip.createdAt = Number(trip.createdAt) || Date.now();
    trip.days = Array.isArray(trip.days) ? trip.days : [];
    trip.days.forEach((day) => {
      day.stops = (day.stops || []).map((stop) => ({
        id: stop.id || createId("stop"),
        name: stop.name || "未命名行程",
        note: stop.note || "",
        transport: stop.transport || "",
        budget: stop.budget || "",
        address: stop.address || "",
        mapUrl: stop.mapUrl || "",
        done: Boolean(stop.done),
        photos: Array.isArray(stop.photos) ? stop.photos : [],
        rating: Number(stop.rating) || 0,
        review: stop.review || "",
      }));
    });
  });
}

export function ensureDayCount(trip, count) {
  const nextCount = Math.max(1, Math.min(30, Number(count) || 1));
  while (trip.days.length < nextCount) {
    trip.days.push({ id: createId("day"), stops: [] });
  }
  trip.days = trip.days.slice(0, nextCount);
}

export function moveItineraryStop(trip, sourceDayIndex, stopId, targetDayIndex, targetIndex) {
  const sourceDay = trip?.days[sourceDayIndex];
  const targetDay = trip?.days[targetDayIndex];
  if (!sourceDay || !targetDay) return false;

  const sourceIndex = sourceDay.stops.findIndex((stop) => stop.id === stopId);
  if (sourceIndex < 0) return false;

  let insertIndex = Math.max(0, Math.min(targetIndex, targetDay.stops.length));
  if (sourceDayIndex === targetDayIndex && sourceIndex < insertIndex) {
    insertIndex -= 1;
  }
  const [stop] = sourceDay.stops.splice(sourceIndex, 1);
  targetDay.stops.splice(insertIndex, 0, stop);
  return true;
}

export function dayIsComplete(day) {
  return day.stops.length > 0 && day.stops.every((stop) => stop.done);
}

export function tripProgress(trip) {
  const done = trip.days.filter(dayIsComplete).length;
  return `${done}/${trip.days.length} 日已收`;
}
