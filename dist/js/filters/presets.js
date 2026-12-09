const STORAGE_KEY = "exor_quick_filter_presets_v1";
const FILTER_IDS = [
  "dateStart", "dateEnd", "filterLig", "filterEvSahibi", "filterDeplasman",
  "filterIYSKor", "filterIYSonuc", "filterMSSkor", "filterMSSonuc", "filter25AU",
  "filterKG", "filterToplamGol", "filterIYKorner", "filterMSKorner", "filterSariKart",
  "filterKirmiziKart", "filterMinOdds"
];

function localDate(value) {
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
}
function addDays(value, days) {
  const date = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  date.setDate(date.getDate() + days);
  return date;
}
function setField(id, value) {
  const element = document.getElementById(id);
  if (element) element.value = value ?? "";
}
function setBulletinLiveOnly(enabled) {
  window.FIRO_BULTEN_CANLI_ONLY = Boolean(enabled);
  if (typeof window.mackolikBulteniniGoster === "function" && window.MACKOLIK_BULTEN_MACLARI?.length) {
    window.mackolikBulteniniGoster();
  } else if (enabled && typeof window.mackolikBulteniniCek === "function") {
    window.mackolikBulteniniCek();
  }
}
function clearPresetDateAndOdds() {
  setField("dateStart", "");
  setField("dateEnd", "");
  setField("filterMinOdds", "");
}

export const PRESETS = [
  { id: "today", name: "Bugün", apply: now => { clearPresetDateAndOdds(); const day = localDate(now); setField("dateStart", day); setField("dateEnd", day); setBulletinLiveOnly(false); } },
  { id: "weekend", name: "Hafta sonu", apply: now => {
    clearPresetDateAndOdds();
    const day = now.getDay();
    const offset = day === 0 ? -1 : (6 - day);
    const start = addDays(now, offset);
    setField("dateStart", localDate(start));
    setField("dateEnd", localDate(addDays(start, 1)));
    setBulletinLiveOnly(false);
  } },
  { id: "live", name: "Canlı maçlar", apply: () => { clearPresetDateAndOdds(); setBulletinLiveOnly(true); } },
  { id: "last7", name: "Son 7 gün", apply: now => {
    clearPresetDateAndOdds();
    setField("dateStart", localDate(addDays(now, -6)));
    setField("dateEnd", localDate(now));
    setBulletinLiveOnly(false);
  } },
  { id: "highOdds", name: "Yüksek oranlı", apply: () => {
    setField("dateStart", ""); setField("dateEnd", ""); setField("filterMinOdds", "2.50");
    setBulletinLiveOnly(false);
  } }
];

export function readCustomPresets() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(item => item && item.id && item.name && item.fields) : [];
  } catch { return []; }
}

function setPresetStatus(message) {
  const status = document.getElementById("presetStatus");
  if (status) status.textContent = message;
}

function setActivePreset(id) {
  const customSelect = document.getElementById("presetCustomSelect");
  if (customSelect) {
    const customActive = String(id || "").startsWith("custom-");
    customSelect.classList.toggle("active", customActive);
    if (customActive) customSelect.value = id;
  }
  document.querySelectorAll("#presetBar [data-preset]").forEach(button => {
    const active = button.dataset.preset === id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

export function applyPreset(id, now = new Date()) {
  const preset = PRESETS.find(item => item.id === id);
  if (!preset) return false;
  preset.apply(now);
  setActivePreset(id);
  setPresetStatus("Aktif filtre: " + preset.name);
  return true;
}

export function saveCustomPreset(name) {
  const cleanName = String(name || "").trim().slice(0, 48);
  if (!cleanName) { setPresetStatus("Özel preset için bir isim gir."); return null; }
  const fields = {};
  for (const id of FILTER_IDS) {
    const element = document.getElementById(id);
    if (element) fields[id] = element.value;
  }
  const csvFields = {};
  for (const [inputId, label] of window.CSV_KUTU_MAP?.entries?.() || []) {
    const element = document.getElementById(inputId);
    if (element && element.value.trim()) csvFields[label] = element.value;
  }
  const refChecks = Array.from(document.querySelectorAll(".ref-check:checked"), element => element.id);
  const items = readCustomPresets();
  const preset = {
    id: "custom-" + Date.now(), name: cleanName, fields, csvFields, refChecks,
    liveOnly: Boolean(window.FIRO_BULTEN_CANLI_ONLY), createdAt: new Date().toISOString()
  };
  items.push(preset);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    refreshCustomPresetSelect(preset.id);
    setPresetStatus("Özel preset kaydedildi: " + cleanName);
    return preset;
  } catch {
    setPresetStatus("Preset kaydedilemedi: tarayıcı depolama alanı kullanılamıyor.");
    return null;
  }
}

export function applyCustomPreset(id) {
  const preset = readCustomPresets().find(item => String(item.id) === String(id));
  if (!preset) { setPresetStatus("Uygulanacak özel preset seç."); return false; }
  for (const [key, value] of Object.entries(preset.fields || {})) setField(key, value);
  const csvFields = new Map(Object.entries(preset.csvFields || {}));
  for (const [inputId, label] of window.CSV_KUTU_MAP?.entries?.() || []) setField(inputId, csvFields.get(label) || "");
  const selected = new Set(Array.isArray(preset.refChecks) ? preset.refChecks : []);
  document.querySelectorAll(".ref-check").forEach(element => { element.checked = selected.has(element.id); });
  setBulletinLiveOnly(Boolean(preset.liveOnly));
  setActivePreset(String(preset.id));
  setPresetStatus("Özel preset uygulandı: " + preset.name);
  return true;
}

export function refreshCustomPresetSelect(selectedId = "") {
  const select = document.getElementById("presetCustomSelect");
  if (!select) return;
  const items = readCustomPresets();
  select.replaceChildren();
  const empty = document.createElement("option");
  empty.value = ""; empty.textContent = "Özel preset seç";
  select.appendChild(empty);
  for (const item of items) {
    const option = document.createElement("option");
    option.value = String(item.id); option.textContent = item.name;
    select.appendChild(option);
  }
  select.value = selectedId;
}

export function initPresetBar() {
  const bar = document.getElementById("presetBar");
  if (!bar || bar.dataset.bound === "1") return;
  bar.dataset.bound = "1";
  bar.querySelectorAll("[data-preset]").forEach(button => {
    button.addEventListener("click", () => applyPreset(button.dataset.preset));
  });
  document.getElementById("presetSaveCustom")?.addEventListener("click", () => {
    const name = document.getElementById("presetCustomName")?.value || "";
    const saved = saveCustomPreset(name);
    if (saved) document.getElementById("presetCustomName").value = "";
  });
  document.getElementById("presetApplyCustom")?.addEventListener("click", () => {
    applyCustomPreset(document.getElementById("presetCustomSelect")?.value || "");
  });
  refreshCustomPresetSelect();
}
