const qs = (id) => document.getElementById(id);

const stateKey = "calcolatore_affitti_prenotazioni_v1";
const tariffaPerOspiti = { 1: 60, 2: 90, 3: 120, 4: 150 };
const tassaSoggiornoPersonaNotte = 4;

let bookings = loadBookings();

const fmtMoney = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const fmtDate = new Intl.DateTimeFormat("it-IT");

function parseLocalDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatInputDate(value) {
  const date = parseLocalDate(value);
  return date ? fmtDate.format(date) : "";
}

function nightsBetween(checkin, checkout) {
  const a = parseLocalDate(checkin);
  const b = parseLocalDate(checkout);
  if (!a || !b) return 0;
  const diff = Math.round((b - a) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

function calculate() {
  const piattaforma = qs("piattaforma").value;
  const ospiti = Number(qs("ospiti").value);
  const tariffa = tariffaPerOspiti[ospiti] || 0;
  const notti = nightsBetween(qs("checkin").value, qs("checkout").value);

  const base = tariffa * notti;
  const soggiorno = tassaSoggiornoPersonaNotte * ospiti * notti;
  const ospiteTotale = base + soggiorno;

  let commissioni = 0;
  let iva = 0;

  if (piattaforma === "AirBNB") {
    commissioni = base * 0.155;
    iva = 0;
  } else {
    commissioni = base * 0.15;
    iva = commissioni * 0.22;
  }

  const cedolare = base * 0.21;
  const guadagnoNetto = ospiteTotale - commissioni - iva - cedolare - soggiorno;

  return {
    struttura: qs("struttura").value.trim() || "Struttura 1",
    rif: qs("rif").value.trim(),
    checkin: qs("checkin").value,
    checkout: qs("checkout").value,
    notti,
    ospiti,
    tariffa,
    piattaforma,
    ospiteTotale,
    nettoAPagare: ospiteTotale,
    commissioni,
    iva,
    cedolare,
    soggiorno,
    guadagnoNetto
  };
}

function updatePreview() {
  const item = calculate();
  qs("tariffa").value = item.tariffa ? fmtMoney.format(item.tariffa) : "";
  qs("notti").value = item.notti || "";

  qs("guestTotal").textContent = fmtMoney.format(item.ospiteTotale);
  qs("commissioni").textContent = fmtMoney.format(item.commissioni);
  qs("iva").textContent = fmtMoney.format(item.iva);
  qs("cedolare").textContent = fmtMoney.format(item.cedolare);
  qs("soggiorno").textContent = fmtMoney.format(item.soggiorno);
  qs("netto").textContent = fmtMoney.format(item.guadagnoNetto);

  qs("taxNote").textContent = item.piattaforma === "AirBNB"
    ? "AirBNB: imposta di soggiorno riscossa e versata direttamente dalla piattaforma, come nel tuo foglio."
    : "Booking: imposta di soggiorno da incassare separatamente e versare a IDS, come nel tuo foglio.";
}

function validate(item) {
  if (!item.rif) return "Inserisci il riferimento/ospite.";
  if (!item.checkin || !item.checkout) return "Seleziona check-in e check-out.";
  if (item.notti <= 0) return "Il check-out deve essere successivo al check-in.";
  if (!item.ospiti || item.ospiti < 1 || item.ospiti > 4) return "Seleziona da 1 a 4 ospiti.";
  return "";
}

function showError(message) {
  const box = qs("errorBox");
  if (!message) {
    box.classList.add("hidden");
    box.textContent = "";
    return;
  }
  box.textContent = message;
  box.classList.remove("hidden");
}

function addBooking() {
  const item = calculate();
  const error = validate(item);
  if (error) {
    showError(error);
    return;
  }
  showError("");
  item.id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  bookings.push(item);
  saveBookings();
  renderTable();
  clearForm(false);
}

function clearForm(resetDates = true) {
  qs("rif").value = "";
  qs("ospiti").value = "2";
  qs("piattaforma").value = "AirBNB";
  if (resetDates) {
    qs("checkin").value = "";
    qs("checkout").value = "";
  }
  updatePreview();
}

function deleteBooking(id) {
  bookings = bookings.filter((b) => b.id !== id);
  saveBookings();
  renderTable();
}

function renderTable() {
  const tbody = qs("summaryTable").querySelector("tbody");
  tbody.innerHTML = "";

  const totals = {
    ospiteTotale: 0,
    commissioni: 0,
    iva: 0,
    cedolare: 0,
    soggiorno: 0,
    guadagnoNetto: 0
  };

  bookings.forEach((b) => {
    totals.ospiteTotale += Number(b.ospiteTotale || 0);
    totals.commissioni += Number(b.commissioni || 0);
    totals.iva += Number(b.iva || 0);
    totals.cedolare += Number(b.cedolare || 0);
    totals.soggiorno += Number(b.soggiorno || 0);
    totals.guadagnoNetto += Number(b.guadagnoNetto || 0);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(b.rif)}</td>
      <td>${formatInputDate(b.checkin)}</td>
      <td>${formatInputDate(b.checkout)}</td>
      <td>${b.notti}</td>
      <td>${b.ospiti}</td>
      <td class="money">${fmtMoney.format(b.tariffa)}</td>
      <td class="money">${fmtMoney.format(b.ospiteTotale)}</td>
      <td>${escapeHtml(b.piattaforma)}</td>
      <td class="money">${fmtMoney.format(b.nettoAPagare)}</td>
      <td class="money">${fmtMoney.format(b.commissioni)}</td>
      <td class="money">${fmtMoney.format(b.iva)}</td>
      <td class="money">${fmtMoney.format(b.cedolare)}</td>
      <td class="money">${fmtMoney.format(b.soggiorno)}</td>
      <td class="money"><strong>${fmtMoney.format(b.guadagnoNetto)}</strong></td>
      <td><button class="deleteRow" data-id="${b.id}">Elimina</button></td>
    `;
    tbody.appendChild(tr);
  });

  qs("totOspite").textContent = fmtMoney.format(totals.ospiteTotale);
  qs("totComm").textContent = fmtMoney.format(totals.commissioni);
  qs("totIva").textContent = fmtMoney.format(totals.iva);
  qs("totCedolare").textContent = fmtMoney.format(totals.cedolare);
  qs("totSoggiorno").textContent = fmtMoney.format(totals.soggiorno);
  qs("totNetto").textContent = fmtMoney.format(totals.guadagnoNetto);

  tbody.querySelectorAll(".deleteRow").forEach((btn) => {
    btn.addEventListener("click", () => deleteBooking(btn.dataset.id));
  });
}

function exportCSV() {
  const headers = [
    "Rif.", "Checkin", "Checkout", "Notti", "Ospiti", "Tariffa a notte",
    "Netto a pagare per l'ospite", "Piattaforma", "Netto a pagare",
    "Commissioni", "IVA sul Servizio", "Cedolare secca",
    "Imposta di soggiorno", "Guadagno netto"
  ];

  const rows = bookings.map((b) => [
    b.rif, b.checkin, b.checkout, b.notti, b.ospiti, b.tariffa,
    round2(b.ospiteTotale), b.piattaforma, round2(b.nettoAPagare),
    round2(b.commissioni), round2(b.iva), round2(b.cedolare),
    round2(b.soggiorno), round2(b.guadagnoNetto)
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(csvEscape).join(";"))
    .join("\n");

  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "riepilogo_prenotazioni.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function clearAll() {
  if (!confirm("Vuoi svuotare tutto il riepilogo?")) return;
  bookings = [];
  saveBookings();
  renderTable();
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function csvEscape(value) {
  const s = String(value ?? "");
  return `"${s.replaceAll('"', '""')}"`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function saveBookings() {
  localStorage.setItem(stateKey, JSON.stringify(bookings));
}

function loadBookings() {
  try {
    return JSON.parse(localStorage.getItem(stateKey)) || [];
  } catch {
    return [];
  }
}

["struttura", "piattaforma", "rif", "checkin", "checkout", "ospiti"].forEach((id) => {
  qs(id).addEventListener("input", updatePreview);
  qs(id).addEventListener("change", updatePreview);
});

qs("addBtn").addEventListener("click", addBooking);
qs("resetBtn").addEventListener("click", () => clearForm(true));
qs("exportBtn").addEventListener("click", exportCSV);
qs("clearAllBtn").addEventListener("click", clearAll);

qs("installHelpBtn").addEventListener("click", () => qs("installDialog").showModal());
qs("closeInstallDialog").addEventListener("click", () => qs("installDialog").close());

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

updatePreview();
renderTable();
