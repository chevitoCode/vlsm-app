let subnetCount = 0;
let lastResults = null;
const THEME_STORAGE_KEY = "vlsm-theme";

const elements = {
  network: document.getElementById("network"),
  subnets: document.getElementById("subnets-container"),
  error: document.getElementById("error-box"),
  results: document.getElementById("results"),
  calcButton: document.getElementById("calc-btn"),
  summaryGrid: document.getElementById("summary-grid"),
  usageFill: document.getElementById("usage-fill"),
  usageLabel: document.getElementById("usage-pct-label"),
  allocationBody: document.getElementById("alloc-tbody"),
  remainingSection: document.getElementById("remaining-section"),
  remainingGrid: document.getElementById("remaining-grid"),
  toast: document.getElementById("toast"),
  themeOptions: document.querySelectorAll("[data-theme-option]"),
};

initTheme();

document.getElementById("add-subnet-btn").addEventListener("click", addSubnet);
document.getElementById("example-btn").addEventListener("click", loadExample);
document.getElementById("calc-btn").addEventListener("click", calculate);
document.getElementById("clear-btn").addEventListener("click", clearAll);
document.getElementById("export-btn").addEventListener("click", exportCSV);
document.getElementById("copy-btn").addEventListener("click", copyTable);
elements.themeOptions.forEach((button) => {
  button.addEventListener("click", () => setTheme(button.dataset.themeOption));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    calculate();
  }
});

addSubnet();
addSubnet();
addSubnet();

function initTheme() {
  const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  setTheme(storedTheme || (prefersLight ? "light" : "dark"), false);
}

function setTheme(theme, persist = true) {
  const selectedTheme = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = selectedTheme;

  elements.themeOptions.forEach((button) => {
    const isActive = button.dataset.themeOption === selectedTheme;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  if (persist) {
    localStorage.setItem(THEME_STORAGE_KEY, selectedTheme);
  }
}

function addSubnet() {
  subnetCount += 1;
  const id = subnetCount;
  const row = document.createElement("div");
  row.className = "subnet-row";
  row.dataset.id = id;
  row.innerHTML = `
    <div class="subnet-num">${document.querySelectorAll(".subnet-row").length + 1}</div>
    <div class="field">
      <input type="text" placeholder="Nombre (ej. Ventas)" class="sn-name" autocomplete="off">
    </div>
    <div class="field-sm">
      <input type="number" placeholder="Hosts" class="sn-hosts" min="1" autocomplete="off">
    </div>
    <button class="del-btn" type="button" title="Eliminar" aria-label="Eliminar subred">&times;</button>
  `;
  row.querySelector(".del-btn").addEventListener("click", () => removeSubnet(id));
  elements.subnets.appendChild(row);
  renumber();
  row.querySelector(".sn-name").focus();
}

function removeSubnet(id) {
  const row = document.querySelector(`.subnet-row[data-id="${id}"]`);
  if (!row) return;

  row.style.opacity = "0";
  row.style.transform = "translateX(10px)";
  setTimeout(() => {
    row.remove();
    renumber();
  }, 180);
}

function renumber() {
  document.querySelectorAll(".subnet-row").forEach((row, index) => {
    row.querySelector(".subnet-num").textContent = index + 1;
  });
}

async function calculate() {
  hideError();
  const network = elements.network.value.trim();
  const subnets = collectSubnets();

  if (!network) {
    showError("Ingresa una red base en formato CIDR.");
    return;
  }

  if (!subnets.length) {
    showError("Agrega al menos una subred.");
    return;
  }

  const duplicate = findDuplicateName(subnets);
  if (duplicate) {
    showError(`Nombre de subred duplicado: "${duplicate}".`);
    return;
  }

  elements.calcButton.classList.add("loading");
  elements.calcButton.disabled = true;

  try {
    const response = await fetch("/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ network, subnets }),
    });
    const data = await response.json();
    if (!response.ok) {
      showError(data.error || "No se pudo calcular la red.");
      return;
    }
    lastResults = data;
    renderResults(data);
  } catch (error) {
    showError("Error de conexion con el servidor.");
  } finally {
    elements.calcButton.classList.remove("loading");
    elements.calcButton.disabled = false;
  }
}

function collectSubnets() {
  const rows = document.querySelectorAll(".subnet-row");
  const subnets = [];

  for (const row of rows) {
    const name = row.querySelector(".sn-name").value.trim();
    const hosts = row.querySelector(".sn-hosts").value.trim();
    if (!name && !hosts) continue;

    if (!hosts) {
      showError(`Faltan hosts en la fila "${name || "?"}".`);
      return [];
    }

    subnets.push({
      name: name || `Subnet${subnets.length + 1}`,
      hosts: Number.parseInt(hosts, 10),
    });
  }

  return subnets;
}

function findDuplicateName(subnets) {
  const names = new Set();
  for (const subnet of subnets) {
    const normalized = subnet.name.toLocaleLowerCase();
    if (names.has(normalized)) return subnet.name;
    names.add(normalized);
  }
  return null;
}

function renderResults({ allocations, remaining, summary }) {
  elements.summaryGrid.innerHTML = `
    ${statCard(summary.base, "Red base")}
    ${statCard(summary.subnets, "Subredes")}
    ${statCard(`${summary.used_pct}%`, "Espacio usado")}
    ${statCard(summary.free_ips.toLocaleString(), "IPs libres")}
    ${statCard(summary.total_ips.toLocaleString(), "IPs totales")}
  `;

  elements.usageFill.style.width = `${summary.used_pct}%`;
  elements.usageLabel.textContent = `${summary.used_pct}%`;

  elements.allocationBody.innerHTML = allocations.map((row, index) => `
    <tr>
      <td class="td-ip">${index + 1}</td>
      <td class="td-name">${escapeHtml(row.name)}</td>
      <td>${row.requested.toLocaleString()}</td>
      <td>${row.usable.toLocaleString()}</td>
      <td>${effBadge(row.efficiency)}</td>
      <td class="td-cidr">${row.cidr}</td>
      <td class="td-ip">${row.netmask}</td>
      <td>${row.network}</td>
      <td class="td-ip">${row.first_ip}</td>
      <td class="td-ip">${row.last_ip}</td>
      <td class="td-ip">${row.broadcast}</td>
    </tr>
  `).join("");

  if (remaining.length) {
    elements.remainingGrid.innerHTML = remaining.map((block) => `
      <div class="rem-card">
        <span class="rem-cidr">${block.cidr}</span>
        <span class="rem-free">${block.free_hosts} hosts</span>
      </div>
    `).join("");
    elements.remainingSection.style.display = "block";
  } else {
    elements.remainingSection.style.display = "none";
  }

  elements.results.style.display = "block";
  setTimeout(() => elements.results.classList.add("show"), 10);
  elements.results.scrollIntoView({ behavior: "smooth", block: "start" });
}

function statCard(value, label) {
  return `<div class="stat-card">
    <div class="stat-val">${value}</div>
    <div class="stat-label">${label}</div>
  </div>`;
}

function effBadge(percent) {
  const cssClass = percent >= 75 ? "eff-high" : percent >= 40 ? "eff-mid" : "eff-low";
  return `<span class="eff-badge ${cssClass}">${percent}%</span>`;
}

function showError(message) {
  elements.error.textContent = `! ${message}`;
  elements.error.classList.add("show");
}

function hideError() {
  elements.error.classList.remove("show");
}

function clearAll() {
  elements.network.value = "";
  elements.subnets.innerHTML = "";
  subnetCount = 0;
  addSubnet();
  addSubnet();
  addSubnet();
  elements.results.classList.remove("show");
  setTimeout(() => {
    elements.results.style.display = "none";
  }, 300);
  hideError();
  lastResults = null;
}

function loadExample() {
  elements.network.value = "172.16.0.0/16";
  elements.subnets.innerHTML = "";
  subnetCount = 0;

  [
    ["Produccion", 1000],
    ["Ventas", 500],
    ["RRHH", 100],
    ["Gestion", 50],
    ["IT", 20],
  ].forEach(([name, hosts]) => {
    addSubnet();
    const rows = document.querySelectorAll(".subnet-row");
    const row = rows[rows.length - 1];
    row.querySelector(".sn-name").value = name;
    row.querySelector(".sn-hosts").value = hosts;
  });
}

function exportCSV() {
  if (!lastResults) return;

  const header = [
    "Nombre",
    "Req",
    "Usables",
    "Eficiencia%",
    "CIDR",
    "Mascara",
    "Red",
    "Primera IP",
    "Ultima IP",
    "Broadcast",
  ];
  const rows = lastResults.allocations.map((row) => [
    row.name,
    row.requested,
    row.usable,
    row.efficiency,
    row.cidr,
    row.netmask,
    row.network,
    row.first_ip,
    row.last_ip,
    row.broadcast,
  ]);
  const csv = [header, ...rows].map((row) => row.join(",")).join("\n");
  const link = document.createElement("a");
  link.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
  link.download = "vlsm_resultado.csv";
  link.click();
  toast("CSV descargado");
}

function copyTable() {
  if (!lastResults) return;

  const columns = [
    "Nombre",
    "Req",
    "Usables",
    "Efic%",
    "CIDR",
    "Mascara",
    "Red",
    "Primera IP",
    "Ultima IP",
    "Broadcast",
  ];
  const separator = "  ";
  const rows = lastResults.allocations.map((row) => [
    row.name,
    row.requested,
    row.usable,
    `${row.efficiency}%`,
    row.cidr,
    row.netmask,
    row.network,
    row.first_ip,
    row.last_ip,
    row.broadcast,
  ].join(separator));

  navigator.clipboard
    .writeText([columns.join(separator), ...rows].join("\n"))
    .then(() => toast("Tabla copiada"));
}

function toast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  setTimeout(() => elements.toast.classList.remove("show"), 2500);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
