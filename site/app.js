import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  setDoc,
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAI2GxC1MOIuOhiw0ElvJZd_O-U2dU-xKo",
  authDomain: "journey-trip-b7920.firebaseapp.com",
  projectId: "journey-trip-b7920",
  storageBucket: "journey-trip-b7920.firebasestorage.app",
  messagingSenderId: "635476094051",
  appId: "1:635476094051:web:4db04d3022455c6b7f1c56",
  measurementId: "G-14S6F225RN",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

const STORAGE_KEY = "trip-web-files-v1";
const defaultStops = ["抵達後放行李", "第一個想去的景點", "晚餐與散步"];

const state = {
  trips: [],
  activeTripId: null,
  activeDayIndex: 0,
  drag: null,
  user: null,
  cloudLoaded: false,
};

const els = {
  startView: document.querySelector("#startView"),
  tripView: document.querySelector("#tripView"),
  dumpView: document.querySelector("#dumpView"),
  newTripForm: document.querySelector("#newTripForm"),
  tripName: document.querySelector("#tripName"),
  tripList: document.querySelector("#tripList"),
  activeTripTitle: document.querySelector("#activeTripTitle"),
  backButton: document.querySelector("#backButton"),
  finishTripButton: document.querySelector("#finishTripButton"),
  dayStrip: document.querySelector("#dayStrip"),
  dayProgress: document.querySelector("#dayProgress"),
  activeDayTitle: document.querySelector("#activeDayTitle"),
  deleteDayButton: document.querySelector("#deleteDayButton"),
  addStopButton: document.querySelector("#addStopButton"),
  addStopForm: document.querySelector("#addStopForm"),
  stopName: document.querySelector("#stopName"),
  stopNote: document.querySelector("#stopNote"),
  stopTransport: document.querySelector("#stopTransport"),
  stopBudget: document.querySelector("#stopBudget"),
  stopAddress: document.querySelector("#stopAddress"),
  stopList: document.querySelector("#stopList"),
  stopTemplate: document.querySelector("#stopTemplate"),
  dumpTitle: document.querySelector("#dumpTitle"),
  dumpGrid: document.querySelector("#dumpGrid"),
  dumpEmpty: document.querySelector("#dumpEmpty"),
  closeDumpButton: document.querySelector("#closeDumpButton"),
  authPanel: document.querySelector("#authPanel"),
  authTitle: document.querySelector("#authTitle"),
  authText: document.querySelector("#authText"),
  signInButton: document.querySelector("#signInButton"),
  signOutButton: document.querySelector("#signOutButton"),
  userBadge: document.querySelector("#userBadge"),
};

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadLocalTrips() {
  try {
    state.trips = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    state.trips = [];
  }
  normalizeTrips();
}

function saveLocalTrips() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.trips));
}

function activeTrip() {
  return state.trips.find((trip) => trip.id === state.activeTripId);
}

function activeDay() {
  return activeTrip()?.days[state.activeDayIndex];
}

function createTrip(name) {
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

function createStop(name, note, details = {}) {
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

function normalizeTrips() {
  state.trips.forEach((trip) => {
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

function ensureDayCount(trip, count) {
  const nextCount = Math.max(1, Math.min(30, Number(count) || 1));
  while (trip.days.length < nextCount) {
    trip.days.push({ id: createId("day"), stops: [] });
  }
  trip.days = trip.days.slice(0, nextCount);
  state.activeDayIndex = Math.min(state.activeDayIndex, trip.days.length - 1);
}

function findStop(dayIndex, stopId) {
  const trip = activeTrip();
  const day = trip?.days[dayIndex];
  if (!day) return { trip, day, stop: null, stopIndex: -1 };
  const stopIndex = day.stops.findIndex((stop) => stop.id === stopId);
  return { trip, day, stop: day.stops[stopIndex] || null, stopIndex };
}

function moveStop(sourceDayIndex, stopId, targetDayIndex, targetIndex) {
  const trip = activeTrip();
  const sourceDay = trip?.days[sourceDayIndex];
  const targetDay = trip?.days[targetDayIndex];
  if (!sourceDay || !targetDay) return false;

  const sourceIndex = sourceDay.stops.findIndex((stop) => stop.id === stopId);
  if (sourceIndex < 0) return false;

  const [stop] = sourceDay.stops.splice(sourceIndex, 1);
  let insertIndex = Math.max(0, Math.min(targetIndex, targetDay.stops.length));
  if (sourceDayIndex === targetDayIndex && sourceIndex < insertIndex) {
    insertIndex -= 1;
  }
  targetDay.stops.splice(insertIndex, 0, stop);
  state.activeDayIndex = targetDayIndex;
  return true;
}

function clearDropHints() {
  document.querySelectorAll(".drop-before, .drop-after, .drop-target").forEach((element) => {
    element.classList.remove("drop-before", "drop-after", "drop-target");
  });
}

function dayIsComplete(day) {
  return day.stops.length > 0 && day.stops.every((stop) => stop.done);
}

function tripProgress(trip) {
  const done = trip.days.filter(dayIsComplete).length;
  return `${done}/${trip.days.length} 日已收`;
}

function showStart() {
  state.activeTripId = null;
  els.startView.classList.remove("hidden");
  els.tripView.classList.add("hidden");
  els.dumpView.classList.add("hidden");
  renderTripList();
}

function openTrip(tripId) {
  state.activeTripId = tripId;
  state.activeDayIndex = 0;
  els.startView.classList.add("hidden");
  els.tripView.classList.remove("hidden");
  renderTrip();
}

function renderAuthState() {
  if (state.user) {
    els.authTitle.textContent = "已登入，雲端卷宗會同步到所有裝置";
    els.authText.textContent = "現在的旅卷會保存在 Firebase Firestore，登入同一個 Google 帳號就能看見同一份資料。";
    els.signInButton.classList.add("hidden");
    els.signOutButton.classList.remove("hidden");
    els.userBadge.classList.remove("hidden");
    els.userBadge.textContent = state.user.displayName || state.user.email || "已登入";
    els.authPanel.classList.add("authenticated");
  } else {
    els.authTitle.textContent = "登入後可同步你在不同裝置上的旅卷";
    els.authText.textContent = "用 Google 帳號登入，電腦、手機和平板都會看到同一份資料。";
    els.signInButton.classList.remove("hidden");
    els.signOutButton.classList.add("hidden");
    els.userBadge.classList.add("hidden");
    els.userBadge.textContent = "";
    els.authPanel.classList.remove("authenticated");
  }
}

async function loadCloudTrips() {
  if (!state.user) return;
  try {
    console.log("☁️ 開始從 Firebase 加載 UID:", state.user.uid);
    const tripsRef = collection(db, "users", state.user.uid, "trips");
    const snap = await getDocs(tripsRef);
    console.log("📦 Firebase 返回", snap.docs.length, "筆資料:");
    snap.docs.forEach((doc) => {
      console.log("  - ", doc.id, ":", doc.data());
    });
    state.trips = snap.docs.map((entry) => entry.data());
    normalizeTrips();
    saveLocalTrips();
    state.cloudLoaded = true;
    console.log("✅ 雲端資料加載完成，本地 state.trips =", state.trips);
  } catch (error) {
    console.error("載入雲端旅卷失敗:", error);
    // 失敗時保持本地資料，不要清空 state.user
  }
}

async function saveTrips() {
  normalizeTrips();
  saveLocalTrips();
  if (!state.user) {
    console.log("⚠️ 未登入，只保存到本地");
    return;
  }

  try {
    console.log("📤 同步 Firebase:", state.trips.length, "個旅卷");
    const tripsRef = collection(db, "users", state.user.uid, "trips");
    const existing = await getDocs(tripsRef);
    const seen = new Set(state.trips.map((trip) => trip.id));

    await Promise.all(
      state.trips.map((trip) =>
        setDoc(doc(db, "users", state.user.uid, "trips", trip.id), trip, { merge: true }),
      ),
    );

    await Promise.all(
      existing.docs
        .filter((entry) => !seen.has(entry.id))
        .map((entry) => deleteDoc(doc(db, "users", state.user.uid, "trips", entry.id))),
    );
    console.log("✅ Firebase 同步完成");
  } catch (error) {
    console.error("Firebase 同步失敗:", error);
    // 本地數據已保存，Firebase 同步失敗不影響本地功能
  }
}

function renderTripList() {
  els.tripList.innerHTML = "";

  // 如果已登入，顯示雲端旅卷或本地旅卷
  // 如果未登入，顯示本地旅卷或提示登入
  if (state.trips.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    if (state.user) {
      empty.textContent = "案上尚無旅卷";
    } else {
      empty.textContent = "用 Google 登入以同步雲端旅卷，或直接建立本地旅卷";
    }
    els.tripList.append(empty);
    return;
  }

  state.trips
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .forEach((trip) => {
      const button = document.createElement("button");
      button.className = "trip-item";
      button.type = "button";
      button.innerHTML = `<strong>${escapeHtml(trip.name)}</strong><span>${tripProgress(trip)}</span>`;
      button.addEventListener("click", () => openTrip(trip.id));
      els.tripList.append(button);
    });
}

function renderTrip() {
  const trip = activeTrip();
  if (!trip) {
    showStart();
    return;
  }

  els.activeTripTitle.textContent = trip.name;
  renderDayStrip(trip);
  renderActiveDay(trip);
}

function renderDayStrip(trip) {
  els.dayStrip.innerHTML = "";

  trip.days.forEach((day, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day-tab";
    button.classList.toggle("active", index === state.activeDayIndex);
    button.classList.toggle("complete", dayIsComplete(day));
    button.innerHTML = `<strong>第 ${index + 1} 天${dayIsComplete(day) ? '<span class="day-check" aria-label="已完成">✓</span>' : ""}</strong>`;
    button.addEventListener("dragover", (event) => {
      if (!state.drag) return;
      event.preventDefault();
      clearDropHints();
      button.classList.add("drop-target");
    });
    button.addEventListener("dragleave", () => button.classList.remove("drop-target"));
    button.addEventListener("drop", (event) => {
      if (!state.drag) return;
      event.preventDefault();
      clearDropHints();
      const moved = moveStop(state.drag.dayIndex, state.drag.stopId, index, trip.days[index].stops.length);
      state.drag = null;
      if (moved) {
        void saveTrips();
        renderTrip();
      }
    });
    button.addEventListener("click", () => {
      state.activeDayIndex = index;
      renderTrip();
    });
    els.dayStrip.append(button);
  });

  const addButton = document.createElement("button");
  addButton.type = "button";
  addButton.className = "day-tab add-day-tab";
  addButton.setAttribute("aria-label", "新增一天");
  addButton.innerHTML = `<span class="add-day-icon">+</span>`;
  addButton.addEventListener("click", () => {
    ensureDayCount(trip, trip.days.length + 1);
    state.activeDayIndex = trip.days.length - 1;
    void saveTrips();
    renderTrip();
  });
  els.dayStrip.append(addButton);
}

function renderActiveDay(trip) {
  const day = activeDay();
  els.dayProgress.textContent = dayIsComplete(day) ? "今日篇章已收束" : tripProgress(trip);
  els.activeDayTitle.textContent = `第 ${state.activeDayIndex + 1} 日行旅`;
  els.deleteDayButton.disabled = trip.days.length <= 1;
  els.stopList.innerHTML = "";

  if (!day.stops.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "此日尚未落筆，先添一處去向";
    empty.addEventListener("dragover", (event) => {
      if (!state.drag) return;
      event.preventDefault();
      empty.classList.add("drop-target");
    });
    empty.addEventListener("dragleave", () => empty.classList.remove("drop-target"));
    empty.addEventListener("drop", (event) => {
      if (!state.drag) return;
      event.preventDefault();
      clearDropHints();
      const moved = moveStop(state.drag.dayIndex, state.drag.stopId, state.activeDayIndex, 0);
      state.drag = null;
      if (moved) {
        void saveTrips();
        renderTrip();
      }
    });
    els.stopList.append(empty);
    return;
  }

  day.stops.forEach((stop) => {
    els.stopList.append(renderStopCard(stop));
  });
}

function renderStopCard(stop) {
  const node = els.stopTemplate.content.firstElementChild.cloneNode(true);
  node.classList.toggle("done", stop.done);
  node.draggable = true;
  node.dataset.stopId = stop.id;

  const check = node.querySelector(".stop-check");
  const title = node.querySelector("h3");
  const note = node.querySelector("p");
  const photoInput = node.querySelector(".photo-input");
  const photoPreview = node.querySelector(".photo-preview");
  const meta = node.querySelector(".stop-meta");
  const editForm = node.querySelector(".edit-stop-form");
  const reviewBox = node.querySelector(".review-box");
  const stars = node.querySelector(".stars");
  const textarea = node.querySelector("textarea");

  check.checked = stop.done;
  title.textContent = stop.name;
  note.textContent = stop.note || "尚未記下旁白";
  textarea.value = stop.review;
  renderStopMeta(meta, stop);

  node.addEventListener("dragstart", (event) => {
    state.drag = { dayIndex: state.activeDayIndex, stopId: stop.id };
    node.classList.add("dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", stop.id);
  });

  node.addEventListener("dragend", () => {
    state.drag = null;
    node.classList.remove("dragging");
    clearDropHints();
  });

  node.addEventListener("dragover", (event) => {
    if (!state.drag || state.drag.stopId === stop.id) return;
    event.preventDefault();
    clearDropHints();
    const rect = node.getBoundingClientRect();
    const isBefore = event.clientY < rect.top + rect.height / 2;
    node.classList.toggle("drop-before", isBefore);
    node.classList.toggle("drop-after", !isBefore);
  });

  node.addEventListener("dragleave", () => {
    node.classList.remove("drop-before", "drop-after");
  });

  node.addEventListener("drop", (event) => {
    if (!state.drag || state.drag.stopId === stop.id) return;
    event.preventDefault();
    const { stopIndex } = findStop(state.activeDayIndex, stop.id);
    const rect = node.getBoundingClientRect();
    const targetIndex = stopIndex + (event.clientY < rect.top + rect.height / 2 ? 0 : 1);
    clearDropHints();
    const moved = moveStop(state.drag.dayIndex, state.drag.stopId, state.activeDayIndex, targetIndex);
    state.drag = null;
    if (moved) {
      void saveTrips();
      renderTrip();
    }
  });

  check.addEventListener("change", () => {
    stop.done = check.checked;
    void saveTrips();
    renderTrip();
  });

  node.querySelector(".map-button").addEventListener("click", () => {
    const destination = stop.address || `${activeTrip().name} ${stop.name}`;
    const url = stop.mapUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    window.open(url, "_blank", "noopener");
  });

  node.querySelector(".edit-stop-button").addEventListener("click", () => {
    fillEditForm(editForm, stop);
    editForm.classList.toggle("hidden");
    if (!editForm.classList.contains("hidden")) {
      editForm.elements.namedItem("name").focus();
    }
  });

  node.querySelector(".delete-stop-button").addEventListener("click", () => {
    const day = activeDay();
    const confirmed = window.confirm(`刪除「${stop.name}」？`);
    if (!confirmed) return;
    day.stops = day.stops.filter((item) => item.id !== stop.id);
    void saveTrips();
    renderTrip();
  });

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    stop.name = form.elements.namedItem("name").value.trim() || stop.name;
    stop.note = form.elements.namedItem("note").value.trim();
    stop.transport = form.elements.namedItem("transport").value.trim();
    stop.budget = form.elements.namedItem("budget").value;
    stop.address = form.elements.namedItem("address").value.trim();
    stop.mapUrl = form.elements.namedItem("mapUrl").value.trim();
    void saveTrips();
    renderTrip();
  });

  node.querySelector(".photo-button").addEventListener("click", () => photoInput.click());

  photoInput.addEventListener("change", () => {
    const files = Array.from(photoInput.files || []).slice(0, 3);
    if (!files.length) return;

    Promise.all(files.map(readFileAsDataUrl)).then((photos) => {
      stop.photos = photos;
      void saveTrips();
      renderTrip();
    });
  });

  node.querySelector(".review-button").addEventListener("click", () => {
    reviewBox.classList.toggle("hidden");
  });

  textarea.addEventListener("input", () => {
    stop.review = textarea.value;
    void saveTrips();
  });

  renderPhotoPreview(photoPreview, stop.photos);
  renderStars(stars, stop);
  if (stop.rating || stop.review) reviewBox.classList.remove("hidden");

  return node;
}

function fillEditForm(form, stop) {
  form.elements.namedItem("name").value = stop.name;
  form.elements.namedItem("note").value = stop.note || "";
  form.elements.namedItem("transport").value = stop.transport || "";
  form.elements.namedItem("budget").value = stop.budget || "";
  form.elements.namedItem("address").value = stop.address || "";
  form.elements.namedItem("mapUrl").value = stop.mapUrl || "";
}

function renderStopMeta(container, stop) {
  const chips = [];
  if (stop.transport) chips.push(`交通 ${stop.transport}`);
  if (stop.budget) chips.push(`預算 $${Number(stop.budget).toLocaleString("zh-TW")}`);
  if (stop.address) chips.push(stop.address);

  container.innerHTML = "";
  chips.forEach((chip) => {
    const span = document.createElement("span");
    span.textContent = chip;
    container.append(span);
  });
}

function renderPhotoPreview(container, photos) {
  container.innerHTML = "";
  photos.slice(0, 3).forEach((photo, index) => {
    const img = document.createElement("img");
    img.src = photo;
    img.alt = `選取照片 ${index + 1}`;
    container.append(img);
  });
}

function renderStars(container, stop) {
  container.innerHTML = "";
  for (let value = 1; value <= 5; value += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "star-button";
    button.classList.toggle("active", value <= stop.rating);
    button.textContent = "★";
    button.setAttribute("aria-label", `${value} 星`);
    button.addEventListener("click", () => {
      stop.rating = value;
      void saveTrips();
      renderTrip();
    });
    container.append(button);
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderDump() {
  const trip = activeTrip();
  const photos = trip.days.flatMap((day) => day.stops.flatMap((stop) => stop.photos));

  els.dumpTitle.textContent = `${trip.name} 光影集`;
  els.dumpGrid.innerHTML = "";
  els.dumpEmpty.classList.toggle("hidden", photos.length > 0);
  els.dumpGrid.classList.toggle("hidden", photos.length === 0);

  photos.forEach((photo, index) => {
    const img = document.createElement("img");
    img.src = photo;
    img.alt = `${trip.name} 旅遊照片 ${index + 1}`;
    els.dumpGrid.append(img);
  });

  els.dumpView.classList.remove("hidden");
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
    return map[char];
  });
}

if (els.newTripForm) {

  els.newTripForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    
    const name = els.tripName.value.trim();
    
    if (!name) {
      console.warn("卷名為空，忽略");
      return;
    }

    const trip = createTrip(name);
    
    state.trips.unshift(trip);
    els.tripName.value = "";
    
    // 立即開啟旅程，同時在背景保存
    openTrip(trip.id);
    
    // 如果已登入，同步到 Firebase
    if (state.user) {
      try {
        await saveTrips();
      } catch (error) {
        console.error("❌ 保存旅卷到 Firebase 時出錯:", error);
        // 本地旅卷已經被開啟，Firebase 同步失敗不影響
      }
    } else {
      // 未登入時，只保存到本地
      saveLocalTrips();
    }
  });
} else {
  console.error("❌ 新旅卷表單找不到！");
}

els.backButton.addEventListener("click", showStart);

els.deleteDayButton.addEventListener("click", async () => {
  const trip = activeTrip();
  if (!trip || trip.days.length <= 1) return;

  const confirmed = window.confirm(`刪除第 ${state.activeDayIndex + 1} 天？這一天的行程也會一起刪除。`);
  if (!confirmed) return;

  trip.days.splice(state.activeDayIndex, 1);
  state.activeDayIndex = Math.min(state.activeDayIndex, trip.days.length - 1);
  await saveTrips();
  renderTrip();
});

els.addStopButton.addEventListener("click", () => {
  els.addStopForm.classList.toggle("hidden");
  if (!els.addStopForm.classList.contains("hidden")) {
    els.stopName.focus();
  }
});

els.addStopForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = els.stopName.value.trim();
  if (!name) return;

  activeDay().stops.push(
    createStop(name, els.stopNote.value.trim(), {
      transport: els.stopTransport.value.trim(),
      budget: els.stopBudget.value,
      address: els.stopAddress.value.trim(),
    }),
  );
  els.stopName.value = "";
  els.stopNote.value = "";
  els.stopTransport.value = "";
  els.stopBudget.value = "";
  els.stopAddress.value = "";
  els.addStopForm.classList.add("hidden");
  await saveTrips();
  renderTrip();
});

els.finishTripButton.addEventListener("click", renderDump);
els.closeDumpButton.addEventListener("click", () => els.dumpView.classList.add("hidden"));

els.signInButton.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error(error);
    window.alert("Google 登入失敗，請稍後再試一次。");
  }
});

els.signOutButton.addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, async (user) => {
  state.user = user || null;
  state.cloudLoaded = false;
  renderAuthState();
  console.log("📍 登入狀態:", user ? `已登入 (${user.email})` : "未登入");

  if (user) {
    try {
      console.log("☁️ 開始加載雲端資料...");
      await loadCloudTrips();
      console.log("✅ 雲端資料加載完成，共", state.trips.length, "個旅卷");
    } catch (error) {
      console.error("載入雲端資料失敗，改用本地資料:", error);
      loadLocalTrips();
    }
    
    // 檢查本地是否有資料，若有則上傳到雲端
    console.log("🔍 檢查本地資料... state.trips.length =", state.trips.length);
    if (!state.trips.length) {
      const localTrips = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      console.log("💾 本地localStorage 中有", localTrips.length, "個旅卷");
      if (localTrips.length) {
        state.trips = localTrips;
        try {
          console.log("📤 上傳本地資料到雲端...");
          await saveTrips();
          console.log("✅ 本地資料已上傳");
          await loadCloudTrips();
        } catch (error) {
          console.error("上傳本地資料失敗:", error);
        }
      }
    }
  } else {
    loadLocalTrips();
  }

  renderTripList();
  if (state.activeTripId) {
    renderTrip();
  } else {
    showStart();
  }
});

// 初始化應用

loadLocalTrips();
renderAuthState();
renderTripList();
