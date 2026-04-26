const STORAGE_KEY = "tactics-board-teams";

const styleLabels = {
  auto: "自动推荐",
  balanced: "平衡",
  press: "高压逼抢",
  counter: "防守反击",
  possession: "稳控传导"
};

const formationMap = {
  7: {
    balanced: { name: "2-3-1", slots: ["GK", "CB", "CB", "CM", "W", "W", "ST"] },
    press: { name: "2-1-2-1", slots: ["GK", "CB", "CB", "DM", "W", "W", "ST"] },
    counter: { name: "3-2-1", slots: ["GK", "CB", "CB", "FB", "CM", "AM", "ST"] },
    possession: { name: "2-1-2-1", slots: ["GK", "CB", "FB", "CM", "CM", "W", "ST"] }
  },
  8: {
    balanced: { name: "2-3-2", slots: ["GK", "CB", "CB", "CM", "DM", "W", "ST", "ST"] },
    press: { name: "2-2-2-1", slots: ["GK", "CB", "CB", "DM", "CM", "W", "W", "ST"] },
    counter: { name: "3-2-1-1", slots: ["GK", "CB", "CB", "FB", "DM", "CM", "AM", "ST"] },
    possession: { name: "2-3-1-1", slots: ["GK", "CB", "FB", "DM", "CM", "W", "AM", "ST"] }
  }
};

const positionWeights = {
  GK: { defense: 0.38, passing: 0.14, dribble: 0.04, finishing: 0, fitness: 0.16 },
  CB: { defense: 0.4, passing: 0.16, dribble: 0.05, finishing: 0, fitness: 0.18 },
  FB: { defense: 0.24, passing: 0.18, dribble: 0.17, finishing: 0.04, fitness: 0.2 },
  DM: { defense: 0.24, passing: 0.26, dribble: 0.12, finishing: 0.05, fitness: 0.18 },
  CM: { defense: 0.16, passing: 0.3, dribble: 0.17, finishing: 0.08, fitness: 0.18 },
  AM: { defense: 0.06, passing: 0.27, dribble: 0.22, finishing: 0.13, fitness: 0.16 },
  W: { defense: 0.08, passing: 0.18, dribble: 0.28, finishing: 0.14, fitness: 0.18 },
  ST: { defense: 0.02, passing: 0.12, dribble: 0.18, finishing: 0.34, fitness: 0.16 }
};

const styleBoosts = {
  balanced: { defense: 0, passing: 0, dribble: 0, finishing: 0, fitness: 0 },
  press: { defense: 0.22, passing: 0.05, dribble: 0.05, finishing: 0, fitness: 0.3 },
  counter: { defense: 0.14, passing: 0.08, dribble: 0.2, finishing: 0.16, fitness: 0.08 },
  possession: { defense: 0, passing: 0.26, dribble: 0.12, finishing: 0.02, fitness: 0.05 }
};

const dom = {
  teamSelect: document.getElementById("team-select"),
  formatSelect: document.getElementById("format"),
  styleSelect: document.getElementById("style"),
  teamStatus: document.getElementById("team-status"),
  summaryOutput: document.getElementById("summary"),
  lineupOutput: document.getElementById("lineup-output"),
  tacticOutput: document.getElementById("tactic-output"),
  phaseOutput: document.getElementById("phase-output"),
  aiOutput: document.getElementById("ai-output"),
  pitchInPossession: document.getElementById("pitch-in-possession"),
  pitchOutPossession: document.getElementById("pitch-out-possession"),
  benchOutput: document.getElementById("bench-output"),
  squadOutput: document.getElementById("squad-output"),
  plannerStyle: document.getElementById("planner-style"),
  plannerMentality: document.getElementById("planner-mentality"),
  plannerShape: document.getElementById("planner-shape")
};

function loadTeams() {
  try {
    const teams = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(teams) ? teams : [];
  } catch {
    return [];
  }
}

let teams = loadTeams();
let currentLineup = null;
let currentFormat = 8;

function currentTeam() {
  return teams.find((team) => team.id === dom.teamSelect.value);
}

function roleTag(role) {
  return { GK: "门将", CB: "中卫", FB: "边卫", DM: "后腰", CM: "中场", AM: "前腰", W: "边路", ST: "前锋" }[role] || role;
}

function roleColor(role) {
  return { GK: "goalkeeper", CB: "defender", FB: "defender", DM: "support", CM: "support", AM: "attacker", W: "winger", ST: "striker" }[role] || "support";
}

function renderTeamSelect() {
  if (!teams.length) {
    dom.teamSelect.innerHTML = `<option value="">暂无球队</option>`;
    dom.teamStatus.textContent = "请先到球队与球员池页面创建球队。";
    return;
  }
  dom.teamSelect.innerHTML = teams.map((team) => `<option value="${team.id}">${team.name}</option>`).join("");
  const team = currentTeam();
  dom.teamStatus.textContent = team ? `当前选择「${team.name}」，共 ${team.players.length} 名球员。` : "请选择球队。";
}

function secondaryPositions(player) {
  return String(player.secondaryPosition || "")
    .split(/[，,、|/]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function scorePlayerForPosition(player, position, style) {
  const weights = positionWeights[position] || positionWeights.CM;
  const boosts = styleBoosts[style];
  let score = 0;
  Object.entries(weights).forEach(([key, weight]) => {
    score += (player[key] || 0) * (weight + (boosts[key] || 0) * 0.1);
  });
  if (player.primaryPosition === position) score += 1.8;
  if (secondaryPositions(player).includes(position)) score += 0.9;
  const text = `${player.traits} ${player.notes}`;
  if (style === "press" && /(压迫|回追|跑动|积极)/.test(text)) score += 0.8;
  if (style === "counter" && /(速度|反击|纵深|冲击)/.test(text)) score += 0.8;
  if (style === "possession" && /(出球|传球|控球|串联)/.test(text)) score += 0.8;
  return Number(score.toFixed(2));
}

function recommendStyle(players) {
  const totals = { balanced: 0, press: 0, counter: 0, possession: 0 };
  players.forEach((player) => {
    const text = `${player.traits} ${player.notes}`;
    totals.balanced += player.fitness + player.passing + player.defense;
    totals.press += player.fitness * 1.4 + player.defense + (/(压迫|回追|跑动)/.test(text) ? 4 : 0);
    totals.counter += player.finishing * 1.1 + player.dribble * 1.2 + (/(速度|反击)/.test(text) ? 4 : 0);
    totals.possession += player.passing * 1.5 + player.dribble + (/(出球|传球|串联)/.test(text) ? 4 : 0);
  });
  return Object.entries(totals).sort((a, b) => b[1] - a[1])[0][0];
}

function buildLineup(players, format, requestedStyle) {
  const style = requestedStyle === "auto" ? recommendStyle(players) : requestedStyle;
  const shape = formationMap[format][style];
  const remaining = [...players];
  const starters = [];
  shape.slots.forEach((slot) => {
    let bestIndex = -1;
    let bestScore = -1;
    remaining.forEach((player, index) => {
      const score = scorePlayerForPosition(player, slot, style);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });
    if (bestIndex >= 0) starters.push({ role: slot, player: remaining.splice(bestIndex, 1)[0], score: bestScore });
  });
  const bench = remaining
    .map((player) => ({ player, score: scorePlayerForPosition(player, player.primaryPosition, style) }))
    .sort((a, b) => b.score - a.score);
  return { shape: shape.name, starters, bench, style, requestedStyle };
}

function pitchPoint(slot, format, phase, index) {
  const map = {
    7: {
      GK: [[50, 88]],
      CB: [[34, 72], [66, 72]],
      FB: [[50, 70]],
      DM: [[50, 58]],
      CM: [[50, 50]],
      AM: [[50, 38]],
      W: [[24, 42], [76, 42]],
      ST: [[50, 20]]
    },
    8: {
      GK: [[50, 88]],
      CB: [[34, 73], [66, 73]],
      FB: [[50, 70]],
      DM: [[50, 58]],
      CM: [[50, 49]],
      AM: [[50, 36]],
      W: [[24, 41], [76, 41]],
      ST: [[38, 20], [62, 20]]
    }
  };
  const adjust = phase === "out" ? { ST: 8, AM: 7, W: 6, CM: 5, DM: 3, FB: 2 } : { W: -2, AM: -2, FB: -1 };
  const points = map[format][slot] || [[50, 50]];
  const [x, y] = points[Math.min(index, points.length - 1)];
  return [x, y + (adjust[slot] || 0)];
}

function buildPitchHtml(lineup, format, phase) {
  const counts = {};
  const nodes = lineup.starters.map((item) => {
    const index = counts[item.role] || 0;
    counts[item.role] = index + 1;
    const [x, y] = pitchPoint(item.role, format, phase, index);
    return `
      <div class="fm-node ${roleColor(item.role)}" data-player="${item.player.name}" data-role="${item.role}" style="left:${x}%; top:${y}%;">
        <div class="fm-shirt">${item.player.name.slice(0, 1)}</div>
        <div class="fm-label"><span class="fm-role">${roleTag(item.role)}</span><strong>${item.player.name}</strong></div>
      </div>
    `;
  }).join("");
  return `<div class="pitch-lines"><div class="halfway-line"></div><div class="center-circle"></div><div class="penalty-box left"></div><div class="penalty-box right"></div>${nodes}<div class="phase-tag">${phase === "out" ? "无球阶段" : "持球阶段"}</div></div>`;
}

function stars(player) {
  const count = Math.max(1, Math.min(5, Math.round((player.defense + player.passing + player.dribble + player.finishing + player.fitness) / 10)));
  return "★".repeat(count) + "☆".repeat(5 - count);
}

function renderLineup(lineup, format) {
  currentLineup = lineup;
  currentFormat = format;
  const autoHint = lineup.requestedStyle === "auto" ? "系统自动推荐" : "手动选择";
  dom.summaryOutput.className = "summary-strip";
  dom.summaryOutput.innerHTML = `<strong>${format}人制 ${lineup.shape}</strong>，${autoHint}风格为 <strong>${styleLabels[lineup.style]}</strong>。`;
  dom.plannerStyle.textContent = `风格：${styleLabels[lineup.style]}`;
  dom.plannerMentality.textContent = lineup.style === "press" ? "心态：积极进取" : lineup.style === "counter" ? "心态：谨慎反击" : lineup.style === "possession" ? "心态：控制比赛" : "心态：平衡";
  dom.plannerShape.textContent = `阵型：${lineup.shape}`;
  dom.pitchInPossession.className = "fm-pitch";
  dom.pitchOutPossession.className = "fm-pitch";
  dom.pitchInPossession.innerHTML = buildPitchHtml(lineup, format, "in");
  dom.pitchOutPossession.innerHTML = buildPitchHtml(lineup, format, "out");
  enablePitchDragging(dom.pitchInPossession);
  enablePitchDragging(dom.pitchOutPossession);
  dom.squadOutput.className = "squad-list";
  dom.squadOutput.innerHTML = lineup.starters.map((item) => `<div class="squad-row"><div class="squad-role">${roleTag(item.role)}</div><div class="squad-role alt">${roleTag(item.player.primaryPosition)}${secondaryPositions(item.player).length ? ` / ${secondaryPositions(item.player).map(roleTag).join("、")}` : ""}</div><div class="squad-stars">${stars(item.player)}</div><div class="squad-name">${item.player.name}</div></div>`).join("");
  dom.benchOutput.className = "bench-grid";
  dom.benchOutput.innerHTML = buildBenchHtml(lineup);
  enableBenchSwap();
  dom.lineupOutput.innerHTML = `<ul>${lineup.starters.map((item) => `<li><strong>${roleTag(item.role)}</strong>：${item.player.name}，适配分 ${item.score}</li>`).join("")}</ul>`;
  dom.tacticOutput.innerHTML = `<ul><li>出球先找中后场连接点，避免直接长传丢球。</li><li>前场保留一个冲击点，丢球后先延缓再回收。</li><li>${styleLabels[lineup.style]} 是当前最适合这批球员的比赛框架。</li></ul>`;
  dom.phaseOutput.innerHTML = `<ul><li>前 10 分钟先试探对手出球质量。</li><li>领先时收紧中路，保留一个反击点。</li><li>落后时增加前场接应，但后场至少留 2+1 保护。</li><li>最后 10 分钟根据比分切换直接打法或控节奏。</li></ul>`;
  dom.aiOutput.innerHTML = `<ul><li>后期可把球队、比分、时间和对手信息发给 AI，生成临场建议。</li><li>登录后可以把球队数据保存到账号下，多设备同步。</li></ul>`;
}

function buildBenchHtml(lineup) {
  if (!lineup.bench.length) {
    return `<div class="bench-empty">当前人数刚好，没有替补。</div>`;
  }

  const dots = lineup.bench.map(() => `<span></span>`).join("");
  const cards = lineup.bench.map((item, index) => `
    <div class="bench-card" draggable="true" data-bench-index="${index}">
      <strong>补${index + 1}</strong>
      <span class="bench-name">${item.player.name}</span>
      <span class="bench-position">${roleTag(item.player.primaryPosition)}${secondaryPositions(item.player).length ? ` (${secondaryPositions(item.player).map(roleTag).join("、")})` : ""}</span>
    </div>
  `).join("");

  return `
    <div class="bench-strip-head">
      <div></div>
      <div class="bench-count">${lineup.bench.length}/${lineup.bench.length}</div>
      <div class="bench-dots">${dots}</div>
    </div>
    <div class="bench-strip">${cards}</div>
  `;
}

function rerenderCurrentLineup() {
  if (!currentLineup) return;
  renderLineup(currentLineup, currentFormat);
}

function swapStarterWithBench(starterName, benchIndex) {
  if (!currentLineup || !currentLineup.bench[benchIndex]) return;
  const starter = currentLineup.starters.find((item) => item.player.name === starterName);
  if (!starter) return;

  const oldStarter = starter.player;
  starter.player = currentLineup.bench[benchIndex].player;
  currentLineup.bench[benchIndex].player = oldStarter;
  rerenderCurrentLineup();
}

function enableBenchSwap() {
  dom.benchOutput.querySelectorAll(".bench-card").forEach((card) => {
    card.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", card.dataset.benchIndex);
      event.dataTransfer.effectAllowed = "move";
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
  });

  document.querySelectorAll(".fm-node").forEach((node) => {
    node.addEventListener("dragover", (event) => {
      event.preventDefault();
      node.classList.add("swap-target");
    });
    node.addEventListener("dragleave", () => node.classList.remove("swap-target"));
    node.addEventListener("drop", (event) => {
      event.preventDefault();
      node.classList.remove("swap-target");
      const benchIndex = Number(event.dataTransfer.getData("text/plain"));
      swapStarterWithBench(node.dataset.player, benchIndex);
    });
  });
}

function enablePitchDragging(pitch) {
  pitch.querySelectorAll(".fm-node").forEach((node) => {
    node.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      const rect = pitch.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      const offsetX = event.clientX - nodeRect.left - nodeRect.width / 2;
      const offsetY = event.clientY - nodeRect.top - nodeRect.height / 2;

      node.classList.add("dragging");
      node.setPointerCapture(event.pointerId);

      function move(moveEvent) {
        const x = ((moveEvent.clientX - rect.left - offsetX) / rect.width) * 100;
        const y = ((moveEvent.clientY - rect.top - offsetY) / rect.height) * 100;
        node.style.left = `${Math.max(5, Math.min(95, x))}%`;
        node.style.top = `${Math.max(5, Math.min(95, y))}%`;
      }

      function stop() {
        node.classList.remove("dragging");
        node.removeEventListener("pointermove", move);
        node.removeEventListener("pointerup", stop);
        node.removeEventListener("pointercancel", stop);
      }

      node.addEventListener("pointermove", move);
      node.addEventListener("pointerup", stop);
      node.addEventListener("pointercancel", stop);
    });
  });
}

function renderEmpty(message) {
  dom.summaryOutput.className = "summary-strip empty-state";
  dom.summaryOutput.textContent = message;
}

function generate() {
  teams = loadTeams();
  const team = currentTeam();
  const format = Number(dom.formatSelect.value);
  if (!team) {
    renderEmpty("还没有球队，请先进入球队与球员池页面创建球队。");
    return;
  }
  if ((team.players || []).length < format) {
    renderEmpty(`「${team.name}」当前只有 ${team.players.length} 名球员，至少需要 ${format} 名。`);
    return;
  }
  const lineup = buildLineup(team.players, format, dom.styleSelect.value);
  dom.teamStatus.textContent = `已为「${team.name}」生成战术。`;
  renderLineup(lineup, format);
}

dom.teamSelect.addEventListener("change", renderTeamSelect);
document.getElementById("generate").addEventListener("click", generate);
renderTeamSelect();
