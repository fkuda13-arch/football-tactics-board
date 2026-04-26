const STORAGE_KEY = "tactics-board-teams";

const traitGroups = [
  {
    name: "技术",
    options: ["传球好", "出球稳", "盘带好", "射门好", "终结强", "下底传中", "向前传球"]
  },
  {
    name: "精神",
    options: ["回追积极", "能压迫", "跑动多", "补位好", "站位稳"]
  },
  {
    name: "身体",
    options: ["体能好", "能跑", "速度快", "对抗强"]
  },
  {
    name: "习惯",
    options: ["喜欢内切", "背身拿球", "抢点好", "反击点", "左脚"]
  }
];

const roleOptions = [
  "出球门将",
  "拖后中卫",
  "组织核心",
  "跑动中场",
  "边路突击手",
  "内切边锋",
  "支点前锋",
  "抢点前锋",
  "反击前锋"
];

const positionOptions = [
  { value: "GK", label: "门将" },
  { value: "CB", label: "中后卫" },
  { value: "FB", label: "边后卫" },
  { value: "DM", label: "后腰" },
  { value: "CM", label: "中场" },
  { value: "AM", label: "前腰" },
  { value: "W", label: "边路" },
  { value: "ST", label: "前锋" }
];

const abilityTagBoosts = {
  "体能好": { fitness: 3 },
  "能跑": { fitness: 2 },
  "防守好": { defense: 3 },
  "对抗强": { defense: 2 },
  "传球好": { passing: 3 },
  "出球稳": { passing: 2 },
  "盘带好": { dribble: 3 },
  "推进强": { dribble: 2 },
  "射门好": { finishing: 3 },
  "终结强": { finishing: 2 },
  "补位好": { defense: 1 },
  "站位稳": { defense: 1 },
  "跑动多": { fitness: 1 },
  "对抗强": { defense: 2 }
};

const sampleTeam = {
  id: "sample-team",
  name: "示例球队",
  players: [
    { name: "周宁", primaryPosition: "GK", secondaryPosition: "CB", fitness: 7, defense: 8, passing: 5, dribble: 3, finishing: 1, traits: "出球稳", notes: "反应快，高球一般" },
    { name: "陈野", primaryPosition: "CB", secondaryPosition: "DM", fitness: 8, defense: 8, passing: 6, dribble: 4, finishing: 3, traits: "回追积极,对抗强", notes: "上抢果断" },
    { name: "高川", primaryPosition: "CB", secondaryPosition: "FB", fitness: 7, defense: 7, passing: 5, dribble: 5, finishing: 3, traits: "左脚,补位好", notes: "左路出球" },
    { name: "林岳", primaryPosition: "DM", secondaryPosition: "CM", fitness: 9, defense: 7, passing: 8, dribble: 6, finishing: 4, traits: "能压迫,出球稳", notes: "节奏器" },
    { name: "许哲", primaryPosition: "CM", secondaryPosition: "AM", fitness: 8, defense: 5, passing: 8, dribble: 7, finishing: 6, traits: "向前传球,跑动多", notes: "串联好" },
    { name: "顾帆", primaryPosition: "W", secondaryPosition: "ST", fitness: 9, defense: 4, passing: 6, dribble: 8, finishing: 7, traits: "速度快,喜欢内切", notes: "突破强" },
    { name: "唐启", primaryPosition: "W", secondaryPosition: "FB", fitness: 8, defense: 5, passing: 6, dribble: 7, finishing: 5, traits: "下底传中,回追积极", notes: "边路往返" },
    { name: "宋一", primaryPosition: "ST", secondaryPosition: "AM", fitness: 7, defense: 3, passing: 6, dribble: 7, finishing: 8, traits: "背身拿球,抢点好", notes: "终结强" }
  ]
};

const dom = {
  teamSelect: document.getElementById("team-select"),
  teamName: document.getElementById("team-name"),
  playersRoot: document.getElementById("players"),
  playerTemplate: document.getElementById("player-template"),
  status: document.getElementById("manage-status"),
  bulkInput: document.getElementById("bulk-input"),
  fileImport: document.getElementById("file-import"),
  imageImport: document.getElementById("image-import"),
  imagePreview: document.getElementById("image-preview"),
  recognizeImageButton: document.getElementById("recognize-image"),
  ocrOutput: document.getElementById("ocr-output")
};

let teams = loadTeams();
let currentTeamId = teams[0]?.id || null;
let selectedImageFile = null;

function loadTeams() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {
    // Ignore broken local data.
  }
  return [sampleTeam];
}

function saveTeams() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(teams));
}

function currentTeam() {
  return teams.find((team) => team.id === currentTeamId) || teams[0];
}

function setStatus(message, isError = false) {
  dom.status.textContent = message;
  dom.status.style.color = isError ? "#ffb6b6" : "";
}

function clampScore(value) {
  return Math.max(1, Math.min(10, Number(value) || 5));
}

function normalizePosition(value) {
  const text = String(value || "").toUpperCase();
  const map = {
    "门将": "GK",
    "守门员": "GK",
    "中后卫": "CB",
    "中卫": "CB",
    "后卫": "CB",
    "边后卫": "FB",
    "边卫": "FB",
    "后腰": "DM",
    "防中场": "DM",
    "中场": "CM",
    "前腰": "AM",
    "攻击中场": "AM",
    "边路": "W",
    "边锋": "W",
    "边前卫": "W",
    "前锋": "ST",
    "中锋": "ST"
  };
  return map[text] || (["GK", "CB", "FB", "DM", "CM", "AM", "W", "ST"].includes(text) ? text : "CM");
}

function normalizePlayer(player) {
  return {
    name: String(player.name || "").trim(),
    primaryPosition: normalizePosition(player.primaryPosition || "CM"),
    secondaryPosition: normalizeSecondaryPositions(player.secondaryPosition),
    fitness: clampScore(player.fitness || 6),
    defense: clampScore(player.defense || 5),
    passing: clampScore(player.passing || 5),
    dribble: clampScore(player.dribble || 5),
    finishing: clampScore(player.finishing || 5),
    traits: Array.isArray(player.traits) ? player.traits.join(", ") : String(player.traits || "").trim(),
    notes: String(player.notes || "").trim()
  };
}

function normalizeSecondaryPositions(value) {
  if (Array.isArray(value)) {
    return value.map(normalizePosition).filter(Boolean).join(",");
  }
  return String(value || "")
    .split(/[，,、|/]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map(normalizePosition)
    .filter((item, index, list) => list.indexOf(item) === index)
    .join(",");
}

function renderTeamSelect() {
  dom.teamSelect.innerHTML = teams.map((team) => `<option value="${team.id}">${team.name}</option>`).join("");
  dom.teamSelect.value = currentTeamId;
}

function renderPlayers() {
  const team = currentTeam();
  dom.teamName.value = team?.name || "";
  dom.playersRoot.innerHTML = "";
  (team?.players || []).forEach((player) => createPlayerCard(player));
}

function createPlayerCard(player = {}) {
  const node = dom.playerTemplate.content.firstElementChild.cloneNode(true);
  node.querySelectorAll("[data-key]").forEach((input) => {
    const key = input.dataset.key;
    input.value = player[key] ?? input.value ?? "";
  });
  setupRoleSelector(node, player.role || "");
  setupTraitSelector(node, player.traits || "");
  setupSecondarySelector(node, player.secondaryPosition || "");
  node.querySelector(".remove-player").addEventListener("click", () => node.remove());
  dom.playersRoot.appendChild(node);
}

function setupRoleSelector(card, roleValue) {
  const selector = card.querySelector('[data-role="role-selector"]');
  const hiddenInput = card.querySelector('[data-key="role"]');
  const selected = { value: String(roleValue || "") };

  function sync() {
    hiddenInput.value = selected.value;
    selector.querySelectorAll(".role-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.value === selected.value);
    });
  }

  selector.innerHTML = roleOptions
    .map((role) => `<button type="button" class="role-chip" data-value="${role}">${role}</button>`)
    .join("");

  selector.querySelectorAll(".role-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      selected.value = selected.value === chip.dataset.value ? "" : chip.dataset.value;
      sync();
    });
  });

  sync();
}

function setupTraitSelector(card, traitsValue) {
  const selector = card.querySelector('[data-role="trait-selector"]');
  const hiddenInput = card.querySelector('[data-key="traits"]');
  const summary = card.querySelector('[data-role="ability-summary"]');
  const selected = new Set(String(traitsValue).split(/[，,、|]/).map((item) => item.trim()).filter(Boolean));

  function sync() {
    hiddenInput.value = [...selected].join(", ");
    selector.querySelectorAll(".trait-chip").forEach((chip) => chip.classList.toggle("active", selected.has(chip.dataset.value)));
    const scores = { fitness: 5, defense: 5, passing: 5, dribble: 5, finishing: 5 };
    selected.forEach((label) => {
      const boosts = abilityTagBoosts[label];
      if (!boosts) return;
      Object.entries(boosts).forEach(([key, value]) => {
        scores[key] += value;
      });
    });
    Object.entries(scores).forEach(([key, value]) => {
      card.querySelector(`[data-key="${key}"]`).value = Math.max(1, Math.min(10, value));
    });
    summary.textContent = `体能 ${scores.fitness} · 防守 ${scores.defense} · 传控 ${scores.passing} · 推进 ${scores.dribble} · 终结 ${scores.finishing}`;
  }

  selector.innerHTML = traitGroups.map((group) => `
    <div class="trait-group">
      <div class="trait-group-title">${group.name}</div>
      <div class="trait-group-options">
        ${group.options.map((trait) => `<button type="button" class="trait-chip" data-value="${trait}">${trait}</button>`).join("")}
      </div>
    </div>
  `).join("");
  selector.querySelectorAll(".trait-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (selected.has(chip.dataset.value)) selected.delete(chip.dataset.value);
      else selected.add(chip.dataset.value);
      sync();
    });
  });
  sync();
}

function setupSecondarySelector(card, positionsValue) {
  const selector = card.querySelector('[data-role="secondary-selector"]');
  const hiddenInput = card.querySelector('[data-key="secondaryPosition"]');
  const selected = new Set(
    String(positionsValue)
      .split(/[，,、|/]/)
      .map((item) => item.trim())
      .filter(Boolean)
      .map(normalizePosition)
  );

  function sync() {
    hiddenInput.value = [...selected].join(",");
    selector.querySelectorAll(".position-chip").forEach((chip) => {
      chip.classList.toggle("active", selected.has(chip.dataset.value));
    });
  }

  selector.innerHTML = positionOptions
    .map((position) => `<button type="button" class="position-chip" data-value="${position.value}">${position.label}</button>`)
    .join("");

  selector.querySelectorAll(".position-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (selected.has(chip.dataset.value)) selected.delete(chip.dataset.value);
      else selected.add(chip.dataset.value);
      sync();
    });
  });

  sync();
}

function collectPlayers() {
  return [...dom.playersRoot.querySelectorAll(".player-card")]
    .map((card) => {
      const player = {};
      card.querySelectorAll("[data-key]").forEach((input) => {
        const key = input.dataset.key;
        const raw = input.value.trim();
        player[key] = ["fitness", "defense", "passing", "dribble", "finishing"].includes(key) ? clampScore(raw) : raw;
      });
      return normalizePlayer(player);
    })
    .filter((player) => player.name);
}

function saveCurrentTeam() {
  const team = currentTeam();
  if (!team) return;
  team.name = dom.teamName.value.trim() || team.name;
  team.players = collectPlayers();
  saveTeams();
  renderTeamSelect();
  setStatus(`已保存「${team.name}」，共 ${team.players.length} 名球员。`);
}

function createTeam() {
  const name = dom.teamName.value.trim() || `新球队 ${teams.length + 1}`;
  const team = { id: `team-${Date.now()}`, name, players: [] };
  teams.push(team);
  currentTeamId = team.id;
  saveTeams();
  renderTeamSelect();
  renderPlayers();
  setStatus(`已新建「${name}」。`);
}

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "\"") {
      if (inQuotes && line[index + 1] === "\"") {
        current += "\"";
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("CSV 至少需要表头和一行球员数据。");
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const item = {};
    headers.forEach((header, index) => {
      item[header] = values[index] || "";
    });
    return item;
  });
}

function parseLooseRoster(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/name|primaryPosition|姓名|位置/.test(line))
    .map((line) => {
      const parts = line.split(/[\s,，、|]+/).filter(Boolean);
      const positionToken = parts.find((part) => normalizePosition(part) !== "CM" || /中场|CM/i.test(part));
      const name = parts.find((part) => part !== positionToken && !/^\d+$/.test(part)) || "";
      const notes = parts.filter((part) => part !== name && part !== positionToken).join(" ");
      return normalizePlayer({ name, primaryPosition: positionToken || "CM", notes });
    })
    .filter((player) => player.name);
}

function parseBulkText(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("内容为空。");
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : parsed.players || [];
  }
  if (trimmed.includes(",") && trimmed.split(/\r?\n/)[0].includes("name")) {
    return parseCsv(trimmed);
  }
  return parseLooseRoster(trimmed);
}

function importPlayers(list) {
  const players = list.map(normalizePlayer).filter((player) => player.name);
  if (!players.length) {
    setStatus("没有识别到有效球员，请检查内容格式。", true);
    return;
  }
  dom.playersRoot.innerHTML = "";
  players.forEach((player) => createPlayerCard(player));
  setStatus(`已导入 ${players.length} 名球员，记得点击保存球队。`);
}

async function importFromFile(file) {
  const text = await file.text();
  if (file.name.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(text);
    importPlayers(Array.isArray(parsed) ? parsed : parsed.players || []);
    return;
  }
  importPlayers(parseCsv(text));
}

function exportPlayers() {
  const players = collectPlayers();
  const blob = new Blob([JSON.stringify(players, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${currentTeam()?.name || "team"}-players.json`;
  link.click();
  URL.revokeObjectURL(url);
  setStatus(`已导出 ${players.length} 名球员。`);
}

function previewImage(file) {
  selectedImageFile = file;
  const url = URL.createObjectURL(file);
  dom.imagePreview.className = "image-preview";
  dom.imagePreview.innerHTML = `<img src="${url}" alt="待识别图片">`;
}

async function loadTesseract() {
  if (window.Tesseract) return window.Tesseract;
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return window.Tesseract;
}

async function recognizeImage() {
  if (!selectedImageFile) {
    setStatus("请先上传一张图片。", true);
    return;
  }
  setStatus("正在加载识别组件并识别图片，第一次会稍慢。");
  try {
    const Tesseract = await loadTesseract();
    const result = await Tesseract.recognize(selectedImageFile, "chi_sim+eng");
    dom.ocrOutput.value = result.data.text.trim();
    setStatus("图片文字识别完成，可以先检查识别结果，再点击导入识别结果。");
  } catch {
    setStatus("图片识别组件加载失败。当前本地版需要联网加载 OCR，后期可以换成登录后的云端 AI 识别。", true);
  }
}

dom.teamSelect.addEventListener("change", () => {
  currentTeamId = dom.teamSelect.value;
  renderPlayers();
});
document.getElementById("new-team").addEventListener("click", createTeam);
document.getElementById("save-team").addEventListener("click", saveCurrentTeam);
document.getElementById("add-player").addEventListener("click", () => createPlayerCard());
document.getElementById("import-text").addEventListener("click", () => {
  try {
    importPlayers(parseBulkText(dom.bulkInput.value));
  } catch (error) {
    setStatus(error.message || "导入失败，请检查内容格式。", true);
  }
});
document.getElementById("import-ocr-text").addEventListener("click", () => {
  try {
    importPlayers(parseBulkText(dom.ocrOutput.value));
  } catch (error) {
    setStatus(error.message || "识别结果导入失败，请先修正文字。", true);
  }
});
document.getElementById("export-json").addEventListener("click", exportPlayers);
dom.fileImport.addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    await importFromFile(file);
  } catch (error) {
    setStatus(error.message || "文件导入失败。", true);
  } finally {
    dom.fileImport.value = "";
  }
});
dom.imageImport.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) previewImage(file);
});
dom.recognizeImageButton.addEventListener("click", recognizeImage);

renderTeamSelect();
renderPlayers();
saveTeams();
