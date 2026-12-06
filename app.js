const STORAGE_KEY = "tallipaivakirja.mobile.v1";
const DB_NAME = "tallipaivakirja-mobile";
const DB_STORE = "state";
const STATUSES = ["Kunnossa", "Huomioitavaa", "Ei tarkistettu"];
const LOIMI_OPTIONS = ["Ei loimea", "Sadeloimi", "Toppaloimi", "Fleece-loimi", "Talliloimi"];
const STALL_TASKS = [
  ["aamu", "Aamu", [
    ["aamu_ruokinta", "Aamuruokinta"],
    ["aamu_vesi", "Vesi ja vesikuppi"],
    ["aamu_karsinat", "Karsinat puhtaiksi"],
  ]],
  ["paiva", "Päivä", [
    ["paiva_tarhaus", "Tarhaustarkastus"],
    ["paiva_heina", "Heinä ja tarhauksen vesi"],
    ["paiva_havainto", "Hevosten yleisvointi"],
  ]],
  ["ilta", "Ilta", [
    ["ilta_ruokinta", "Iltaruokinta"],
    ["ilta_karsinat", "Karsinat ja makuualue"],
    ["ilta_lukitus", "Ovet ja lukitukset"],
  ]],
];
const HEALTH_GROUPS = [
  ["Yleisvointi", [
    ["vointi", "Yleisvointi", "vointi_ok", true],
    ["mieliala", "Mieliala", null, false],
    ["ruokahalu", "Ruokahalu", "ruokahalu_ok", true],
    ["juominen", "Juominen", null, false],
  ]],
  ["Liike ja jalat", [
    ["jalat", "Jalat", "jalat_tarkistettu", false],
    ["liikkuminen", "Liikkuminen ja ontuminen", null, false],
    ["kaviot", "Kaviot", null, false],
  ]],
  ["Hengitys ja aistit", [
    ["silmät", "Silmät", null, false],
    ["hengitys", "Hengitys", null, false],
  ]],
  ["Ruoansulatus ja muu terveys", [
    ["lanta", "Lanta ja suoliston toiminta", null, false],
    ["virtsaaminen", "Virtsaaminen", null, false],
    ["iho", "Iho ja haavat", null, false],
  ]],
  ["Hoito ja ympäristö", [
    ["karsina", "Karsina ja vesikuppi", "karsina_siivottu", false],
    ["tarhaus", "Tarhaus ja laumatilanne", "tarhaus_ok", true],
    ["loimi", "Loimitus", "loimitus_hoidettu", false],
  ]],
];
const WEEKDAYS = ["Ma", "Ti", "Ke", "To", "Pe", "La", "Su"];
const MONTHS = ["tammikuu", "helmikuu", "maaliskuu", "huhtikuu", "toukokuu", "kesäkuu",
  "heinäkuu", "elokuu", "syyskuu", "lokakuu", "marraskuu", "joulukuu"];

const $ = (selector) => document.querySelector(selector);
const localDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const parseDate = (value) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};
const formatDate = (value, options = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) =>
  new Intl.DateTimeFormat("fi-FI", options).format(parseDate(value));

let data = loadData();
let selectedHorse = 0;
let selectedDate = localDateString();
let visibleMonth = new Date();
visibleMonth.setDate(1);
let activePage = "home";

function blankHorse(name, age = "") {
  return {
    nimi: name,
    oikea_nimi: "",
    kutsumanimi: name,
    ika: age,
    rotu: "",
    sukupuoli: "Tamma",
    suhde: "Oma hevonen",
    sairaudet: "",
    laakitykset: "",
    allergiat: "",
    terveystiedot: "",
    tarha: "",
    tarhakaverit: "",
    ruokasuunnitelma_aamu: "",
    ruokasuunnitelma_ilta: "",
    kuva_polku: "",
    suku: {},
    viikkosuunnitelma: {},
    paiva_checklist: Object.fromEntries([
      ...HEALTH_GROUPS.flatMap(([, items]) => items.map(([key]) => [key, "Ei tarkistettu"])),
      ["huomiot", {}],
    ]),
    paiva_tarkistukset: {},
    treeni_journal: [],
    kalenteritapahtumat: [],
    treeni_ideat: [],
    tallityotehtavat: { aamu: [], paiva: [], ilta: [] },
    tallityotarkistukset: {},
    muistutukset: [],
    tallityopiilotetut: [],
    tallityoekstrat: [],
    ruokinta_taulukko: { heina: {}, vakirehu: {}, kivennainen: {} },
    huolto: {
      kengitys: "", raspaus: "", fysio: "", rokotukset: "", madotukset: "",
      muistiinpanot: "", lihashuolto: [], pikahuomiot: [],
    },
  };
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return { hevoset: [] };
    const parsed = JSON.parse(saved);
    return parsed && Array.isArray(parsed.hevoset) ? normalizeData(parsed) : { hevoset: [] };
  } catch (error) {
    console.error("Tallennettujen tietojen lukeminen epäonnistui.", error);
    showNotice("Tallennettuja tietoja ei voitu lukea. Tarkista tiedosto ennen tietojen tuontia.", true);
    return { hevoset: [] };
  }
}

function normalizeData(input) {
  const result = JSON.parse(JSON.stringify(input));
  result.hevoset = result.hevoset.map((horse, index) => {
    const normalized = { ...blankHorse(horse.nimi || ""), ...horse };
    if (typeof normalized.kuva_polku === "string" && normalized.kuva_polku.startsWith("data:image/")) {
      saveHorsePhoto(index, normalized.kuva_polku);
      normalized.kuva_polku = "";
    }
    const sourceChecklist = horse.paiva_checklist || {};
    normalized.paiva_checklist = { ...blankHorse("").paiva_checklist, ...sourceChecklist };
    normalized.paiva_tarkistukset = horse.paiva_tarkistukset || {};
    normalized.treeni_journal = Array.isArray(horse.treeni_journal) ? horse.treeni_journal : [];
    normalized.kalenteritapahtumat = Array.isArray(horse.kalenteritapahtumat) ? horse.kalenteritapahtumat : [];
    normalized.treeni_ideat = Array.isArray(horse.treeni_ideat) ? horse.treeni_ideat : [];
    normalized.tallityotehtavat = horse.tallityotehtavat || { aamu: [], paiva: [], ilta: [] };
    normalized.tallityotarkistukset = horse.tallityotarkistukset || {};
    normalized.tallityopiilotetut = Array.isArray(horse.tallityopiilotetut) ? horse.tallityopiilotetut : [];
    normalized.tallityoekstrat = Array.isArray(horse.tallityoekstrat) ? horse.tallityoekstrat : [];
    normalized.oikea_nimi = horse.oikea_nimi || "";
    normalized.kutsumanimi = horse.kutsumanimi || horse.nimi || "";
    normalized.varusteet = Array.isArray(horse.varusteet)
      ? horse.varusteet
      : typeof horse.varusteet === "string"
        ? horse.varusteet.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean)
        : [];
    normalized.muistutukset = Array.isArray(horse.muistutukset) ? horse.muistutukset : [];
    normalized.huolto = {
      ...blankHorse("").huolto,
      ...(horse.huolto || {}),
      lihashuolto: Array.isArray(horse.huolto?.lihashuolto) ? horse.huolto.lihashuolto : [],
      pikahuomiot: Array.isArray(horse.huolto?.pikahuomiot) ? horse.huolto.pikahuomiot : [],
    };

    for (const [, items] of HEALTH_GROUPS) {
      for (const [key, , oldKey, falseMeansIssue] of items) {
        let value = normalized.paiva_checklist[key];
        if (!(key in sourceChecklist) && oldKey && oldKey in sourceChecklist) {
          value = sourceChecklist[oldKey];
        }
        if (key === "loimi") {
          normalized.paiva_checklist[key] = LOIMI_OPTIONS.includes(value)
            ? value
            : "Ei loimea";
          continue;
        }
        if (typeof value === "boolean") {
          value = value ? "Kunnossa" : (falseMeansIssue ? "Huomioitavaa" : "Ei tarkistettu");
        }
        normalized.paiva_checklist[key] = STATUSES.includes(value) ? value : "Ei tarkistettu";
      }
    }
    return normalized;
  });
  return result;
}

async function deleteHorsePhoto(index) {
  try {
    const db = await openStateDatabase();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(DB_STORE, "readwrite");
      transaction.objectStore(DB_STORE).delete(`photo:${index}`);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  } catch (error) {
    console.warn("Kuvan poistaminen epäonnistui.", error);
  }
}

async function saveHorsePhoto(index, dataUrl) {
  try {
    const db = await openStateDatabase();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(DB_STORE, "readwrite");
      transaction.objectStore(DB_STORE).put(dataUrl, `photo:${index}`);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  } catch (error) {
    console.warn("Kuvan tallennus epäonnistui.", error);
  }
}

async function loadHorsePhotoFromDB(index) {
  try {
    const db = await openStateDatabase();
    const photo = await new Promise((resolve, reject) => {
      const transaction = db.transaction(DB_STORE, "readonly");
      const request = transaction.objectStore(DB_STORE).get(`photo:${index}`);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return photo || "";
  } catch (error) {
    console.warn("Kuvan lataus epäonnistui.", error);
    return "";
  }
}

function openStateDatabase() {
 return new Promise((resolve, reject) => {
   if (!("indexedDB" in window)) {
     reject(new Error("IndexedDB ei ole tuettu."));
     return;
   }
   const request = indexedDB.open(DB_NAME, 1);
   request.onupgradeneeded = () => {
     const db = request.result;
     if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
   };
   request.onsuccess = () => resolve(request.result);
   request.onerror = () => reject(request.error);
 });
}

async function saveDataToIndexedDB() {
 try {
   const db = await openStateDatabase();
   await new Promise((resolve, reject) => {
     const transaction = db.transaction(DB_STORE, "readwrite");
     transaction.objectStore(DB_STORE).put(data, "data");
     transaction.oncomplete = () => resolve();
     transaction.onerror = () => reject(transaction.error);
   });
   db.close();
 } catch (error) {
   console.warn("IndexedDB-tallennus ei onnistunut.", error);
 }
}

async function loadDataFromIndexedDB() {
 try {
   const db = await openStateDatabase();
   const stored = await new Promise((resolve, reject) => {
     const transaction = db.transaction(DB_STORE, "readonly");
     const request = transaction.objectStore(DB_STORE).get("data");
     request.onsuccess = () => resolve(request.result);
     request.onerror = () => reject(request.error);
   });
   db.close();
   if (stored && Array.isArray(stored.hevoset)) {
     data = normalizeData(stored);
     render();
   }
 } catch (error) {
   console.warn("IndexedDB-lataus ei onnistunut.", error);
 }
}

function persist() {
  try {
    const storageData = JSON.parse(JSON.stringify(data));
    storageData.hevoset.forEach((horse) => {
      horse.kuva_polku = "";
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storageData));
    saveDataToIndexedDB();
    return true;
  } catch (error) {
    const quotaError = error && (error.name === "QuotaExceededError" || error.code === 22);
    showNotice(
      quotaError
        ? "Selaimen tallennustila on täynnä. Vie ensin varmuuskopio Asetuksista ja poista suuri profiilikuva."
        : "Tallennus ei onnistunut. Tarkista selainasetukset ja vapauta tallennustilaa.",
      true,
    );
    console.error("Tietojen tallentaminen epäonnistui.", error);
    return false;
  }
}

function horse() {
  return data.hevoset[selectedHorse] || null;
}

function showNotice(message, isError = false) {
  const notice = $("#notice");
  notice.textContent = message;
  notice.classList.toggle("error", isError);
  notice.hidden = false;
  window.clearTimeout(showNotice.timeout);
  showNotice.timeout = window.setTimeout(() => { notice.hidden = true; }, 4200);
}

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function render() {
  renderHorseSelect();
  renderCalendar();
  renderHealth();
  renderTasks();
  renderJournal();
  renderHorses();
  renderHorseProfile();
  renderTrainingIdeas();
  renderCare();
  renderReminders();
  $("#today-label").textContent = formatDate(localDateString(), { weekday: "long", day: "numeric", month: "long" });
}

function renderHorseSelect() {
  const select = $("#horse-select");
  select.replaceChildren();
  if (!data.hevoset.length) {
    const option = new Option("Lisää tai tuo hevonen", "");
    select.add(option);
    select.disabled = true;
    return;
  }
  select.disabled = false;
  data.hevoset.forEach((item, index) => {
    const option = new Option(item.kutsumanimi || item.nimi || "Nimetön hevonen", String(index));
    option.selected = index === selectedHorse;
    select.add(option);
  });
}

function renderCalendar() {
  const grid = $("#calendar-grid");
  grid.replaceChildren();
  $("#calendar-title").textContent = `${MONTHS[visibleMonth.getMonth()]} ${visibleMonth.getFullYear()}`;
  $("#selected-date-title").textContent = formatDate(selectedDate);

  WEEKDAYS.forEach((day) => grid.append(make("span", "weekday", day)));
  if (!horse()) {
    grid.append(make("p", "empty-state", "Tuo ensin tallin tiedot tai lisää hevonen."));
    renderDayEntries();
    return;
  }

  const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const dayCount = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const today = localDateString();
  const journalDates = new Set(horse().treeni_journal.map((entry) => entry.pvm));
  const eventDates = new Set(horse().kalenteritapahtumat.map((entry) => entry.pvm));
  for (let blank = 0; blank < offset; blank += 1) grid.append(make("span", "day-empty"));

  for (let day = 1; day <= dayCount; day += 1) {
    const date = `${visibleMonth.getFullYear()}-${String(visibleMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const button = make("button", "day-button", String(day));
    button.type = "button";
    button.setAttribute("aria-label", formatDate(date));
    if (date === today) button.classList.add("today");
    if (date === selectedDate) button.classList.add("selected");
    if (journalDates.has(date)) button.classList.add("has-entry");
    if (eventDates.has(date)) button.classList.add("has-event");
    button.addEventListener("click", () => {
      selectedDate = date;
      $("#health-date").value = date;
      $("#task-date").value = date;
      $("#journal-date").value = date;
      renderCalendar();
      renderHealth();
    });
    grid.append(button);
  }
  renderDayEntries();
}

function renderDayEntries() {
  const list = $("#day-entries");
  list.replaceChildren();
  const entries = horse()?.treeni_journal.filter((entry) => entry.pvm === selectedDate) || [];
  const calendarEvents = horse()?.kalenteritapahtumat.filter((entry) => entry.pvm === selectedDate) || [];
  if (!entries.length && !calendarEvents.length) {
    list.append(make("div", "empty-state", "Ei merkintöjä tälle päivälle."));
    return;
  }
  calendarEvents.forEach((entry) => {
    const card = make("article", "entry-card calendar-event-card");
    card.append(make("h3", "", entry.tyyppi || "Kalenterimerkintä"));
    if (entry.nimi) card.append(make("p", "", entry.nimi));
    if (entry.muistiinpanot) card.append(make("p", "", entry.muistiinpanot));
    const remove = make("button", "task-mini-button", "Poista");
    remove.type = "button";
    remove.addEventListener("click", () => removeCalendarEvent(entry.id));
    card.append(remove);
    list.append(card);
  });
  entries.forEach((entry) => {
    const card = make("article", "entry-card");
    card.append(make("h3", "", entry.laji || "Treenimerkintä"));
    if (entry.hevonen) card.append(make("p", "", `Hevonen: ${entry.hevonen}`));
    if (entry.oma_arvio) card.append(make("p", "", `Oma fiilis: ${entry.oma_arvio}`));
    if (entry.oivallus) card.append(make("p", "", `Muisto: ${entry.oivallus}`));
    list.append(card);
  });
}

function currentHealthRecord() {
  const selectedHorseData = horse();
  if (!selectedHorseData) return { statuses: {}, notes: {} };
  const records = selectedHorseData.paiva_tarkistukset || {};
  const record = records[selectedDate] || selectedHorseData.paiva_checklist || {};
  return { statuses: record, notes: record.huomiot || {} };
}

function renderHealth() {
  const container = $("#health-groups");
  if (!container) return;
  container.replaceChildren();
  $("#health-date").value = selectedDate;
  if (!horse()) {
    container.append(make("div", "empty-state", "Tuo tallin tiedot tai lisää hevonen ensin."));
    return;
  }
  const record = currentHealthRecord();
  HEALTH_GROUPS.forEach(([title, items]) => {
    const group = make("section", "card health-group");
    group.append(make("h2", "", title));
    items.forEach(([key, label]) => {
      const row = make("div", "health-item");
      const top = make("div", "health-item-top");
      top.append(make("label", "", label));
      const select = document.createElement("select");
      select.setAttribute("aria-label", `${label}: tila`);
      if (key === "loimi") {
        LOIMI_OPTIONS.forEach((optionLabel) => {
          const option = new Option(optionLabel, optionLabel);
          option.selected = (record.statuses[key] || "Ei loimea") === optionLabel;
          select.add(option);
        });
      } else {
        STATUSES.forEach((status) => {
          const option = new Option(status, status);
          option.selected = record.statuses[key] === status;
          select.add(option);
        });
      }
      select.dataset.healthStatus = key;
      top.append(select);
      const note = document.createElement("input");
      note.type = "text";
      note.className = "health-note";
      note.placeholder = "Huomio (valinnainen)";
      note.setAttribute("aria-label", `${label}: huomio`);
      note.value = record.notes[key] || "";
      note.dataset.healthNote = key;
      row.append(top, note);
      group.append(row);
    });
    container.append(group);
  });
}

function saveHealth() {
  if (!horse()) {
    showNotice("Lisää tai tuo hevonen ensin.", true);
    return;
  }
  const statuses = {};
  const notes = {};
  document.querySelectorAll("[data-health-status]").forEach((select) => {
    statuses[select.dataset.healthStatus] = select.value;
  });
  document.querySelectorAll("[data-health-note]").forEach((input) => {
    if (input.value.trim()) notes[input.dataset.healthNote] = input.value.trim();
  });
  const record = { ...statuses, huomiot: notes };
  const previousChecklist = horse().paiva_checklist;
  const previousRecords = horse().paiva_tarkistukset || {};
  horse().paiva_tarkistukset = { ...previousRecords, [selectedDate]: record };
  horse().paiva_checklist = record;
  if (!persist()) {
    horse().paiva_tarkistukset = previousRecords;
    horse().paiva_checklist = previousChecklist;
    return;
  }
  showNotice("Päivän vointi tallennettu tälle laitteelle.");
}

function stallTaskItems(period) {
  const preset = STALL_TASKS.find(([key]) => key === period)?.[2] || [];
  const custom = horse()?.tallityotehtavat?.[period] || [];
  return [
    ...preset.map(([id, label]) => ({ id, label, preset: true })),
    ...custom.map((task) => ({ id: task.id, label: task.text, preset: false, period })),
  ];
}

function renderTasks() {
  const container = $("#stall-task-groups");
  if (!container) return;
  $("#task-date").value = selectedDate;
  container.replaceChildren();
  if (!horse()) {
    container.append(make("div", "empty-state", "Lisää tai tuo hevonen ensin."));
    return;
  }
  const record = horse().tallityotarkistukset?.[selectedDate] || {};
  STALL_TASKS.forEach(([period, title]) => {
    const group = make("section", "card task-group");
    const heading = make("div", "task-group-heading");
    heading.append(make("h2", "", title));
    const actions = make("div", "task-heading-actions");
    const hideRoutines = make("button", "text-button", isPeriodHidden(period) ? "Näytä rutiinit" : "Piilota rutiinit");
    hideRoutines.type = "button";
    hideRoutines.addEventListener("click", () => togglePeriodRoutines(period));
    const addButton = make("button", "text-button", "+ Lisää");
    addButton.type = "button";
    addButton.addEventListener("click", () => addCustomTask(period));
    actions.append(hideRoutines, addButton);
    heading.append(actions);
    group.append(heading);
    if (!isPeriodHidden(period)) {
      stallTaskItems(period).filter((task) => task.preset).forEach((task) => {
        group.append(makeRoutineTaskRow(task, period, record));
      });
    }
    const customTasks = stallTaskItems(period).filter((task) => !task.preset);
    if (customTasks.length) {
      customTasks.forEach((task) => group.append(makeCustomTaskRow(task, period, record)));
    } else if (!isPeriodHidden(period)) {
      const empty = make("div", "task-custom-empty", "Ei lisätehtäviä.");
      group.append(empty);
    }
    container.append(group);
  });
  const extraGroup = make("section", "card task-group extra-task-group");
  const extraHeading = make("div", "task-group-heading");
  extraHeading.append(make("h2", "", "Ekstratehtävät"));
  const addExtra = make("button", "text-button", "+ Lisää ekstratehtävä");
  addExtra.type = "button";
  addExtra.addEventListener("click", addExtraTask);
  extraHeading.append(addExtra);
  extraGroup.append(extraHeading);
  const extraTasks = horse().tallityoekstrat || [];
  if (!extraTasks.length) extraGroup.append(make("div", "task-custom-empty", "Ei ekstratehtäviä."));
  extraTasks.forEach((task) => {
    const row = make("div", "task-item extra-task-item");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.extraTaskId = task.id;
    checkbox.checked = (record.ekstrat || []).includes(task.id);
    const text = make("span", "", task.text);
    const edit = make("button", "task-mini-button", "Muokkaa");
    edit.type = "button";
    edit.addEventListener("click", () => editExtraTask(task.id));
    const remove = make("button", "task-mini-button", "Poista");
    remove.type = "button";
    remove.addEventListener("click", () => removeExtraTask(task.id));
    const actions = make("div", "task-mini-actions");
    actions.append(edit, remove);
    row.append(checkbox, text, actions);
    extraGroup.append(row);
  });
  container.append(extraGroup);
}

function isPeriodHidden(period) {
  return (horse()?.tallityopiilotetut || []).includes(period);
}

function togglePeriodRoutines(period) {
  const hidden = horse().tallityopiilotetut || [];
  horse().tallityopiilotetut = hidden.includes(period)
    ? hidden.filter((item) => item !== period)
    : [...hidden, period];
  persist();
  renderTasks();
}

function makeRoutineTaskRow(task, period, record) {
  const row = make("div", "task-item");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.dataset.taskPeriod = period;
  checkbox.dataset.taskId = task.id;
  checkbox.checked = (record[period] || []).includes(task.id);
  const text = make("span", "", task.label);
  row.append(checkbox, text);
  return row;
}

function makeCustomTaskRow(task, period, record) {
  const row = make("div", "task-item custom-task-item");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.dataset.taskPeriod = period;
  checkbox.dataset.taskId = task.id;
  checkbox.checked = (record[period] || []).includes(task.id);
  const text = make("span", "", task.label);
  const edit = make("button", "task-mini-button", "Muokkaa");
  edit.type = "button";
  edit.addEventListener("click", () => editCustomTask(period, task.id));
  const remove = make("button", "task-mini-button", "Poista");
  remove.type = "button";
  remove.addEventListener("click", () => removeCustomTask(period, task.id));
  const actions = make("div", "task-mini-actions");
  actions.append(edit, remove);
  row.append(checkbox, text, actions);
  return row;
}

function saveTasks() {
  if (!horse()) {
    showNotice("Lisää tai tuo hevonen ensin.", true);
    return;
  }
  const record = { aamu: [], paiva: [], ilta: [], ekstrat: [] };
  document.querySelectorAll("[data-task-period][data-task-id]").forEach((checkbox) => {
    if (checkbox.checked) record[checkbox.dataset.taskPeriod].push(checkbox.dataset.taskId);
  });
  document.querySelectorAll("[data-extra-task-id]").forEach((checkbox) => {
    if (checkbox.checked) record.ekstrat.push(checkbox.dataset.extraTaskId);
  });
  const previous = horse().tallityotarkistukset || {};
  horse().tallityotarkistukset = { ...previous, [selectedDate]: record };
  if (!persist()) {
    horse().tallityotarkistukset = previous;
    return;
  }
  showNotice("Tallitöiden työlista tallennettu.");
}

function addCustomTask(period) {
  if (!horse()) return;
  const text = window.prompt("Tehtävän nimi?");
  if (!text || !text.trim()) return;
  const periodTasks = horse().tallityotehtavat?.[period] || [];
  periodTasks.push({
    id: `oma_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    text: text.trim(),
  });
  horse().tallityotehtavat = {
    aamu: horse().tallityotehtavat?.aamu || [],
    paiva: horse().tallityotehtavat?.paiva || [],
    ilta: horse().tallityotehtavat?.ilta || [],
  };
  horse().tallityotehtavat[period] = periodTasks;
  if (!persist()) {
    periodTasks.pop();
    return;
  }
  renderTasks();
  showNotice("Oma tehtävä lisätty.");
}

function editCustomTask(period, id) {
  const tasks = horse()?.tallityotehtavat?.[period] || [];
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  const text = window.prompt("Muokkaa tehtävää", task.text);
  if (!text || !text.trim()) return;
  task.text = text.trim();
  if (persist()) {
    renderTasks();
    showNotice("Tehtävä muokattu.");
  }
}

function removeCustomTask(period, id) {
  if (!window.confirm("Poistetaanko tehtävä?")) return;
  const tasks = horse()?.tallityotehtavat?.[period] || [];
  horse().tallityotehtavat[period] = tasks.filter((item) => item.id !== id);
  if (persist()) {
    renderTasks();
    showNotice("Tehtävä poistettu.");
  }
}

function addExtraTask() {
  if (!horse()) return;
  const text = window.prompt("Ekstratehtävän nimi?");
  if (!text || !text.trim()) return;
  horse().tallityoekstrat = horse().tallityoekstrat || [];
  horse().tallityoekstrat.push({
    id: `extra_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    text: text.trim(),
  });
  if (persist()) {
    renderTasks();
    showNotice("Ekstratehtävä lisätty.");
  }
}

function editExtraTask(id) {
  const task = (horse()?.tallityoekstrat || []).find((item) => item.id === id);
  if (!task) return;
  const text = window.prompt("Muokkaa ekstratehtävää", task.text);
  if (!text || !text.trim()) return;
  task.text = text.trim();
  if (persist()) {
    renderTasks();
    showNotice("Ekstratehtävä muokattu.");
  }
}

function renderCare() {
  const form = $("#care-form");
  if (!form) return;
  if (!horse()) {
    form.hidden = true;
    return;
  }
  form.hidden = false;
  const care = horse().huolto || {};
  $("#care-farrier").value = care.kengitys || "";
  $("#care-trimming").value = care.raspaus || "";
  $("#care-physio").value = care.fysio || "";
  $("#care-vaccination").value = care.rokotukset || "";
  $("#care-worming").value = care.madotukset || "";
  $("#care-notes").value = care.muistiinpanot || "";
  const summary = $("#care-summary");
  summary.replaceChildren();
  const dates = [
    ["Kengitys", care.kengitys],
    ["Raspaus", care.raspaus],
    ["Fysio / hieronta", care.fysio],
    ["Rokotus", care.rokotukset],
    ["Madotus", care.madotukset],
  ].filter(([, date]) => date);
  dates.forEach(([label, date]) => {
    const card = make("article", "entry-card care-summary-card");
    card.append(make("h3", "", label));
    card.append(make("p", "", `Viimeisin: ${date}`));
    summary.append(card);
  });
  (care.pikahuomiot || []).forEach((entry) => {
    if (typeof entry === "string") return;
    if (entry.valmis) return;
    const card = make("article", "entry-card care-summary-card");
    card.append(make("h3", "", "Pikahuomio"));
    card.append(make("p", "", entry.text));
    const done = make("button", "task-mini-button", "Merkitse tehdyksi");
    done.type = "button";
    done.addEventListener("click", () => completeQuickCare(entry.id));
    card.append(done);
    summary.append(card);
  });
  document.querySelectorAll("#care-recovery-options input").forEach((checkbox) => {
    checkbox.checked = false;
  });
  $("#care-log").replaceChildren();
  (care.lihashuolto || []).forEach((entry) => {
    const card = make("article", "entry-card");
    card.append(make("h3", "", entry.tyyppi));
    card.append(make("p", "", `${entry.pvm || "Päivämäärä ei lisätty"}${entry.muistiinpanot ? ` · ${entry.muistiinpanot}` : ""}`));
    $("#care-log").append(card);
  });
  (care.pikahuomiot || []).forEach((entry) => {
    const text = typeof entry === "string" ? entry : entry.text;
    const card = make("article", "entry-card");
    card.append(make("h3", "", "Pikahuomio"));
    card.append(make("p", "", text));
    $("#care-log").append(card);
  });
}

function saveCare(event) {
  event.preventDefault();
  if (!horse()) return;
  const previous = horse().huolto || {};
  const recoveryEntries = [...(previous.lihashuolto || [])];
  document.querySelectorAll("#care-recovery-options input:checked").forEach((checkbox) => {
    recoveryEntries.push({
      id: `care_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      tyyppi: checkbox.value,
      pvm: localDateString(),
      muistiinpanot: "",
    });
  });
  const quickNote = $("#care-quick-note").value.trim();
  const quickNotes = [...(previous.pikahuomiot || [])];
  if (quickNote) quickNotes.unshift({
    id: `quick_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    text: quickNote,
    valmis: false,
  });
  horse().huolto = {
    kengitys: $("#care-farrier").value,
    raspaus: $("#care-trimming").value,
    fysio: $("#care-physio").value,
    rokotukset: $("#care-vaccination").value,
    madotukset: $("#care-worming").value,
    muistiinpanot: $("#care-notes").value.trim(),
    lihashuolto: recoveryEntries,
    pikahuomiot: quickNotes,
  };
  if (!persist()) {
    horse().huolto = previous;
    return;
  }
  $("#care-quick-note").value = "";
  renderCare();
  showNotice("Huoltotiedot tallennettu.");
}

function completeQuickCare(id) {
  if (!horse()) return;
  const care = horse().huolto || {};
  care.pikahuomiot = (care.pikahuomiot || []).map((entry) => {
    if (typeof entry === "string") return entry;
    return entry.id === id ? { ...entry, valmis: true } : entry;
  });
  horse().huolto = care;
  if (persist()) {
    renderCare();
    showNotice("Pikahuomio merkitty tehdyksi.");
  }
}

function addCareRecovery() {
  if (!horse()) return;
  const text = window.prompt("Lisää lihashuollon tai palautumisen tiedot?");
  if (!text || !text.trim()) return;
  const care = horse().huolto || {};
  care.lihashuolto = [...(care.lihashuolto || [])];
  care.lihashuolto.unshift({
    id: `care_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tyyppi: "Lihashuolto",
    pvm: localDateString(),
    muistiinpanot: text.trim(),
  });
  horse().huolto = care;
  if (persist()) {
    renderCare();
    showNotice("Lihashuoltomuistiinpano lisätty.");
  }
}

function renderReminders() {
  const list = $("#reminder-list");
  if (!list) return;
  list.replaceChildren();
  updateNotificationStatus();
  if (!horse()) {
    list.append(make("div", "empty-state", "Lisää tai tuo hevonen ensin."));
    return;
  }
  const now = new Date();
  const reminders = (horse().muistutukset || [])
    .filter((item) => !item.done)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  if (!reminders.length) {
    list.append(make("div", "empty-state", "Ei tulevia muistutuksia."));
    return;
  }
  reminders.forEach((item) => {
    const card = make("article", "entry-card");
    card.append(make("h3", "", item.text));
    card.append(make("p", "", `${item.type} · ${formatDate(item.date, { day: "numeric", month: "long", year: "numeric" })} klo ${item.time}`));
    const due = new Date(`${item.date}T${item.time}:00`);
    if (due < now) card.classList.add("reminder-overdue");
    const done = make("button", "task-mini-button", "Merkitse tehdyksi");
    done.type = "button";
    done.addEventListener("click", () => completeReminder(item.id));
    card.append(done);
    list.append(card);
  });
}

function submitReminder(event) {
  event.preventDefault();
  if (!horse()) {
    showNotice("Lisää tai tuo hevonen ensin.", true);
    return;
  }
  const item = {
    id: `reminder_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    text: $("#reminder-text").value.trim(),
    date: $("#reminder-date").value,
    time: $("#reminder-time").value,
    type: $("#reminder-type").value,
    done: false,
  };
  if (!item.text || !item.date || !item.time) return;
  horse().muistutukset = [...(horse().muistutukset || []), item];
  if (!persist()) {
    horse().muistutukset.pop();
    return;
  }
  $("#reminder-form").reset();
  $("#reminder-time").value = "09:00";
  renderReminders();
  showNotice("Muistutus lisätty.");
}

function completeReminder(id) {
  if (!horse()) return;
  const item = (horse().muistutukset || []).find((entry) => entry.id === id);
  if (item) item.done = true;
  if (persist()) {
    renderReminders();
    showNotice("Muistutus merkitty tehdyksi.");
  }
}

async function enableNotifications() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    showNotice("Tämä selain ei tue ilmoituksia.", true);
    return;
  }
  const permission = await Notification.requestPermission();
  updateNotificationStatus(permission);
  if (permission === "granted") {
    showNotice("Muistutusilmoitukset sallittu.");
    checkDueReminders();
  } else {
    showNotice("Ilmoituksia ei sallittu.", true);
  }
}

function updateNotificationStatus(permission) {
  const status = $("#notification-status");
  if (!status) return;
  const current = permission || (("Notification" in window) ? Notification.permission : "unsupported");
  status.textContent = current === "granted"
    ? "Muistutusilmoitukset ovat käytössä."
    : current === "denied"
      ? "Ilmoitukset on estetty selaimen asetuksista."
      : "Ilmoituksia ei ole vielä otettu käyttöön.";
}

function checkDueReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted" || !horse()) return;
  const now = new Date();
  const due = (horse().muistutukset || []).filter((item) => {
    if (item.done || item.notified) return false;
    return new Date(`${item.date}T${item.time}:00`) <= now;
  });
  due.forEach((item) => {
    new Notification(item.text, {
      body: `${item.type} · ${item.date} klo ${item.time}`,
      icon: "./icon.svg",
      tag: item.id,
    });
    item.notified = true;
  });
  if (due.length) persist();
}

function removeExtraTask(id) {
  if (!window.confirm("Poistetaanko ekstratehtävä?")) return;
  horse().tallityoekstrat = (horse()?.tallityoekstrat || []).filter((item) => item.id !== id);
  if (persist()) {
    renderTasks();
    showNotice("Ekstratehtävä poistettu.");
  }
}

function renderJournal() {
  const list = $("#journal-entries");
  if (!list) return;
  list.replaceChildren();
  const entries = horse()?.treeni_journal || [];
  if (!entries.length) {
    list.append(make("div", "empty-state", "Treenimerkintöjä ei ole vielä. Jokainen pieni edistysaskel on kirjaamisen arvoinen."));
    return;
  }
  entries.forEach((entry) => {
    const card = make("article", "entry-card");
    let heading = entry.laji || "Treenimerkintä";
    if (entry.pvm) heading = `${formatDate(entry.pvm, { day: "numeric", month: "short", year: "numeric" })} · ${heading}`;
    card.append(make("h3", "", heading));
    if (entry.hevonen) card.append(make("p", "", `Hevonen: ${entry.hevonen}`));
    if (entry.fiilis_ennen || entry.fiilis_jalkeen) {
      card.append(make("p", "", `Fiilis: ${entry.fiilis_ennen || "ennen ei valittu"} → ${entry.fiilis_jalkeen || "jälkeen ei valittu"}`));
    }
    if (entry.saa || entry.pohja) {
      card.append(make("p", "", `Olostehdot: ${entry.saa || "sää ei valittu"} · ${entry.pohja || "pohja ei valittu"}`));
    }
    if (entry.oma_arvio) card.append(make("p", "", `Oma fiilis: ${entry.oma_arvio}`));
    if (entry.oivallus) card.append(make("p", "", `Muisto: ${entry.oivallus}`));
    list.append(card);
  });
}

function renderHorseProfile() {
  if (!$("#horse-profile-form")) return;
  const currentHorse = horse();
  $("#horse-profile-form").hidden = !currentHorse;
  if (!currentHorse) return;
  $("#horse-profile-title").textContent = currentHorse.kutsumanimi || currentHorse.nimi || "Hevosen profiili";
  $("#profile-real-name").value = currentHorse.oikea_nimi || currentHorse.nimi || "";
  $("#profile-nickname").value = currentHorse.kutsumanimi || currentHorse.nimi || "";
  $("#profile-age").value = currentHorse.ika || "";
  $("#profile-breed").value = currentHorse.rotu || "";
  $("#profile-sex").value = currentHorse.sukupuoli || "Tamma";
  $("#profile-relation").value = currentHorse.suhde || "Oma hevonen";
  $("#profile-diseases").value = currentHorse.sairaudet || "";
  $("#profile-medications").value = currentHorse.laakitykset || "";
  $("#profile-allergies").value = currentHorse.allergiat || "";
  $("#profile-health").value = currentHorse.terveystiedot || "";
  $("#profile-paddock").value = currentHorse.tarha || "";
  $("#profile-paddock-mates").value = currentHorse.tarhakaverit || "";
  $("#profile-morning-feed").value = currentHorse.ruokasuunnitelma_aamu || "";
  $("#profile-evening-feed").value = currentHorse.ruokasuunnitelma_ilta || "";
  $("#profile-tack").value = (currentHorse.varusteet || []).join("\n");
  const photo = $("#horse-photo-preview");
  const placeholder = $("#horse-photo-placeholder");
  photo.removeAttribute("src");
  photo.hidden = true;
  placeholder.hidden = false;
  loadHorsePhotoFromDB(selectedHorse).then((photoUrl) => {
    if (selectedHorse !== data.hevoset.indexOf(currentHorse)) return;
    if (photoUrl) {
      photo.src = photoUrl;
      photo.hidden = false;
      placeholder.hidden = true;
    }
  });
}

function saveHorseProfile(event) {
  event.preventDefault();
  if (!horse()) {
    showNotice("Lisää hevonen ensin.", true);
    return;
  }
  const previous = { ...horse() };
  Object.assign(horse(), {
    oikea_nimi: $("#profile-real-name").value.trim(),
    kutsumanimi: $("#profile-nickname").value.trim(),
    nimi: $("#profile-nickname").value.trim() || $("#profile-real-name").value.trim(),
    ika: $("#profile-age").value.trim(),
    rotu: $("#profile-breed").value.trim(),
    sukupuoli: $("#profile-sex").value,
    suhde: $("#profile-relation").value,
    sairaudet: $("#profile-diseases").value.trim(),
    laakitykset: $("#profile-medications").value.trim(),
    allergiat: $("#profile-allergies").value.trim(),
    terveystiedot: $("#profile-health").value.trim(),
    tarha: $("#profile-paddock").value.trim(),
    tarhakaverit: $("#profile-paddock-mates").value.trim(),
    ruokasuunnitelma_aamu: $("#profile-morning-feed").value.trim(),
    ruokasuunnitelma_ilta: $("#profile-evening-feed").value.trim(),
    varusteet: $("#profile-tack").value
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean),
  });
  if (!persist()) {
    Object.assign(horse(), previous);
    return;
  }
  render();
  showNotice("Hevosen profiili tallennettu.");
}

function loadHorsePhoto(file) {
  if (!file || !horse()) return;
  if (!file.type.startsWith("image/")) {
    showNotice("Valitse kuvatiedosto.", true);
    return;
  }
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    const image = new Image();
    image.onload = async () => {
      const maxSize = 900;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL("image/jpeg", 0.78);
      horse().kuva_polku = "";
      await saveHorsePhoto(selectedHorse, compressed);
      persist();
      renderHorseProfile();
      showNotice("Hevosen kuva tallennettu.");
    };
    image.onerror = () => showNotice("Kuvan käsittely epäonnistui.", true);
    image.src = String(reader.result);
  });
  reader.readAsDataURL(file);
}

function removeHorsePhoto() {
  if (!horse()) return;
  horse().kuva_polku = "";
  if (persist()) {
    deleteHorsePhoto(selectedHorse);
    renderHorseProfile();
    showNotice("Hevosen kuva poistettu.");
  }
}

function renderHorses() {
  const list = $("#horse-cards");
  if (!list) return;
  list.replaceChildren();
  if (!data.hevoset.length) {
    list.append(make("div", "empty-state", "Kun olet valmis, voit tuoda tietokoneen tallitiedot tai lisätä hevosen käsin."));
    return;
  }
  data.hevoset.forEach((item, index) => {
    const card = make("article", `entry-card horse-card${index === selectedHorse ? " selected-horse" : ""}`);
    const details = make("div");
    details.append(make("h3", "", item.kutsumanimi || item.nimi || "Nimetön hevonen"));
    if (item.oikea_nimi) details.append(make("p", "", `Oikea nimi: ${item.oikea_nimi}`));
    details.append(make("p", "", item.ika || "Ikää ei lisätty"));
    if (item.rotu) details.append(make("p", "", item.rotu));
    if (item.tarha) details.append(make("p", "", `Tarha: ${item.tarha}`));
    const select = make("button", "", "Avaa profiili");
    select.type = "button";
    select.addEventListener("click", () => {
      selectedHorse = index;
      renderHorseProfile();
      goTo("horse-profile");
    });
    card.append(details, select);
    list.append(card);
  });
}

function goTo(page) {
  activePage = page;
  document.querySelectorAll(".page").forEach((section) => {
    const selected = section.id === `${page}-page`;
    section.classList.toggle("active", selected);
    section.hidden = !selected;
  });
  document.querySelectorAll(".nav-item").forEach((button) => {
    const selected = button.dataset.page === page;
    button.classList.toggle("active", selected);
    if (selected) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (page === "health") renderHealth();
  if (page === "tasks") renderTasks();
  if (page === "ideas") renderTrainingIdeas();
  if (page === "care") renderCare();
  if (page === "journal") renderJournal();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function addHorse() {
  const name = window.prompt("Hevosen nimi?");
  if (!name || !name.trim()) return;
  const age = window.prompt("Ikä tai syntymävuosi (vapaaehtoinen)") || "";
  data.hevoset.push(blankHorse(name.trim(), age.trim()));
  selectedHorse = data.hevoset.length - 1;
  if (!persist()) {
    data.hevoset.pop();
    selectedHorse = Math.max(0, data.hevoset.length - 1);
    return;
  }
  render();
  showNotice(`${name.trim()} lisätty.`);
}

async function checkStorageStatus() {
  const status = $("#storage-status");
  if (!status) return;
  if (!navigator.storage || !navigator.storage.estimate) {
    status.textContent = "Tallennustilan tarkistus ei ole tuettu tässä selaimessa.";
    return;
  }
  try {
    const estimate = await navigator.storage.estimate();
    const used = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const usedMb = (used / 1024 / 1024).toFixed(1);
    const quotaMb = quota ? (quota / 1024 / 1024).toFixed(0) : "?";
    status.textContent = `Sovelluksen tallennustila: ${usedMb} Mt / ${quotaMb} Mt`;
  } catch (error) {
    status.textContent = "Tallennustilaa ei voitu tarkistaa.";
  }
}

function exportData() {
  if (!data.hevoset.length) {
    showNotice("Ei vietäviä tallitietoja.", true);
    return;
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `talli_muisti-${localDateString()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showNotice("Varmuuskopio ladattu. Siirrä JSON-tiedosto tietokoneelle.");
}

async function importData(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || !Array.isArray(parsed.hevoset) || parsed.hevoset.some((item) => !item || typeof item !== "object")) {
      throw new Error("Tiedostossa ei ole kelvollista hevoslistaa.");
    }
    if (!window.confirm("Tuodaanko tiedot? Tämä korvaa tämän selaimen tallennetut hevostiedot.")) return;
    const previousData = data;
    const previousSelection = selectedHorse;
    data = normalizeData(parsed);
    selectedHorse = 0;
    if (!persist()) {
      data = previousData;
      selectedHorse = previousSelection;
      render();
      return;
    }
    render();
    showNotice(`${data.hevoset.length} hevosen tiedot tuotu.`);
  } catch (error) {
    showNotice(`Tiedoston tuonti epäonnistui: ${error.message}`, true);
  } finally {
    $("#import-file").value = "";
  }
}

function renderTrainingIdeas() {
  const list = $("#training-ideas");
  if (!list) return;
  list.replaceChildren();
  const ideas = horse()?.treeni_ideat || [];
  const filter = $("#idea-filter")?.value || "";
  const visibleIdeas = filter ? ideas.filter((idea) => idea.category === filter) : ideas;
  if (!visibleIdeas.length) {
    list.append(make("div", "empty-state", "Ei vielä tallennettuja treeni-ideoita. Lisää ensimmäinen ohjelma lomakkeella."));
    return;
  }
  visibleIdeas.forEach((idea) => {
    const card = make("article", "entry-card idea-card");
    card.append(make("div", "idea-card-category", idea.category));
    card.append(make("h3", "", idea.title));
    card.append(make("p", "", idea.description));
    const actions = make("div", "idea-card-actions");
    const remove = make("button", "", "Poista");
    remove.type = "button";
    remove.addEventListener("click", () => removeTrainingIdea(idea.id));
    actions.append(remove);
    card.append(actions);
    list.append(card);
  });
}

function submitTrainingIdea(event) {
  event.preventDefault();
  if (!horse()) {
    showNotice("Lisää tai tuo hevonen ensin.", true);
    return;
  }
  const title = $("#idea-title").value.trim();
  const description = $("#idea-description").value.trim();
  if (!title || !description) return;
  const previous = horse().treeni_ideat || [];
  horse().treeni_ideat = [{
    id: `idea_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    category: $("#idea-category").value,
    title,
    description,
  }, ...previous];
  if (!persist()) {
    horse().treeni_ideat = previous;
    return;
  }
  $("#training-idea-form").reset();
  renderTrainingIdeas();
  showNotice("Treeni-idea tallennettu.");
}

function removeTrainingIdea(id) {
  if (!horse()) return;
  if (!window.confirm("Poistetaanko tämä treeni-idea?")) return;
  const previous = horse().treeni_ideat || [];
  horse().treeni_ideat = previous.filter((idea) => idea.id !== id);
  if (!persist()) horse().treeni_ideat = previous;
  else renderTrainingIdeas();
}

function submitCalendarEvent(event) {
  event.preventDefault();
  if (!horse()) return;
  const eventEntry = {
    id: `calendar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    pvm: selectedDate,
    tyyppi: $("#calendar-event-type").value,
    nimi: $("#calendar-event-name").value.trim(),
    muistiinpanot: $("#calendar-event-notes").value.trim(),
  };
  horse().kalenteritapahtumat = [...(horse().kalenteritapahtumat || []), eventEntry];
  if (!persist()) {
    horse().kalenteritapahtumat.pop();
    return;
  }
  $("#calendar-event-form").reset();
  $("#calendar-event-form").hidden = true;
  renderCalendar();
  showNotice("Kalenterimerkintä tallennettu.");
}

function removeCalendarEvent(id) {
  if (!horse() || !window.confirm("Poistetaanko kalenterimerkintä?")) return;
  const previous = horse().kalenteritapahtumat || [];
  horse().kalenteritapahtumat = previous.filter((entry) => entry.id !== id);
  if (!persist()) {
    horse().kalenteritapahtumat = previous;
    return;
  }
  renderCalendar();
  showNotice("Kalenterimerkintä poistettu.");
}

function submitJournal(event) {
  event.preventDefault();
  if (!horse()) {
    showNotice("Lisää tai tuo hevonen ensin.", true);
    return;
  }
  const entry = {
    pvm: $("#journal-date").value || localDateString(),
    laji: $("#journal-type").value,
    kaytokset: [],
    hevonen: $("#journal-horse").value.trim() || "-",
    fiilis_ennen: $("#journal-mood-before").value || "",
    fiilis_jalkeen: $("#journal-mood-after").value || "",
    saa: $("#journal-weather").value || "",
    pohja: $("#journal-ground").value || "",
    oma_arvio: $("#journal-rider").value.trim() || "-",
    oivallus: $("#journal-note").value.trim() || "-",
  };
  horse().treeni_journal.unshift(entry);
  if (!persist()) {
    horse().treeni_journal.shift();
    return;
  }
  $("#journal-form").reset();
  $("#journal-date").value = selectedDate;
  render();
  showNotice("Treenimerkintä tallennettu.");
}

$("#horse-select").addEventListener("change", (event) => {
  selectedHorse = Number(event.target.value);
  render();
});
$("#previous-month").addEventListener("click", () => {
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
  renderCalendar();
});
$("#next-month").addEventListener("click", () => {
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
  renderCalendar();
});
$("#health-date").addEventListener("change", (event) => {
  if (!event.target.value) return;
  selectedDate = event.target.value;
  const date = parseDate(selectedDate);
  visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
  renderCalendar();
  renderHealth();
  renderTasks();
});
$("#task-date").addEventListener("change", (event) => {
  if (!event.target.value) return;
  selectedDate = event.target.value;
  const date = parseDate(selectedDate);
  visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
  $("#health-date").value = selectedDate;
  $("#journal-date").value = selectedDate;
  renderCalendar();
  renderTasks();
});
$("#journal-date").value = selectedDate;
$("#save-health").addEventListener("click", saveHealth);
$("#save-tasks").addEventListener("click", saveTasks);
$("#task-back").addEventListener("click", () => goTo("home"));
$("#journal-form").addEventListener("submit", submitJournal);
$("#calendar-event-form").addEventListener("submit", submitCalendarEvent);
$("#add-calendar-event").addEventListener("click", () => {
  $("#calendar-event-form").hidden = false;
  $("#calendar-event-name").focus();
});
$("#cancel-calendar-event").addEventListener("click", () => {
  $("#calendar-event-form").reset();
  $("#calendar-event-form").hidden = true;
});
$("#training-idea-form").addEventListener("submit", submitTrainingIdea);
$("#idea-filter").addEventListener("change", renderTrainingIdeas);
$("#ideas-back").addEventListener("click", () => goTo("home"));
$("#add-horse").addEventListener("click", addHorse);
$("#import-file").addEventListener("change", (event) => importData(event.target.files[0]));
$("#horse-profile-form").addEventListener("submit", saveHorseProfile);
$("#choose-horse-photo").addEventListener("click", () => $("#horse-photo-file").click());
$("#horse-photo-file").addEventListener("change", (event) => loadHorsePhoto(event.target.files[0]));
$("#remove-horse-photo").addEventListener("click", removeHorsePhoto);
$("#horse-profile-back").addEventListener("click", () => goTo("horses"));
$("#settings-back").addEventListener("click", () => goTo("home"));
$("#settings-import-data").addEventListener("click", () => $("#import-file").click());
$("#settings-export-data").addEventListener("click", exportData);
$("#check-storage").addEventListener("click", checkStorageStatus);
$("#care-form").addEventListener("submit", saveCare);
$("#care-back").addEventListener("click", () => goTo("home"));
$("#care-add-recovery").addEventListener("click", addCareRecovery);
function toggleTopMenu(forceOpen) {
  const panel = $("#top-menu-panel");
  const open = forceOpen ?? panel.hidden;
  panel.hidden = !open;
  $("#menu-button").setAttribute("aria-expanded", String(open));
}

$("#menu-button").addEventListener("click", (event) => {
  event.stopPropagation();
  toggleTopMenu();
});
document.querySelectorAll("[data-menu-go]").forEach((button) => {
  button.addEventListener("click", () => {
    toggleTopMenu(false);
    goTo(button.dataset.menuGo);
  });
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".top-menu")) toggleTopMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") toggleTopMenu(false);
});
document.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => goTo(button.dataset.page)));
document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => goTo(button.dataset.go)));

render();
loadDataFromIndexedDB();
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Offline-tallennuksen käyttöönotto epäonnistui.", error);
    });
  });
}
