const STORAGE_KEY = "study_notes_app_v1";
const VIEW_MODE_KEY = "study_notes_view_mode_v1";
const AUTO_SINGLE_BREAKPOINT = 1180; // A4見開きが収まらなくなったら自動で1ページ表示

const PDF_DB_NAME = "study_notes_pdf_db_v1";
const PDF_STORE_NAME = "pdf_images";

const MARKER_THICKNESS = 12;

if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.4.120/legacy/build/pdf.worker.min.js";
}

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
const GRID_COLS = 27;
const GRID_ROWS = 37;
const BOOKS_PER_SHELF = 5;

// ビュー要素
const bookshelfViewEl = document.getElementById("bookshelf-view");
const bookshelfContainerEl = document.getElementById("bookshelf-container");
const shelfCountEl = document.getElementById("shelf-count");
const shelfNewNoteBtn = document.getElementById("shelf-new-note-btn");
const exportJsonBtn = document.getElementById("export-json-btn");
const importJsonBtn = document.getElementById("import-json-btn");
const importJsonInputEl = document.getElementById("import-json-input");

const editorViewEl = document.getElementById("editor-view");
const backToShelfBtn = document.getElementById("back-to-shelf-btn");

// ツールバー・エディタ要素
const deleteNoteBtn = document.getElementById("delete-note-btn");
const noteTitleEl = document.getElementById("note-title");
const paperStyleEl = document.getElementById("paper-style");
const viewModeEl = document.getElementById("view-mode");
const browseModeBtn = document.getElementById("browse-mode-btn");
const colorDots = document.querySelectorAll(".color-dot");

const markerModeBtn = document.getElementById("marker-mode-btn");
const markerEraserBtn = document.getElementById("marker-eraser-btn");
const markerDots = document.querySelectorAll(".marker-dot");

const importPdfBtn = document.getElementById("import-pdf-btn");
const importPdfInputEl = document.getElementById("import-pdf-input");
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
const bookSpineEl = document.getElementById("book-spine");
const rightPagePaneEl = document.getElementById("right-page-pane");
const leftPageEl = document.getElementById("left-page");
const rightPageEl = document.getElementById("right-page");
const leftGridLayerEl = document.getElementById("left-grid-layer");
const rightGridLayerEl = document.getElementById("right-grid-layer");
const leftPdfLayerEl = document.getElementById("left-pdf-layer");
const rightPdfLayerEl = document.getElementById("right-pdf-layer");
const leftMarkerLayerEl = document.getElementById("left-marker-layer");
const rightMarkerLayerEl = document.getElementById("right-marker-layer");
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
let currentPage = -1; // -1 = 表紙, 0 = 1ページ目, 1 = 2ページ目...
let viewMode = localStorage.getItem(VIEW_MODE_KEY) || "auto"; // "auto" | "spread" | "single"
let lastEffectiveSingle = null;
let isBrowseMode = false;
let markerTool = "none"; // "none" | "draw" | "erase"
let markerColor = "yellow";
let zoomScale = 1.0;
const ZOOM_STEP = 0.1;
let selectedTabColor = "pink";
let selectedCell = null; // { pageIndex, r, c }

// ===== IndexedDB（PDF画像保存用） =====
let pdfDbPromise = null;

function openPdfDb() {
  if (pdfDbPromise) return pdfDbPromise;
  pdfDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(PDF_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PDF_STORE_NAME)) {
        db.createObjectStore(PDF_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return pdfDbPromise;
}

async function idbPutImage(id, dataUrl) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readwrite");
    tx.objectStore(PDF_STORE_NAME).put(dataUrl, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetImage(id) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readonly");
    const req = tx.objectStore(PDF_STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbDeleteImage(id) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readwrite");
    tx.objectStore(PDF_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClearImages() {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readwrite");
    tx.objectStore(PDF_STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function isSingleModeActive() {
  if (viewMode === "single") return true;
  if (viewMode === "spread") return false;
  return window.innerWidth < AUTO_SINGLE_BREAKPOINT;
}

function getVisiblePageIndices() {
  if (currentPage === -1) return { leftIndex: -1, rightIndex: -1 };
  if (isSingleModeActive()) {
    return { leftIndex: currentPage, rightIndex: -1 };
  }
  const leftIndex = currentPage % 2 === 0 ? currentPage : currentPage - 1;
  return { leftIndex, rightIndex: leftIndex + 1 };
}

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
  if (!note.pdfPages || typeof note.pdfPages !== "object") note.pdfPages = {};
  if (!Array.isArray(note.markers)) note.markers = [];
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
      "1,1": "上の「蛍光ペン」で真っ直ぐマーカーが引けます。",
      "3,1": "「＋PDF」でExcel出力のPDFを取り込めます。"
    };
    notes.push(initialNote);
    saveNotes();
  }

  activeNoteId = notes[0].id;
  viewModeEl.value = viewMode;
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
    pdfPages: {},
    markers: [],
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

// ===== 蛍光ペンツール切替 & 描画 =====
function updateMarkerToolUI() {
  markerModeBtn.classList.toggle("active", markerTool === "draw");
  markerEraserBtn.classList.toggle("active", markerTool === "erase");

  [leftMarkerLayerEl, rightMarkerLayerEl].forEach((layer) => {
    layer.classList.toggle("drawing", markerTool === "draw");
    layer.classList.toggle("erasing", markerTool === "erase");
  });

  if (markerTool !== "none" && isBrowseMode) {
    isBrowseMode = false;
    browseModeBtn.classList.remove("active");
    browseModeBtn.textContent = "どこでもめくる：OFF";
    browseOverlayEl.classList.add("hidden");
  }
}

function applyMarkerRect(el, marker) {
  el.style.left = `${marker.x}px`;
  el.style.top = `${marker.y}px`;
  el.style.width = `${marker.w}px`;
  el.style.height = `${marker.h}px`;
}

function renderMarkersForPage(layerEl, pageIndex, note) {
  layerEl.innerHTML = "";
  const pageMarkers = (note.markers || []).filter((m) => m.pageIndex === pageIndex);

  pageMarkers.forEach((marker) => {
    const el = document.createElement("div");
    el.className = `marker-line marker-${marker.color || "yellow"}`;
    applyMarkerRect(el, marker);

    const removeMarker = (e) => {
      e.preventDefault();
      e.stopPropagation();
      note.markers = note.markers.filter((m) => m.id !== marker.id);
      touchUpdatedAt(note);
      saveNotes();
      renderMarkersForPage(layerEl, pageIndex, note);
    };

    el.addEventListener("contextmenu", removeMarker);
    el.addEventListener("click", (e) => {
      if (markerTool === "erase") removeMarker(e);
    });

    layerEl.appendChild(el);
  });

  // ドラッグで真っ直ぐ蛍光ペンを引く
  layerEl.onpointerdown = (e) => {
    if (markerTool !== "draw" || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = layerEl.getBoundingClientRect();
    const startX = (e.clientX - rect.left) / zoomScale;
    const startY = (e.clientY - rect.top) / zoomScale;
    const maxW = layerEl.clientWidth;
    const maxH = layerEl.clientHeight;

    const preview = document.createElement("div");
    preview.className = `marker-line preview marker-${markerColor}`;
    layerEl.appendChild(preview);

    let currentRect = null;

    const calcSnappedRect = (clientX, clientY) => {
      const curX = Math.max(0, Math.min(maxW, (clientX - rect.left) / zoomScale));
      const curY = Math.max(0, Math.min(maxH, (clientY - rect.top) / zoomScale));
      const dx = curX - startX;
      const dy = curY - startY;

      if (Math.abs(dx) >= Math.abs(dy)) {
        // 水平に真っ直ぐ
        const x = Math.round(Math.min(startX, curX));
        const y = Math.round(Math.max(0, Math.min(maxH - MARKER_THICKNESS, startY - MARKER_THICKNESS / 2)));
        const w = Math.round(Math.abs(dx));
        return { x, y, w, h: MARKER_THICKNESS };
      } else {
        // 垂直に真っ直ぐ
        const x = Math.round(Math.max(0, Math.min(maxW - MARKER_THICKNESS, startX - MARKER_THICKNESS / 2)));
        const y = Math.round(Math.min(startY, curY));
        const h = Math.round(Math.abs(dy));
        return { x, y, w: MARKER_THICKNESS, h };
      }
    };

    const onMove = (ev) => {
      currentRect = calcSnappedRect(ev.clientX, ev.clientY);
      applyMarkerRect(preview, currentRect);
    };

    const onUp = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      preview.remove();

      if (currentRect && (currentRect.w >= 8 && currentRect.h >= 8)) {
        note.markers.push({
          id: generateId(),
          pageIndex,
          color: markerColor,
          ...currentRect
        });
        touchUpdatedAt(note);
        saveNotes();
        renderMarkersForPage(layerEl, pageIndex, note);
      }
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  };
}

// ===== JSON 書き出し・読み込み（PDF画像含む） =====
async function exportAllToJson() {
  try {
    const pdfImages = {};
    for (const note of notes) {
      const pdfMap = note.pdfPages || {};
      for (const imageId of Object.values(pdfMap)) {
        if (imageId && !pdfImages[imageId]) {
          const dataUrl = await idbGetImage(imageId);
          if (dataUrl) pdfImages[imageId] = dataUrl;
        }
      }
    }

    const payload = {
      version: 3,
      exportedAt: new Date().toISOString(),
      viewMode,
      notes,
      pdfImages
    };

    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `study-notes-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error("JSON書き出し失敗:", err);
    alert("書き出しに失敗しました。");
  }
}

async function importAllFromJson(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!data || !Array.isArray(data.notes) || data.notes.length === 0) {
      alert("有効なノートバックアップJSONではありません。");
      return;
    }

    const ok = confirm(
      `JSONファイル（${data.notes.length} 冊）を読み込みます。\n現在のノートは上書きされます。よろしいですか？`
    );
    if (!ok) return;

    await idbClearImages();
    if (data.pdfImages && typeof data.pdfImages === "object") {
      for (const [id, dataUrl] of Object.entries(data.pdfImages)) {
        await idbPutImage(id, dataUrl);
      }
    }

    notes = data.notes.map(normalizeNote);
    if (data.viewMode && ["auto", "spread", "single"].includes(data.viewMode)) {
      viewMode = data.viewMode;
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
      viewModeEl.value = viewMode;
    }

    activeNoteId = notes[0].id;
    currentPage = -1;
    selectedCell = null;
    saveNotes();
    showBookshelf();
    alert("読み込みが完了しました。");
  } catch (err) {
    console.error("JSON読み込み失敗:", err);
    alert("JSONファイルの読み込みに失敗しました。");
  }
}

// ===== PDF 取り込み =====
async function importPdfIntoActiveNote(file) {
  const note = getActiveNote();
  if (!note) return;

  if (!window.pdfjsLib) {
    alert("PDF.jsの読み込みに失敗しました。ネット接続を確認してください。");
    return;
  }

  try {
    saveStatusEl.textContent = "PDF読み込み中...";
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPdfPages = pdf.numPages;

    let startPageIndex = currentPage >= 0 ? currentPage : 0;
    if (note.pdfPages[startPageIndex]) {
      startPageIndex = note.pages.length;
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    for (let i = 1; i <= totalPdfPages; i++) {
      saveStatusEl.textContent = `PDF変換中... ${i} / ${totalPdfPages}`;
      const pdfPage = await pdf.getPage(i);
      const viewport = pdfPage.getViewport({ scale: 1.8 });

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await pdfPage.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

      const targetPageIndex = startPageIndex + (i - 1);
      while (note.pages.length <= targetPageIndex) {
        note.pages.push("", "");
      }

      const oldImgId = note.pdfPages[targetPageIndex];
      if (oldImgId) {
        await idbDeleteImage(oldImgId);
      }

      const newImgId = `pdf_${generateId()}_${i}`;
      await idbPutImage(newImgId, dataUrl);
      note.pdfPages[targetPageIndex] = newImgId;
    }

    if (note.pages.length % 2 !== 0) {
      note.pages.push("");
    }

    touchUpdatedAt(note);
    saveNotes();
    currentPage = startPageIndex;
    selectedCell = null;
    renderEditor();
    saveStatusEl.textContent = `PDF ${totalPdfPages}ページを取り込み済み`;
  } catch (err) {
    console.error("PDF取り込み失敗:", err);
    saveStatusEl.textContent = "PDF取り込み失敗";
    alert("PDFの取り込みに失敗しました。ファイルを確認してください。");
  }
}

async function renderPdfLayer(layerEl, pageIndex, note) {
  const imageId = note.pdfPages ? note.pdfPages[pageIndex] : null;
  if (!imageId) {
    layerEl.innerHTML = "";
    return;
  }

  layerEl.innerHTML = "";
  const dataUrl = await idbGetImage(imageId);

  const { leftIndex, rightIndex } = getVisiblePageIndices();
  if (pageIndex !== leftIndex && pageIndex !== rightIndex) return;

  if (!dataUrl) {
    layerEl.innerHTML = `<span style="font-size:12px;color:#aa8a95;">PDF画像が見つかりません</span>`;
    return;
  }

  const img = document.createElement("img");
  img.className = "pdf-page-img";
  img.src = dataUrl;
  img.alt = `PDF ${pageIndex + 1}ページ目`;

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "pdf-remove-btn";
  removeBtn.textContent = "× PDFを外す";
  removeBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!confirm("このページのPDFを外しますか？")) return;
    delete note.pdfPages[pageIndex];
    await idbDeleteImage(imageId);
    touchUpdatedAt(note);
    saveNotes();
    renderEditor();
  });

  layerEl.appendChild(img);
  layerEl.appendChild(removeBtn);
}

// ===== 画面切替（本棚 ⇔ エディタ） =====
function showBookshelf() {
  markerTool = "none";
  updateMarkerToolUI();
  editorViewEl.classList.add("hidden");
  bookshelfViewEl.classList.remove("hidden");
  renderBookshelf();
}

function openNoteFromShelf(noteId) {
  activeNoteId = noteId;
  currentPage = -1;
  selectedCell = null;
  markerTool = "none";
  updateMarkerToolUI();
  bookshelfViewEl.classList.add("hidden");
  editorViewEl.classList.remove("hidden");
  renderEditor();
}

function createAndOpenNote() {
  const colors = ["rose", "mint", "lavender", "beige", "slate", "mocha"];
  const nextColor = colors[notes.length % colors.length];
  const newNote = createNoteObject("無題のノート", "lined", nextColor);
  notes.unshift(newNote);
  saveNotes();
  openNoteFromShelf(newNote.id);
  coverTitleInputEl.focus();
  coverTitleInputEl.select();
}

// ===== 本棚の描画 =====
function renderBookshelf() {
  bookshelfContainerEl.innerHTML = "";
  shelfCountEl.textContent = `${notes.length} 冊`;

  const totalSlots = notes.length + 1;
  const rowCount = Math.max(2, Math.ceil(totalSlots / BOOKS_PER_SHELF));

  for (let row = 0; row < rowCount; row++) {
    const shelfRow = document.createElement("div");
    shelfRow.className = "shelf-row";

    const start = row * BOOKS_PER_SHELF;
    const end = start + BOOKS_PER_SHELF;

    for (let i = start; i < end; i++) {
      if (i < notes.length) {
        const note = notes[i];
        const bookEl = document.createElement("div");
        bookEl.className = `shelf-book theme-${note.coverColor || "rose"}`;
        bookEl.title = `${note.title || "無題のノート"}を開く`;

        const spineEl = document.createElement("div");
        spineEl.className = "shelf-book-spine";

        const faceEl = document.createElement("div");
        faceEl.className = "shelf-book-face";

        const titleEl = document.createElement("div");
        titleEl.className = "shelf-book-title";
        titleEl.textContent = note.title || "無題のノート";

        const pdfCount = Object.keys(note.pdfPages || {}).length;
        const metaEl = document.createElement("div");
        metaEl.className = "shelf-book-meta";
        metaEl.textContent =
          pdfCount > 0
            ? `${STYLE_LABELS[note.style] || "無地"} ・ ${note.pages.length}P (PDF:${pdfCount})`
            : `${STYLE_LABELS[note.style] || "無地"} ・ ${note.pages.length}P`;

        faceEl.appendChild(titleEl);
        faceEl.appendChild(metaEl);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "shelf-book-del";
        delBtn.textContent = "×";
        delBtn.title = "このノートを削除";
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          deleteNoteById(note.id);
        });

        bookEl.appendChild(spineEl);
        bookEl.appendChild(faceEl);
        bookEl.appendChild(delBtn);

        bookEl.addEventListener("click", () => openNoteFromShelf(note.id));
        shelfRow.appendChild(bookEl);
      } else if (i === notes.length) {
        const addEl = document.createElement("button");
        addEl.type = "button";
        addEl.className = "shelf-book-add";
        addEl.innerHTML = `<span class="shelf-book-add-plus">＋</span><span>新しいノート</span>`;
        addEl.addEventListener("click", createAndOpenNote);
        shelfRow.appendChild(addEl);
      }
    }

    bookshelfContainerEl.appendChild(shelfRow);
  }
}

async function deleteNoteById(noteId) {
  if (notes.length <= 1) {
    alert("最後の1冊は削除できません。");
    return;
  }
  const target = notes.find((n) => n.id === noteId);
  if (!target) return;

  if (confirm(`「${target.title || "無題のノート"}」を削除しますか？`)) {
    for (const imgId of Object.values(target.pdfPages || {})) {
      if (imgId) await idbDeleteImage(imgId);
    }
    notes = notes.filter((n) => n.id !== noteId);
    if (activeNoteId === noteId) {
      activeNoteId = notes[0].id;
    }
    saveNotes();
    showBookshelf();
  }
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
  const classes = ["paper-blank", "paper-lined"];
  [leftPageEl, rightPageEl].forEach((el) => {
    el.classList.remove(...classes);
    if (style !== "grid") el.classList.add(`paper-${style}`);
  });
}

function applyZoom() {
  zoomScale = Math.round(Math.min(2.0, Math.max(0.6, zoomScale)) * 10) / 10;

  const isCover = currentPage === -1;
  const isSingle = isSingleModeActive();
  const note = getActiveNote();
  const hasTabs = note && note.tabs.length > 0;
  const baseW = (isCover || isSingle ? 530 : 1060) + (hasTabs ? 96 : 0);
  const baseH = 748;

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
  const { leftIndex } = getVisiblePageIndices();
  const layerEl = pageIndex === leftIndex ? leftGridLayerEl : rightGridLayerEl;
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
      const { leftIndex } = getVisiblePageIndices();
      const layerEl = pageIndex === leftIndex ? leftGridLayerEl : rightGridLayerEl;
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
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      startCellEdit(activeCellEl, note, pageIndex, r, c, e.key);
    }
  };

  layerEl.oncopy = (e) => {
    if (e.target.tagName === "INPUT") return;
    if (!selectedCell || selectedCell.pageIndex !== pageIndex) return;
    e.preventDefault();

    const text = getGridData(note, pageIndex)[`${selectedCell.r},${selectedCell.c}`] || "";
    e.clipboardData.setData("text/plain", text);
  };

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
  };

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
  const { leftIndex, rightIndex } = getVisiblePageIndices();

  sortedTabs.forEach((tab) => {
    const isActive = tab.pageIndex === leftIndex || tab.pageIndex === rightIndex;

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
      currentPage = tab.pageIndex;
      selectedCell = null;
      renderEditor();
    });

    btn.appendChild(textSpan);
    btn.appendChild(delBtn);
    edgeTabsEl.appendChild(btn);
  });
}

function renderSinglePane(note, pageIndex, textEl, gridEl, pdfEl, markerEl, stickyEl, placeholder) {
  const hasPdf = Boolean(note.pdfPages && note.pdfPages[pageIndex]);
  const isGrid = note.style === "grid";

  textEl.classList.toggle("hidden", hasPdf || isGrid);
  gridEl.classList.toggle("hidden", hasPdf || !isGrid);
  pdfEl.classList.toggle("hidden", !hasPdf);

  if (hasPdf) {
    renderPdfLayer(pdfEl, pageIndex, note);
  } else if (isGrid) {
    renderGridForPage(gridEl, pageIndex, note);
  } else {
    textEl.value = note.pages[pageIndex] || "";
    textEl.placeholder = placeholder;
  }

  renderMarkersForPage(markerEl, pageIndex, note);
  renderStickiesForPage(stickyEl, pageIndex, note);
}

function renderEditor() {
  const note = getActiveNote();
  if (!note) return;

  const isSingle = isSingleModeActive();
  lastEffectiveSingle = isSingle;

  if (currentPage >= note.pages.length) {
    currentPage = note.pages.length - 1;
  }

  noteTitleEl.value = note.title;
  coverTitleInputEl.value = note.title;
  paperStyleEl.value = note.style;
  viewModeEl.value = viewMode;
  applyCoverColor(note.coverColor);
  applyPaperStyle(note.style);

  bookCoverEl.classList.toggle("single-mode", isSingle);
  bookSpineEl.classList.toggle("hidden", isSingle);
  rightPagePaneEl.classList.toggle("hidden", isSingle);

  if (currentPage === -1) {
    coverViewEl.classList.remove("hidden");
    bookCoverEl.classList.add("hidden");
    coverMetaEl.textContent = `${STYLE_LABELS[note.style] || "無地"} ・ 全 ${note.pages.length} ページ`;
    prevPageBtn.disabled = true;
    spreadIndicatorEl.textContent = `表紙（全 ${note.pages.length} ページ）`;
  } else {
    coverViewEl.classList.add("hidden");
    bookCoverEl.classList.remove("hidden");

    const { leftIndex, rightIndex } = getVisiblePageIndices();

    renderSinglePane(
      note,
      leftIndex,
      leftPageEl,
      leftGridLayerEl,
      leftPdfLayerEl,
      leftMarkerLayerEl,
      leftStickyLayerEl,
      isSingle ? "ここに書く..." : "左ページに書く..."
    );
    leftPageNumEl.textContent = `- ${leftIndex + 1} -`;

    if (!isSingle) {
      renderSinglePane(
        note,
        rightIndex,
        rightPageEl,
        rightGridLayerEl,
        rightPdfLayerEl,
        rightMarkerLayerEl,
        rightStickyLayerEl,
        "右ページに書く..."
      );
      rightPageNumEl.textContent = `- ${rightIndex + 1} -`;
    }

    prevPageBtn.disabled = false;
    if (isSingle) {
      spreadIndicatorEl.textContent = `${leftIndex + 1} / ${note.pages.length} ページ`;
    } else {
      const totalSpreads = note.pages.length / 2;
      const spreadNum = Math.floor(leftIndex / 2) + 1;
      spreadIndicatorEl.textContent = `見開き ${spreadNum} / ${totalSpreads}（全 ${note.pages.length} ページ）`;
    }
  }

  renderEdgeTabs(note);
  updateCharCount();
  applyZoom();
  updateMarkerToolUI();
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
}

function goNext() {
  const note = getActiveNote();
  if (!note) return;

  if (currentPage === -1) {
    currentPage = 0;
  } else if (isSingleModeActive()) {
    if (currentPage >= note.pages.length - 1) {
      note.pages.push("", "");
      touchUpdatedAt(note);
      saveNotes();
    }
    currentPage++;
  } else {
    const { leftIndex } = getVisiblePageIndices();
    if (leftIndex + 2 >= note.pages.length) {
      note.pages.push("", "");
      touchUpdatedAt(note);
      saveNotes();
    }
    currentPage = leftIndex + 2;
  }

  selectedCell = null;
  renderEditor();
}

function goPrev() {
  if (currentPage <= -1) return;

  if (isSingleModeActive()) {
    currentPage--;
  } else {
    const { leftIndex } = getVisiblePageIndices();
    currentPage = leftIndex <= 0 ? -1 : leftIndex - 2;
  }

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

  const defaultPage = currentPage >= 0 ? currentPage : 0;
  tabPageSelectEl.value = defaultPage;
  tabLabelInputEl.value = "";
  tabModalEl.classList.remove("hidden");
  tabLabelInputEl.focus();
}

function closeTabModal() {
  tabModalEl.classList.add("hidden");
}

// ===== イベント設定 =====

shelfNewNoteBtn.addEventListener("click", createAndOpenNote);
backToShelfBtn.addEventListener("click", showBookshelf);

exportJsonBtn.addEventListener("click", exportAllToJson);
importJsonBtn.addEventListener("click", () => {
  importJsonInputEl.value = "";
  importJsonInputEl.click();
});
importJsonInputEl.addEventListener("change", () => {
  const file = importJsonInputEl.files && importJsonInputEl.files[0];
  if (file) importAllFromJson(file);
});

importPdfBtn.addEventListener("click", () => {
  importPdfInputEl.value = "";
  importPdfInputEl.click();
});
importPdfInputEl.addEventListener("change", () => {
  const file = importPdfInputEl.files && importPdfInputEl.files[0];
  if (file) importPdfIntoActiveNote(file);
});

// 蛍光ペンボタン
markerModeBtn.addEventListener("click", () => {
  markerTool = markerTool === "draw" ? "none" : "draw";
  updateMarkerToolUI();
});

markerEraserBtn.addEventListener("click", () => {
  markerTool = markerTool === "erase" ? "none" : "erase";
  updateMarkerToolUI();
});

markerDots.forEach((dot) => {
  dot.addEventListener("click", () => {
    markerColor = dot.dataset.color;
    markerDots.forEach((d) => d.classList.toggle("selected", d === dot));
    if (markerTool !== "draw") {
      markerTool = "draw";
      updateMarkerToolUI();
    }
  });
});

viewModeEl.addEventListener("change", () => {
  viewMode = viewModeEl.value;
  localStorage.setItem(VIEW_MODE_KEY, viewMode);
  selectedCell = null;
  renderEditor();
});

window.addEventListener("resize", () => {
  if (editorViewEl.classList.contains("hidden")) return;
  if (viewMode !== "auto") return;
  if (isSingleModeActive() !== lastEffectiveSingle) {
    selectedCell = null;
    renderEditor();
  }
});

addStickyBtn.addEventListener("click", () => {
  const note = getActiveNote();
  if (!note) return;

  if (currentPage === -1) {
    currentPage = 0;
  }

  const { leftIndex } = getVisiblePageIndices();
  const countOnPage = note.stickies.filter((s) => s.pageIndex === leftIndex).length;
  const offset = (countOnPage % 5) * 18;
  const color = STICKY_COLORS[note.stickies.length % STICKY_COLORS.length];

  note.stickies.push({
    id: generateId(),
    pageIndex: leftIndex,
    x: 220 + offset,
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
  if (markerTool !== "none") return;
  if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
  if (e.target.closest(".sticky-note")) return;
  if (e.target.closest(".grid-cell")) return;
  if (e.target.closest(".pdf-remove-btn")) return;
  if (e.target.closest(".marker-line")) return;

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
  if (isBrowseMode && markerTool !== "none") {
    markerTool = "none";
    updateMarkerToolUI();
  }
  browseModeBtn.classList.toggle("active", isBrowseMode);
  browseModeBtn.textContent = `どこでもめくる：${isBrowseMode ? "ON" : "OFF"}`;
  browseOverlayEl.classList.toggle("hidden", !isBrowseMode);
});

browseLeftEl.addEventListener("click", goPrev);
browseRightEl.addEventListener("click", goNext);

nextPageBtn.addEventListener("click", goNext);
prevPageBtn.addEventListener("click", goPrev);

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
  });
});

paperStyleEl.addEventListener("change", () => {
  const note = getActiveNote();
  if (!note) return;
  note.style = paperStyleEl.value;
  selectedCell = null;
  touchUpdatedAt(note);
  saveNotes();
  renderEditor();
});

leftPageEl.addEventListener("input", () => {
  const note = getActiveNote();
  const { leftIndex } = getVisiblePageIndices();
  if (!note || leftIndex < 0) return;
  note.pages[leftIndex] = leftPageEl.value;
  touchUpdatedAt(note);
  updateCharCount();
  saveNotes();
});

rightPageEl.addEventListener("input", () => {
  const note = getActiveNote();
  const { rightIndex } = getVisiblePageIndices();
  if (!note || rightIndex < 0) return;
  note.pages[rightIndex] = rightPageEl.value;
  touchUpdatedAt(note);
  updateCharCount();
  saveNotes();
});

deleteNoteBtn.addEventListener("click", () => {
  const note = getActiveNote();
  if (note) deleteNoteById(note.id);
});

// 初期化（まずは本棚を表示）
loadNotes();
showBookshelf();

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