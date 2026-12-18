const STORAGE_KEY = "study_notes_app_v1";
const THEME_CLASSES = [
  "theme-rose",
  "theme-mint",
  "theme-lavender",
  "theme-beige",
  "theme-slate",
  "theme-mocha"
];
const STICKY_COLORS = ["pink", "yellow", "mint", "blue", "lavender"];
const STYLE_LABELS = {
  blank: "無地",
  lined: "罫線",
  grid: "方眼"
};
const GRID_COLS = 24;
const GRID_ROWS = 32;

// 要素の取得
const noteListEl = document.getElementById("note-list");
const newNoteBtn = document.getElementById("new-note-btn");
const deleteNoteBtn = document.getElementById("delete-note-btn");
const noteTitleEl = document.getElementById("note-title");
const paperStyleEl = document.getElementById("paper-style");
const browseModeBtn = document.getElementById("browse-mode-btn");
const colorDots = document.querySelectorAll(".color-dot");

const addStickyBtn = document.getElementById("add-sticky-btn");
const addTabBtn = document.getElementById("add-tab-btn");

const zoomSizerEl = document.getElementById("zoom-sizer");
const zoomStageEl = document.getElementById("zoom-stage");
const zoomOutBtn = document.getElementById("zoom-out-btn");
const zoomResetBtn = document.getElementById("zoom-reset-btn");
const zoomInBtn = document.getElementById("zoom-in-btn");

const coverViewEl = document.getElementById("cover-view");
const coverTitleInputEl = document.getElementById("cover-title-input");
const coverMetaEl = document.getElementById("cover-meta");

const bookCoverEl = document.getElementById("book-cover");
const leftPageEl = document.getElementById("left-page");
const rightPageEl = document.getElementById("right-page");
const leftGridLayerEl = document.getElementById("left-grid-layer");
const rightGridLayerEl = document.getElementById("right-grid-layer");
const leftStickyLayerEl = document.getElementById("left-sticky-layer");
const rightStickyLayerEl = document.getElementById("right-sticky-layer");
const leftPageNumEl = document.getElementById("left-page-num");
const rightPageNumEl = document.getElementById("right-page-num");
const edgeTabsEl = document.getElementById("edge-tabs");

const browseOverlayEl = document.getElementById("browse-overlay");
const browseLeftEl = browseOverlayEl.querySelector(".browse-left");
const browseRightEl = browseOverlayEl.querySelector(".browse-right");

const prevPageBtn = document.getElementById("prev-page-btn");
const nextPageBtn = document.getElementById("next-page-btn");

const saveStatusEl = document.getElementById("save-status");
const spreadIndicatorEl = document.getElementById("spread-indicator");
const charCountEl = document.getElementById("char-count");

// インデックスモーダル
const tabModalEl = document.getElementById("tab-modal");
const tabLabelInputEl = document.getElementById("tab-label-input");
const tabPageSelectEl = document.getElementById("tab-page-select");
const tabColorDots = document.querySelectorAll(".tab-color-dot");
const tabCancelBtn = document.getElementById("tab-cancel-btn");
const tabSaveBtn = document.getElementById("tab-save-btn");

// 状態管理
let notes = [];
let activeNoteId = null;
let currentSpread = -1; // -1 = 表紙, 0 = P1・P2, 1 = P3・P4...
let isBrowseMode = false;
let zoomScale = 1.0; // 0.6 ～ 2.0
const ZOOM_STEP = 0.1;
let selectedTabColor = "pink";
let selectedCell = null; // { pageIndex, r, c }

function generateId() {
  return Date.now().toString() + Math.random().toString(36).slice(2, 6);
}

function normalizeNote(note) {
  if (!Array.isArray(note.pages)) {
    note.pages = [note.content || "", ""];
    delete note.content;
  }
  if (note.pages.length < 2) note.pages.push("");
  if (note.pages.length % 2 !== 0) note.pages.push("");
  if (!note.gridPages || typeof note.gridPages !== "object") note.gridPages = {};
  if (!note.coverColor) note.coverColor = "rose";
  if (!Array.isArray(note.stickies)) note.stickies = [];
  if (!Array.isArray(note.tabs)) note.tabs = [];
  return note;
}

function loadNotes() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      notes = JSON.parse(saved).map(normalizeNote);
    } catch {
      notes = [];
    }
  }

  if (notes.length === 0) {
    const initialNote = createNoteObject("はじめての勉強ノート", "grid", "rose");
    initialNote.gridPages[0] = {
      "1,1": "方眼ノート（エクセル方式）",
      "3,1": "好きなマスをクリックしてそのまま打てます",
      "4,1": "Enter：下へ / Tab：右へ / 矢印キー：移動",
      "5,1": "Ctrl+C / X / V（MacはCmd）でコピペOK"
    };
    initialNote.gridPages[1] = {
      "1,1": "長い文章も右のマスへそのまま表示されます。",
      "3,1": "上の「＋メモ付箋」「＋インデックス」も使えます。"
    };
    notes.push(initialNote);
    saveNotes();
  }

  activeNoteId = notes[0].id;
  currentSpread = -1;
}

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  saveStatusEl.textContent = "自動保存済み";
}

function createNoteObject(title = "無題のノート", style = "lined", coverColor = "rose") {
  return {
    id: generateId(),
    title,
    style,
    coverColor,
    pages: ["", ""],
    gridPages: {},
    stickies: [],
    tabs: [],
    updatedAt: new Date().toLocaleString("ja-JP", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })
  };
}

function getActiveNote() {
  return notes.find((n) => n.id === activeNoteId);
}

function renderNoteList() {
  noteListEl.innerHTML = "";

  notes.forEach((note) => {
    const li = document.createElement("li");
    li.className = "note-item" + (note.id === activeNoteId ? " active" : "");

    const chip = document.createElement("div");
    chip.className = `note-color-chip theme-${note.coverColor || "rose"}`;

    const body = document.createElement("div");
    body.className = "note-item-body";

    const titleDiv = document.createElement("div");
    titleDiv.className = "note-item-title";
    titleDiv.textContent = note.title || "無題のノート";

    const metaDiv = document.createElement("div");
    metaDiv.className = "note-item-meta";
    metaDiv.textContent = `${STYLE_LABELS[note.style] || "無地"} ・ ${note.pages.length}P ・ ${note.updatedAt}`;

    body.appendChild(titleDiv);
    body.appendChild(metaDiv);
    li.appendChild(chip);
    li.appendChild(body);

    li.addEventListener("click", () => {
      activeNoteId = note.id;
      currentSpread = -1;
      selectedCell = null;
      renderAll();
    });

    noteListEl.appendChild(li);
  });
}

function applyCoverColor(color) {
  const themeClass = `theme-${color || "rose"}`;
  [coverViewEl, bookCoverEl].forEach((el) => {
    el.classList.remove(...THEME_CLASSES);
    el.classList.add(themeClass);
  });
  colorDots.forEach((dot) => {
    dot.classList.toggle("selected", dot.dataset.color === color);
  });
}

function applyPaperStyle(style) {
  const isGrid = style === "grid";

  leftPageEl.classList.toggle("hidden", isGrid);
  rightPageEl.classList.toggle("hidden", isGrid);
  leftGridLayerEl.classList.toggle("hidden", !isGrid);
  rightGridLayerEl.classList.toggle("hidden", !isGrid);

  if (!isGrid) {
    const classes = ["paper-blank", "paper-lined"];
    [leftPageEl, rightPageEl].forEach((el) => {
      el.classList.remove(...classes);
      el.classList.add(`paper-${style}`);
    });
  }
}

function applyZoom() {
  zoomScale = Math.round(Math.min(2.0, Math.max(0.6, zoomScale)) * 10) / 10;

  const isCover = currentSpread === -1;
  const note = getActiveNote();
  const hasTabs = note && note.tabs.length > 0;
  const baseW = (isCover ? 460 : 920) + (hasTabs ? 96 : 0);
  const baseH = 649;

  zoomSizerEl.style.width = `${baseW * zoomScale}px`;
  zoomSizerEl.style.height = `${baseH * zoomScale}px`;
  zoomStageEl.style.transform = `scale(${zoomScale})`;
  zoomResetBtn.textContent = `${Math.round(zoomScale * 100)}%`;
}

// ===== エクセル風の方眼セル制御 =====
function getGridData(note, pageIndex) {
  if (!note.gridPages[pageIndex]) {
    note.gridPages[pageIndex] = {};
  }
  return note.gridPages[pageIndex];
}

function setGridCellValue(note, pageIndex, r, c, value) {
  const data = getGridData(note, pageIndex);
  const key = `${r},${c}`;
  if (value === "") {
    delete data[key];
  } else {
    data[key] = value;
  }
}

function findCellEl(pageIndex, r, c) {
  const layerEl = pageIndex === currentSpread * 2 ? leftGridLayerEl : rightGridLayerEl;
  return layerEl.querySelector(`.grid-cell[data-r="${r}"][data-c="${c}"]`);
}

function selectGridCell(pageIndex, r, c, shouldFocus = true) {
  document.querySelectorAll(".grid-cell.selected").forEach((el) => {
    el.classList.remove("selected");
  });

  const clampedR = Math.max(0, Math.min(GRID_ROWS - 1, r));
  const clampedC = Math.max(0, Math.min(GRID_COLS - 1, c));
  selectedCell = { pageIndex, r: clampedR, c: clampedC };

  const cellEl = findCellEl(pageIndex, clampedR, clampedC);
  if (cellEl) {
    cellEl.classList.add("selected");
    if (shouldFocus) {
      const layerEl = pageIndex === currentSpread * 2 ? leftGridLayerEl : rightGridLayerEl;
      layerEl.focus({ preventScroll: true });
    }
  }
}

function startCellEdit(cellEl, note, pageIndex, r, c, initialChar = null) {
  if (!cellEl || cellEl.classList.contains("editing")) return;

  const data = getGridData(note, pageIndex);
  const key = `${r},${c}`;
  const currentVal = data[key] || "";

  cellEl.classList.add("editing");
  const input = document.createElement("input");
  input.type = "text";
  input.className = "grid-cell-input";
  input.value = initialChar !== null ? initialChar : currentVal;

  const resizeInput = () => {
    input.style.width = `${Math.max(19, input.value.length * 11 + 14)}px`;
  };
  resizeInput();

  let committed = false;
  const finishEdit = (save, moveDir = null) => {
    if (committed) return;
    committed = true;

    if (save) {
      setGridCellValue(note, pageIndex, r, c, input.value);
      touchUpdatedAt(note);
      saveNotes();
      updateCharCount();
      renderNoteList();
    }

    input.remove();
    cellEl.classList.remove("editing");

    const textSpan = cellEl.querySelector(".grid-cell-text");
    if (textSpan) {
      textSpan.textContent = getGridData(note, pageIndex)[key] || "";
    }

    if (moveDir) {
      selectGridCell(pageIndex, r + moveDir.dr, c + moveDir.dc, true);
    } else {
      selectGridCell(pageIndex, r, c, true);
    }
  };

  input.addEventListener("input", resizeInput);

  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      finishEdit(true, { dr: e.shiftKey ? -1 : 1, dc: 0 });
    } else if (e.key === "Tab") {
      e.preventDefault();
      finishEdit(true, { dr: 0, dc: e.shiftKey ? -1 : 1 });
    } else if (e.key === "Escape") {
      e.preventDefault();
      finishEdit(false, null);
    }
  });

  input.addEventListener("blur", () => {
    finishEdit(true, null);
  });

  cellEl.appendChild(input);
  input.focus();
  if (initialChar === null) {
    const len = input.value.length;
    input.setSelectionRange(len, len);
  }
}

function renderGridForPage(layerEl, pageIndex, note) {
  layerEl.innerHTML = "";
  const data = getGridData(note, pageIndex);

  const table = document.createElement("div");
  table.className = "grid-table";

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cell = document.createElement("div");
      cell.className = "grid-cell";
      cell.dataset.r = r;
      cell.dataset.c = c;

      const textSpan = document.createElement("span");
      textSpan.className = "grid-cell-text";
      textSpan.textContent = data[`${r},${c}`] || "";
      cell.appendChild(textSpan);

      if (
        selectedCell &&
        selectedCell.pageIndex === pageIndex &&
        selectedCell.r === r &&
        selectedCell.c === c
      ) {
        cell.classList.add("selected");
      }

      cell.addEventListener("mousedown", (e) => {
        if (e.target.tagName === "INPUT") return;
        e.stopPropagation();
        selectGridCell(pageIndex, r, c, true);
      });

      cell.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        startCellEdit(cell, note, pageIndex, r, c, null);
      });

      table.appendChild(cell);
    }
  }

  layerEl.onkeydown = (e) => {
    if (e.target.tagName === "INPUT") return;
    if (!selectedCell || selectedCell.pageIndex !== pageIndex) return;

    const { r, c } = selectedCell;
    const activeCellEl = findCellEl(pageIndex, r, c);

    if (e.key === "ArrowUp") {
      e.preventDefault();
      selectGridCell(pageIndex, r - 1, c, true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      selectGridCell(pageIndex, r + 1, c, true);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectGridCell(pageIndex, r, c - 1, true);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      selectGridCell(pageIndex, r, c + 1, true);
    } else if (e.key === "Tab") {
      e.preventDefault();
      selectGridCell(pageIndex, r, c + (e.shiftKey ? -1 : 1), true);
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      startCellEdit(activeCellEl, note, pageIndex, r, c, null);
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      setGridCellValue(note, pageIndex, r, c, "");
      if (activeCellEl) {
        const span = activeCellEl.querySelector(".grid-cell-text");
        if (span) span.textContent = "";
      }
      touchUpdatedAt(note);
      saveNotes();
      updateCharCount();
      renderNoteList();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      startCellEdit(activeCellEl, note, pageIndex, r, c, e.key);
    }
  };

  // コピー（Ctrl+C / Cmd+C）
  layerEl.oncopy = (e) => {
    if (e.target.tagName === "INPUT") return;
    if (!selectedCell || selectedCell.pageIndex !== pageIndex) return;
    e.preventDefault();

    const text = getGridData(note, pageIndex)[`${selectedCell.r},${selectedCell.c}`] || "";
    e.clipboardData.setData("text/plain", text);
  };

  // 切り取り（Ctrl+X / Cmd+X）
  layerEl.oncut = (e) => {
    if (e.target.tagName === "INPUT") return;
    if (!selectedCell || selectedCell.pageIndex !== pageIndex) return;
    e.preventDefault();

    const { r, c } = selectedCell;
    const text = getGridData(note, pageIndex)[`${r},${c}`] || "";
    e.clipboardData.setData("text/plain", text);

    setGridCellValue(note, pageIndex, r, c, "");
    const activeCellEl = findCellEl(pageIndex, r, c);
    if (activeCellEl) {
      const span = activeCellEl.querySelector(".grid-cell-text");
      if (span) span.textContent = "";
    }
    touchUpdatedAt(note);
    saveNotes();
    updateCharCount();
    renderNoteList();
  };

  // 貼り付け（Ctrl+V / Cmd+V）※エクセルからの複数行・複数列の貼り付けにも対応
  layerEl.onpaste = (e) => {
    if (e.target.tagName === "INPUT") return;
    if (!selectedCell || selectedCell.pageIndex !== pageIndex) return;
    e.preventDefault();

    const pasted = e.clipboardData.getData("text/plain");
    if (!pasted) return;

    const rows = pasted.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    const { r: startR, c: startC } = selectedCell;

    rows.forEach((rowText, dr) => {
      if (dr === rows.length - 1 && rowText === "" && rows.length > 1) return;

      const cols = rowText.split("\t");
      cols.forEach((val, dc) => {
        const nr = startR + dr;
        const nc = startC + dc;
        if (nr >= GRID_ROWS || nc >= GRID_COLS) return;

        setGridCellValue(note, pageIndex, nr, nc, val);
        const targetCellEl = findCellEl(pageIndex, nr, nc);
        if (targetCellEl) {
          const span = targetCellEl.querySelector(".grid-cell-text");
          if (span) span.textContent = val;
        }
      });
    });

    touchUpdatedAt(note);
    saveNotes();
    updateCharCount();
    renderNoteList();
  };

  layerEl.appendChild(table);
}

// ===== ノート内メモ付箋の描画とドラッグ =====
function renderStickiesForPage(layerEl, pageIndex, note) {
  layerEl.innerHTML = "";
  const pageStickies = note.stickies.filter((s) => s.pageIndex === pageIndex);

  pageStickies.forEach((sticky) => {
    const el = document.createElement("div");
    el.className = `sticky-note sticky-${sticky.color || "pink"}`;
    el.style.left = `${sticky.x}px`;
    el.style.top = `${sticky.y}px`;

    const header = document.createElement("div");
    header.className = "sticky-header";
    header.title = "ドラッグして移動";

    const colorBtn = document.createElement("button");
    colorBtn.type = "button";
    colorBtn.className = "sticky-color-btn";
    colorBtn.title = "付箋の色を変える";
    colorBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const idx = STICKY_COLORS.indexOf(sticky.color || "pink");
      sticky.color = STICKY_COLORS[(idx + 1) % STICKY_COLORS.length];
      el.className = `sticky-note sticky-${sticky.color}`;
      saveNotes();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "sticky-delete-btn";
    delBtn.textContent = "×";
    delBtn.title = "付箋を削除";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      note.stickies = note.stickies.filter((s) => s.id !== sticky.id);
      touchUpdatedAt(note);
      saveNotes();
      renderStickiesForPage(layerEl, pageIndex, note);
    });

    header.appendChild(colorBtn);
    header.appendChild(delBtn);

    const textarea = document.createElement("textarea");
    textarea.className = "sticky-textarea";
    textarea.placeholder = "メモ...";
    textarea.value = sticky.text || "";
    textarea.addEventListener("input", () => {
      sticky.text = textarea.value;
      touchUpdatedAt(note);
      saveNotes();
    });

    header.addEventListener("pointerdown", (e) => {
      if (e.target === colorBtn || e.target === delBtn) return;
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = sticky.x;
      const origY = sticky.y;
      const maxX = Math.max(0, layerEl.clientWidth - el.offsetWidth);
      const maxY = Math.max(0, layerEl.clientHeight - el.offsetHeight);

      function onMove(ev) {
        const dx = (ev.clientX - startX) / zoomScale;
        const dy = (ev.clientY - startY) / zoomScale;
        sticky.x = Math.min(maxX, Math.max(0, Math.round(origX + dx)));
        sticky.y = Math.min(maxY, Math.max(0, Math.round(origY + dy)));
        el.style.left = `${sticky.x}px`;
        el.style.top = `${sticky.y}px`;
      }

      function onUp() {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        saveNotes();
      }

      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
    });

    el.appendChild(header);
    el.appendChild(textarea);
    layerEl.appendChild(el);
  });
}

// ===== ノートの右端に飛び出すインデックスの描画 =====
function renderEdgeTabs(note) {
  edgeTabsEl.innerHTML = "";
  if (!note || note.tabs.length === 0) return;

  const sortedTabs = [...note.tabs].sort((a, b) => a.pageIndex - b.pageIndex);

  sortedTabs.forEach((tab) => {
    const targetSpread = Math.floor(tab.pageIndex / 2);
    const isActive = currentSpread === targetSpread;

    const btn = document.createElement("div");
    btn.className = `edge-tab sticky-${tab.color || "pink"}${isActive ? " active" : ""}`;
    btn.title = `${tab.pageIndex + 1}ページ目へジャンプ`;

    const textSpan = document.createElement("span");
    textSpan.className = "edge-tab-text";
    textSpan.textContent = tab.label;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "edge-tab-del";
    delBtn.textContent = "×";
    delBtn.title = "インデックスを削除";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      note.tabs = note.tabs.filter((t) => t.id !== tab.id);
      touchUpdatedAt(note);
      saveNotes();
      renderEdgeTabs(note);
      applyZoom();
    });

    btn.addEventListener("click", () => {
      currentSpread = targetSpread;
      selectedCell = null;
      renderEditor();
    });

    btn.appendChild(textSpan);
    btn.appendChild(delBtn);
    edgeTabsEl.appendChild(btn);
  });
}

function renderEditor() {
  const note = getActiveNote();
  if (!note) return;

  const totalSpreads = note.pages.length / 2;
  if (currentSpread >= totalSpreads) {
    currentSpread = totalSpreads - 1;
  }

  noteTitleEl.value = note.title;
  coverTitleInputEl.value = note.title;
  paperStyleEl.value = note.style;
  applyCoverColor(note.coverColor);
  applyPaperStyle(note.style);

  if (currentSpread === -1) {
    coverViewEl.classList.remove("hidden");
    bookCoverEl.classList.add("hidden");
    coverMetaEl.textContent = `${STYLE_LABELS[note.style] || "無地"} ・ 全 ${note.pages.length} ページ`;
    prevPageBtn.disabled = true;
    spreadIndicatorEl.textContent = `表紙（全 ${note.pages.length} ページ）`;
  } else {
    coverViewEl.classList.add("hidden");
    bookCoverEl.classList.remove("hidden");

    const leftIndex = currentSpread * 2;
    const rightIndex = leftIndex + 1;

    if (note.style === "grid") {
      renderGridForPage(leftGridLayerEl, leftIndex, note);
      renderGridForPage(rightGridLayerEl, rightIndex, note);
    } else {
      leftPageEl.value = note.pages[leftIndex] || "";
      rightPageEl.value = note.pages[rightIndex] || "";
    }

    leftPageNumEl.textContent = `- ${leftIndex + 1} -`;
    rightPageNumEl.textContent = `- ${rightIndex + 1} -`;

    renderStickiesForPage(leftStickyLayerEl, leftIndex, note);
    renderStickiesForPage(rightStickyLayerEl, rightIndex, note);

    prevPageBtn.disabled = false;
    spreadIndicatorEl.textContent = `見開き ${currentSpread + 1} / ${totalSpreads}（全 ${note.pages.length} ページ）`;
  }

  renderEdgeTabs(note);
  updateCharCount();
  applyZoom();
}

function updateCharCount() {
  const note = getActiveNote();
  if (!note) return;

  const textTotal = note.pages.reduce((sum, text) => sum + text.length, 0);
  let gridTotal = 0;
  Object.values(note.gridPages || {}).forEach((pageObj) => {
    Object.values(pageObj || {}).forEach((val) => {
      gridTotal += (val || "").length;
    });
  });

  charCountEl.textContent = `合計 ${textTotal + gridTotal} 文字`;
}

function renderAll() {
  renderNoteList();
  renderEditor();
}

function touchUpdatedAt(note) {
  note.updatedAt = new Date().toLocaleString("ja-JP", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function updateTitle(newTitle) {
  const note = getActiveNote();
  if (!note) return;
  note.title = newTitle;
  noteTitleEl.value = newTitle;
  coverTitleInputEl.value = newTitle;
  touchUpdatedAt(note);
  saveNotes();
  renderNoteList();
}

function goNext() {
  const note = getActiveNote();
  if (!note) return;

  if (currentSpread === -1) {
    currentSpread = 0;
  } else {
    const totalSpreads = note.pages.length / 2;
    if (currentSpread === totalSpreads - 1) {
      note.pages.push("", "");
      touchUpdatedAt(note);
      saveNotes();
      renderNoteList();
    }
    currentSpread++;
  }

  selectedCell = null;
  renderEditor();
}

function goPrev() {
  if (currentSpread <= -1) return;
  currentSpread--;
  selectedCell = null;
  renderEditor();
}

// ===== インデックスモーダル制御 =====
function openTabModal() {
  const note = getActiveNote();
  if (!note) return;

  tabPageSelectEl.innerHTML = "";
  note.pages.forEach((_, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    opt.textContent = `${idx + 1} ページ目`;
    tabPageSelectEl.appendChild(opt);
  });

  const defaultPage = currentSpread >= 0 ? currentSpread * 2 : 0;
  tabPageSelectEl.value = defaultPage;
  tabLabelInputEl.value = "";
  tabModalEl.classList.remove("hidden");
  tabLabelInputEl.focus();
}

function closeTabModal() {
  tabModalEl.classList.add("hidden");
}

// ===== イベント設定 =====

addStickyBtn.addEventListener("click", () => {
  const note = getActiveNote();
  if (!note) return;

  if (currentSpread === -1) {
    currentSpread = 0;
  }

  const pageIndex = currentSpread * 2;
  const countOnPage = note.stickies.filter((s) => s.pageIndex === pageIndex).length;
  const offset = (countOnPage % 5) * 18;
  const color = STICKY_COLORS[note.stickies.length % STICKY_COLORS.length];

  note.stickies.push({
    id: generateId(),
    pageIndex,
    x: 240 + offset,
    y: 40 + offset,
    text: "",
    color
  });

  touchUpdatedAt(note);
  saveNotes();
  renderEditor();
});

addTabBtn.addEventListener("click", openTabModal);
tabCancelBtn.addEventListener("click", closeTabModal);

tabModalEl.addEventListener("click", (e) => {
  if (e.target === tabModalEl) closeTabModal();
});

tabColorDots.forEach((dot) => {
  dot.addEventListener("click", () => {
    selectedTabColor = dot.dataset.color;
    tabColorDots.forEach((d) => d.classList.toggle("selected", d === dot));
  });
});

tabSaveBtn.addEventListener("click", () => {
  const note = getActiveNote();
  if (!note) return;

  const pageIndex = Number(tabPageSelectEl.value);
  const label = tabLabelInputEl.value.trim() || `P${pageIndex + 1}`;

  note.tabs.push({
    id: generateId(),
    pageIndex,
    label,
    color: selectedTabColor
  });

  touchUpdatedAt(note);
  saveNotes();
  closeTabModal();
  renderEdgeTabs(note);
  applyZoom();
});

tabLabelInputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") tabSaveBtn.click();
  if (e.key === "Escape") closeTabModal();
});

zoomInBtn.addEventListener("click", () => {
  zoomScale += ZOOM_STEP;
  applyZoom();
});

zoomOutBtn.addEventListener("click", () => {
  zoomScale -= ZOOM_STEP;
  applyZoom();
});

zoomResetBtn.addEventListener("click", () => {
  zoomScale = 1.0;
  applyZoom();
});

coverViewEl.addEventListener("click", (e) => {
  if (e.target === coverTitleInputEl) return;
  goNext();
});

bookCoverEl.addEventListener("click", (e) => {
  if (isBrowseMode) return;
  if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
  if (e.target.closest(".sticky-note")) return;
  if (e.target.closest(".grid-cell")) return;

  const rect = bookCoverEl.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  if (clickX < rect.width / 2) {
    goPrev();
  } else {
    goNext();
  }
});

browseModeBtn.addEventListener("click", () => {
  isBrowseMode = !isBrowseMode;
  browseModeBtn.classList.toggle("active", isBrowseMode);
  browseModeBtn.textContent = `どこでもめくる：${isBrowseMode ? "ON" : "OFF"}`;
  browseOverlayEl.classList.toggle("hidden", !isBrowseMode);
});

browseLeftEl.addEventListener("click", goPrev);
browseRightEl.addEventListener("click", goNext);

nextPageBtn.addEventListener("click", goNext);
prevPageBtn.addEventListener("click", goPrev);

newNoteBtn.addEventListener("click", () => {
  const colors = ["rose", "mint", "lavender", "beige", "slate", "mocha"];
  const nextColor = colors[notes.length % colors.length];
  const newNote = createNoteObject("無題のノート", paperStyleEl.value, nextColor);
  notes.unshift(newNote);
  activeNoteId = newNote.id;
  currentSpread = -1;
  selectedCell = null;
  saveNotes();
  renderAll();
  coverTitleInputEl.focus();
  coverTitleInputEl.select();
});

noteTitleEl.addEventListener("input", () => updateTitle(noteTitleEl.value));
coverTitleInputEl.addEventListener("input", () => updateTitle(coverTitleInputEl.value));

colorDots.forEach((dot) => {
  dot.addEventListener("click", () => {
    const note = getActiveNote();
    if (!note) return;
    note.coverColor = dot.dataset.color;
    applyCoverColor(note.coverColor);
    touchUpdatedAt(note);
    saveNotes();
    renderNoteList();
  });
});

paperStyleEl.addEventListener("change", () => {
  const note = getActiveNote();
  if (!note) return;
  note.style = paperStyleEl.value;
  selectedCell = null;
  touchUpdatedAt(note);
  saveNotes();
  renderAll();
});

leftPageEl.addEventListener("input", () => {
  const note = getActiveNote();
  if (!note || currentSpread < 0) return;
  note.pages[currentSpread * 2] = leftPageEl.value;
  touchUpdatedAt(note);
  updateCharCount();
  saveNotes();
  renderNoteList();
});

rightPageEl.addEventListener("input", () => {
  const note = getActiveNote();
  if (!note || currentSpread < 0) return;
  note.pages[currentSpread * 2 + 1] = rightPageEl.value;
  touchUpdatedAt(note);
  updateCharCount();
  saveNotes();
  renderNoteList();
});

deleteNoteBtn.addEventListener("click", () => {
  if (notes.length <= 1) {
    alert("最後の1冊は削除できません。");
    return;
  }
  const note = getActiveNote();
  if (!note) return;

  if (confirm(`「${note.title || "無題のノート"}」を削除しますか？`)) {
    notes = notes.filter((n) => n.id !== activeNoteId);
    activeNoteId = notes[0].id;
    currentSpread = -1;
    selectedCell = null;
    saveNotes();
    renderAll();
  }
});

// 初期化
loadNotes();
renderAll();

// Service Worker 登録（自動更新）
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        reg.update();
        console.log("Service Worker 登録完了");
      })
      .catch((err) => console.error("Service Worker 登録失敗:", err));
  });
}