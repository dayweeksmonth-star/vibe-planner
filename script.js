const STORAGE_KEY = "summerStudyPlannerData";

const defaultData = {
  codeNotes: [],
  markdownNotes: [],
  memos: [],
  gallery: [],
  pomodoroCount: 0
};

let appData = loadData();
let selectedImageData = "";
let editingCodeNoteId = null;
let editingMarkdownNoteId = null;

let timer = {
  intervalId: null,
  isRunning: false,
  mode: "focus",
  totalSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  cycle: 1
};

const $ = (selector) => document.querySelector(selector);

const elements = {
  timerDisplay: $("#timerDisplay"),
  timerMode: $("#timerMode"),
  timerProgress: $("#timerProgress"),
  startPauseBtn: $("#startPauseBtn"),
  resetTimerBtn: $("#resetTimerBtn"),
  skipTimerBtn: $("#skipTimerBtn"),
  focusMinutes: $("#focusMinutes"),
  shortBreakMinutes: $("#shortBreakMinutes"),
  longBreakMinutes: $("#longBreakMinutes"),
  pomodoroCount: $("#pomodoroCount"),
  cycleCount: $("#cycleCount"),

  tabs: document.querySelectorAll(".tab"),
  codePanel: $("#codePanel"),
  markdownPanel: $("#markdownPanel"),

  codeTitle: $("#codeTitle"),
  codeLanguage: $("#codeLanguage"),
  codeContent: $("#codeContent"),
  saveCodeNoteBtn: $("#saveCodeNoteBtn"),
  clearCodeFormBtn: $("#clearCodeFormBtn"),
  codeNoteList: $("#codeNoteList"),

  markdownTitle: $("#markdownTitle"),
  markdownContent: $("#markdownContent"),
  markdownPreview: $("#markdownPreview"),
  saveMarkdownNoteBtn: $("#saveMarkdownNoteBtn"),
  clearMarkdownFormBtn: $("#clearMarkdownFormBtn"),
  markdownNoteList: $("#markdownNoteList"),

  memoInput: $("#memoInput"),
  addMemoBtn: $("#addMemoBtn"),
  memoList: $("#memoList"),

  imageTitle: $("#imageTitle"),
  imageInput: $("#imageInput"),
  saveImageBtn: $("#saveImageBtn"),
  clearImageBtn: $("#clearImageBtn"),
  imagePreview: $("#imagePreview"),
  galleryGrid: $("#galleryGrid"),

  imageModal: $("#imageModal"),
  modalBackdrop: $("#modalBackdrop"),
  modalCloseBtn: $("#modalCloseBtn"),
  modalImage: $("#modalImage"),
  modalTitle: $("#modalTitle")
};

document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
});

function initializeApp() {
  bindEvents();
  resetTimer(false);
  renderAll();
  updateMarkdownPreview();
}

function bindEvents() {
  elements.startPauseBtn.addEventListener("click", toggleTimer);
  elements.resetTimerBtn.addEventListener("click", () => resetTimer(true));
  elements.skipTimerBtn.addEventListener("click", moveToNextTimerMode);

  [elements.focusMinutes, elements.shortBreakMinutes, elements.longBreakMinutes].forEach((input) => {
    input.addEventListener("change", () => {
      sanitizeTimeInput(input);
      if (!timer.isRunning && timer.mode === "focus") {
        resetTimer(false);
      }
    });
  });

  elements.tabs.forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  elements.saveCodeNoteBtn.addEventListener("click", saveCodeNote);
  elements.clearCodeFormBtn.addEventListener("click", clearCodeForm);
  elements.saveMarkdownNoteBtn.addEventListener("click", saveMarkdownNote);
  elements.clearMarkdownFormBtn.addEventListener("click", clearMarkdownForm);
  elements.markdownContent.addEventListener("input", updateMarkdownPreview);

  elements.addMemoBtn.addEventListener("click", addMemo);
  elements.memoInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addMemo();
  });

  elements.imageInput.addEventListener("change", handleImageSelect);
  elements.saveImageBtn.addEventListener("click", saveImageToGallery);
  elements.clearImageBtn.addEventListener("click", clearImageSelection);

  elements.modalBackdrop.addEventListener("click", closeImageModal);
  elements.modalCloseBtn.addEventListener("click", closeImageModal);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeImageModal();
  });
}

function loadData() {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (!savedData) return structuredClone(defaultData);

    return {
      ...structuredClone(defaultData),
      ...JSON.parse(savedData)
    };
  } catch (error) {
    console.warn("저장된 데이터를 불러오지 못했습니다.", error);
    return structuredClone(defaultData);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (error) {
    alert("저장 공간이 부족할 수 있습니다. 이미지 개수를 줄이거나 작은 이미지를 사용해 주세요.");
    console.error(error);
  }
}

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatDate(date = new Date()) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function sanitizeTimeInput(input) {
  const min = Number(input.min) || 1;
  const max = Number(input.max) || 120;
  const value = Number(input.value);

  if (!Number.isFinite(value) || value < min) input.value = min;
  if (value > max) input.value = max;
}

function getModeMinutes(mode = timer.mode) {
  if (mode === "focus") return Number(elements.focusMinutes.value) || 25;
  if (mode === "shortBreak") return Number(elements.shortBreakMinutes.value) || 5;
  return Number(elements.longBreakMinutes.value) || 15;
}

function getModeLabel(mode = timer.mode) {
  if (mode === "focus") return "집중 중";
  if (mode === "shortBreak") return "짧은 휴식";
  return "긴 휴식";
}

function toggleTimer() {
  if (timer.isRunning) {
    pauseTimer();
    return;
  }

  startTimer();
}

function startTimer() {
  if (timer.isRunning) return;

  timer.isRunning = true;
  elements.startPauseBtn.textContent = "일시정지";

  timer.intervalId = setInterval(() => {
    timer.remainingSeconds -= 1;
    updateTimerView();

    if (timer.remainingSeconds <= 0) {
      moveToNextTimerMode();
    }
  }, 1000);
}

function pauseTimer() {
  clearInterval(timer.intervalId);
  timer.intervalId = null;
  timer.isRunning = false;
  elements.startPauseBtn.textContent = "다시 시작";
}

function resetTimer(forceFocusMode = true) {
  pauseTimer();
  if (forceFocusMode) {
    timer.mode = "focus";
  }
  timer.totalSeconds = getModeMinutes(timer.mode) * 60;
  timer.remainingSeconds = timer.totalSeconds;
  elements.startPauseBtn.textContent = "시작";
  updateTimerView();
}

function moveToNextTimerMode() {
  pauseTimer();

  if (timer.mode === "focus") {
    appData.pomodoroCount += 1;
    timer.cycle = Math.floor(appData.pomodoroCount / 4) + 1;
    timer.mode = appData.pomodoroCount % 4 === 0 ? "longBreak" : "shortBreak";
  } else {
    timer.mode = "focus";
  }

  saveData();
  timer.totalSeconds = getModeMinutes(timer.mode) * 60;
  timer.remainingSeconds = timer.totalSeconds;
  updateTimerView();
  renderPomodoroStats();
}

function updateTimerView() {
  const minutes = Math.floor(timer.remainingSeconds / 60).toString().padStart(2, "0");
  const seconds = (timer.remainingSeconds % 60).toString().padStart(2, "0");
  const progress = timer.totalSeconds > 0
    ? ((timer.totalSeconds - timer.remainingSeconds) / timer.totalSeconds) * 100
    : 0;

  elements.timerDisplay.textContent = `${minutes}:${seconds}`;
  elements.timerMode.textContent = getModeLabel(timer.mode);
  elements.timerProgress.style.width = `${Math.max(0, Math.min(progress, 100))}%`;
  renderPomodoroStats();
}

function renderPomodoroStats() {
  elements.pomodoroCount.textContent = appData.pomodoroCount;
  elements.cycleCount.textContent = timer.cycle;
}

function switchTab(tabName) {
  elements.tabs.forEach((tab) => {
    const isActive = tab.dataset.tab === tabName;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  elements.codePanel.classList.toggle("active", tabName === "code");
  elements.markdownPanel.classList.toggle("active", tabName === "markdown");
}

function saveCodeNote() {
  const title = elements.codeTitle.value.trim();
  const language = elements.codeLanguage.value;
  const content = elements.codeContent.value.trim();

  if (!title || !content) {
    alert("코드 노트의 제목과 내용을 입력해 주세요.");
    return;
  }

  if (editingCodeNoteId) {
    appData.codeNotes = appData.codeNotes.map((note) => {
      if (note.id !== editingCodeNoteId) return note;
      return { ...note, title, language, content, updatedAt: formatDate() };
    });
  } else {
    appData.codeNotes.unshift({
      id: createId(),
      title,
      language,
      content,
      createdAt: formatDate(),
      updatedAt: ""
    });
  }

  saveData();
  clearCodeForm();
  renderCodeNotes();
}

function clearCodeForm() {
  editingCodeNoteId = null;
  elements.codeTitle.value = "";
  elements.codeLanguage.value = "HTML";
  elements.codeContent.value = "";
  elements.saveCodeNoteBtn.textContent = "코드 노트 저장";
}

function loadCodeNote(id) {
  const note = appData.codeNotes.find((item) => item.id === id);
  if (!note) return;

  editingCodeNoteId = id;
  elements.codeTitle.value = note.title;
  elements.codeLanguage.value = note.language;
  elements.codeContent.value = note.content;
  elements.saveCodeNoteBtn.textContent = "코드 노트 수정 저장";
  switchTab("code");
}

function deleteCodeNote(id) {
  if (!confirm("이 코드 노트를 삭제할까요?")) return;
  appData.codeNotes = appData.codeNotes.filter((note) => note.id !== id);
  if (editingCodeNoteId === id) clearCodeForm();
  saveData();
  renderCodeNotes();
}

function renderCodeNotes() {
  if (!appData.codeNotes.length) {
    elements.codeNoteList.innerHTML = `<div class="empty-state">아직 저장된 코드 노트가 없습니다.</div>`;
    return;
  }

  elements.codeNoteList.innerHTML = appData.codeNotes.map((note) => `
    <article class="note-item">
      <div class="note-meta">
        <div>
          <h4>${escapeHtml(note.title)}</h4>
          <p>${escapeHtml(note.language)} · ${escapeHtml(note.updatedAt || note.createdAt)}</p>
        </div>
      </div>
      <p class="note-snippet">${escapeHtml(note.content)}</p>
      <div class="note-actions">
        <button class="small-btn" data-action="load-code" data-id="${note.id}">불러오기</button>
        <button class="small-btn danger" data-action="delete-code" data-id="${note.id}">삭제</button>
      </div>
    </article>
  `).join("");

  elements.codeNoteList.querySelectorAll("[data-action='load-code']").forEach((button) => {
    button.addEventListener("click", () => loadCodeNote(button.dataset.id));
  });

  elements.codeNoteList.querySelectorAll("[data-action='delete-code']").forEach((button) => {
    button.addEventListener("click", () => deleteCodeNote(button.dataset.id));
  });
}

function saveMarkdownNote() {
  const title = elements.markdownTitle.value.trim();
  const content = elements.markdownContent.value.trim();

  if (!title || !content) {
    alert("마크다운 노트의 제목과 내용을 입력해 주세요.");
    return;
  }

  if (editingMarkdownNoteId) {
    appData.markdownNotes = appData.markdownNotes.map((note) => {
      if (note.id !== editingMarkdownNoteId) return note;
      return { ...note, title, content, updatedAt: formatDate() };
    });
  } else {
    appData.markdownNotes.unshift({
      id: createId(),
      title,
      content,
      createdAt: formatDate(),
      updatedAt: ""
    });
  }

  saveData();
  clearMarkdownForm();
  renderMarkdownNotes();
}

function clearMarkdownForm() {
  editingMarkdownNoteId = null;
  elements.markdownTitle.value = "";
  elements.markdownContent.value = "";
  elements.saveMarkdownNoteBtn.textContent = "마크다운 노트 저장";
  updateMarkdownPreview();
}

function loadMarkdownNote(id) {
  const note = appData.markdownNotes.find((item) => item.id === id);
  if (!note) return;

  editingMarkdownNoteId = id;
  elements.markdownTitle.value = note.title;
  elements.markdownContent.value = note.content;
  elements.saveMarkdownNoteBtn.textContent = "마크다운 노트 수정 저장";
  updateMarkdownPreview();
  switchTab("markdown");
}

function deleteMarkdownNote(id) {
  if (!confirm("이 마크다운 노트를 삭제할까요?")) return;
  appData.markdownNotes = appData.markdownNotes.filter((note) => note.id !== id);
  if (editingMarkdownNoteId === id) clearMarkdownForm();
  saveData();
  renderMarkdownNotes();
}

function renderMarkdownNotes() {
  if (!appData.markdownNotes.length) {
    elements.markdownNoteList.innerHTML = `<div class="empty-state">아직 저장된 마크다운 노트가 없습니다.</div>`;
    return;
  }

  elements.markdownNoteList.innerHTML = appData.markdownNotes.map((note) => `
    <article class="note-item">
      <div class="note-meta">
        <div>
          <h4>${escapeHtml(note.title)}</h4>
          <p>${escapeHtml(note.updatedAt || note.createdAt)}</p>
        </div>
      </div>
      <p class="note-snippet">${escapeHtml(note.content)}</p>
      <div class="note-actions">
        <button class="small-btn" data-action="load-markdown" data-id="${note.id}">불러오기</button>
        <button class="small-btn danger" data-action="delete-markdown" data-id="${note.id}">삭제</button>
      </div>
    </article>
  `).join("");

  elements.markdownNoteList.querySelectorAll("[data-action='load-markdown']").forEach((button) => {
    button.addEventListener("click", () => loadMarkdownNote(button.dataset.id));
  });

  elements.markdownNoteList.querySelectorAll("[data-action='delete-markdown']").forEach((button) => {
    button.addEventListener("click", () => deleteMarkdownNote(button.dataset.id));
  });
}

function updateMarkdownPreview() {
  const markdown = elements.markdownContent.value.trim();
  if (!markdown) {
    elements.markdownPreview.innerHTML = "마크다운을 입력하면 여기에 미리보기가 표시됩니다.";
    return;
  }

  elements.markdownPreview.innerHTML = parseMarkdown(markdown);
}

function parseMarkdown(markdown) {
  const codeBlocks = [];
  let safeText = escapeHtml(markdown);

  safeText = safeText.replace(/```([\s\S]*?)```/g, (_, code) => {
    const index = codeBlocks.length;
    codeBlocks.push(`<pre><code>${code.trim()}</code></pre>`);
    return `%%CODE_BLOCK_${index}%%`;
  });

  safeText = safeText
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2>$1</h2>")
    .replace(/^# (.*$)/gim, "<h1>$1</h1>")
    .replace(/^> (.*$)/gim, "<blockquote>$1</blockquote>")
    .replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/gim, "<em>$1</em>")
    .replace(/`([^`]+)`/gim, "<code>$1</code>")
    .replace(/^- (.*$)/gim, "<li>$1</li>")
    .replace(/\n/g, "<br>");

  safeText = safeText.replace(/(<li>.*?<\/li>)/gims, "<ul>$1</ul>");

  codeBlocks.forEach((block, index) => {
    safeText = safeText.replace(`%%CODE_BLOCK_${index}%%`, block);
  });

  return safeText;
}

function addMemo() {
  const text = elements.memoInput.value.trim();
  if (!text) return;

  appData.memos.unshift({
    id: createId(),
    text,
    done: false,
    createdAt: formatDate()
  });

  elements.memoInput.value = "";
  saveData();
  renderMemos();
}

function toggleMemo(id) {
  appData.memos = appData.memos.map((memo) => {
    if (memo.id !== id) return memo;
    return { ...memo, done: !memo.done };
  });

  saveData();
  renderMemos();
}

function deleteMemo(id) {
  appData.memos = appData.memos.filter((memo) => memo.id !== id);
  saveData();
  renderMemos();
}

function renderMemos() {
  if (!appData.memos.length) {
    elements.memoList.innerHTML = `<li class="empty-state">오늘의 메모를 추가해 보세요.</li>`;
    return;
  }

  elements.memoList.innerHTML = appData.memos.map((memo) => `
    <li class="memo-item">
      <input type="checkbox" ${memo.done ? "checked" : ""} aria-label="메모 완료 체크" data-action="toggle-memo" data-id="${memo.id}" />
      <span class="memo-text ${memo.done ? "done" : ""}">${escapeHtml(memo.text)}</span>
      <button class="small-btn danger" data-action="delete-memo" data-id="${memo.id}">삭제</button>
    </li>
  `).join("");

  elements.memoList.querySelectorAll("[data-action='toggle-memo']").forEach((checkbox) => {
    checkbox.addEventListener("change", () => toggleMemo(checkbox.dataset.id));
  });

  elements.memoList.querySelectorAll("[data-action='delete-memo']").forEach((button) => {
    button.addEventListener("click", () => deleteMemo(button.dataset.id));
  });
}

function handleImageSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("이미지 파일만 첨부할 수 있습니다.");
    clearImageSelection();
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    selectedImageData = reader.result;
    elements.imagePreview.classList.remove("empty");
    elements.imagePreview.innerHTML = `<img src="${selectedImageData}" alt="선택한 이미지 미리보기" />`;
  };
  reader.readAsDataURL(file);
}

function saveImageToGallery() {
  const title = elements.imageTitle.value.trim() || "제목 없는 이미지";

  if (!selectedImageData) {
    alert("먼저 이미지를 선택해 주세요.");
    return;
  }

  appData.gallery.unshift({
    id: createId(),
    title,
    image: selectedImageData,
    createdAt: formatDate()
  });

  saveData();
  clearImageSelection();
  renderGallery();
}

function clearImageSelection() {
  selectedImageData = "";
  elements.imageTitle.value = "";
  elements.imageInput.value = "";
  elements.imagePreview.classList.add("empty");
  elements.imagePreview.innerHTML = "선택한 이미지가 여기에 표시됩니다.";
}

function deleteGalleryImage(id) {
  if (!confirm("이 이미지를 삭제할까요?")) return;
  appData.gallery = appData.gallery.filter((item) => item.id !== id);
  saveData();
  renderGallery();
}

function openImageModal(id) {
  const item = appData.gallery.find((image) => image.id === id);
  if (!item) return;

  elements.modalImage.src = item.image;
  elements.modalImage.alt = item.title;
  elements.modalTitle.textContent = item.title;
  elements.imageModal.classList.add("show");
  elements.imageModal.setAttribute("aria-hidden", "false");
}

function closeImageModal() {
  elements.imageModal.classList.remove("show");
  elements.imageModal.setAttribute("aria-hidden", "true");
  elements.modalImage.src = "";
}

function renderGallery() {
  if (!appData.gallery.length) {
    elements.galleryGrid.innerHTML = `<div class="empty-state">학습 자료 이미지를 첨부해 보세요.</div>`;
    return;
  }

  elements.galleryGrid.innerHTML = appData.gallery.map((item) => `
    <article class="gallery-item">
      <img src="${item.image}" alt="${escapeHtml(item.title)}" data-action="open-image" data-id="${item.id}" />
      <h4>${escapeHtml(item.title)}</h4>
      <div class="gallery-actions">
        <button class="small-btn" data-action="open-image" data-id="${item.id}">보기</button>
        <button class="small-btn danger" data-action="delete-image" data-id="${item.id}">삭제</button>
      </div>
    </article>
  `).join("");

  elements.galleryGrid.querySelectorAll("[data-action='open-image']").forEach((button) => {
    button.addEventListener("click", () => openImageModal(button.dataset.id));
  });

  elements.galleryGrid.querySelectorAll("[data-action='delete-image']").forEach((button) => {
    button.addEventListener("click", () => deleteGalleryImage(button.dataset.id));
  });
}

function renderAll() {
  renderPomodoroStats();
  renderCodeNotes();
  renderMarkdownNotes();
  renderMemos();
  renderGallery();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
