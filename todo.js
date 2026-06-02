/* ================================================================
   To-Do List Module — Morandi Style
   Clean tags (no ruled lines), two-line support
   Storage: chrome.storage.local (ext) or localStorage (preview)
   ================================================================ */
'use strict';

/* ---- Storage ---- */
const TodoStore = {
  async get() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        const r = await chrome.storage.local.get('todos');
        return Array.isArray(r.todos) ? r.todos : [];
      }
    } catch {}
    try { return JSON.parse(localStorage.getItem('tabout_todos') || '[]'); } catch { return []; }
  },
  async set(todos) {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        await chrome.storage.local.set({ todos });
        return;
      }
    } catch {}
    try { localStorage.setItem('tabout_todos', JSON.stringify(todos)); } catch {}
  }
};

/* ---- Morandi color palette ---- */
const MORANDI_COLORS = [
  { name: 'dusty-blue', color: '#829baf', bg: 'rgba(130,155,175,0.10)' },
  { name: 'sage',       color: '#8fa88b', bg: 'rgba(143,168,139,0.10)' },
  { name: 'blush',      color: '#c8a8a0', bg: 'rgba(200,168,160,0.10)' },
  { name: 'ochre',      color: '#bfaa7a', bg: 'rgba(191,170,122,0.10)' },
  { name: 'mauve',      color: '#a897ab', bg: 'rgba(168,151,171,0.10)' },
  { name: 'clay',       color: '#c09870', bg: 'rgba(192,152,112,0.10)' },
  { name: 'slate',      color: '#8899a8', bg: 'rgba(136,153,168,0.10)' },
  { name: 'rose-gray',  color: '#b59898', bg: 'rgba(181,152,152,0.10)' },
];

/* ---- Pick next unused color ---- */
function pickColor(existingTodos) {
  const usedNames = existingTodos.map(t => t.colorName).filter(Boolean);
  for (const c of MORANDI_COLORS) {
    if (!usedNames.includes(c.name)) return c;
  }
  // All used — cycle by total count
  return MORANDI_COLORS[existingTodos.length % MORANDI_COLORS.length];
}

/* ---- Format timestamp ---- */
function formatTagTime(isoStr) {
  const d = new Date(isoStr);
  const wd = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];
  const m  = d.getMonth() + 1;
  const dd = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${wd} ${m}/${dd}  ${hh}:${mm}`;
}

/* ---- Purge todos older than 7 days ---- */
async function purgeOldTodos() {
  const todos = await TodoStore.get();
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const fresh = todos.filter(t => new Date(t.createdAt).getTime() > cutoff);
  if (fresh.length !== todos.length) await TodoStore.set(fresh);
  return fresh;
}

/* ---- Build single tag element ---- */
function buildTagEl(todo) {
  const color = MORANDI_COLORS.find(c => c.name === todo.colorName) || MORANDI_COLORS[0];

  const div = document.createElement('div');
  div.className = 'todo-tag' + (todo.completed ? ' completed' : '');
  div.dataset.id = todo.id;
  div.style.setProperty('--tag-color', color.color);
  div.style.setProperty('--tag-color-bg', color.bg);

  div.innerHTML = `
    <input type="checkbox" class="todo-tag-check" ${todo.completed ? 'checked' : ''} title="Mark complete">
    <textarea class="todo-tag-text" maxlength="60" placeholder="Write a task...">${escapeHtml(todo.text || '')}</textarea>
    <div class="todo-tag-time">${formatTagTime(todo.createdAt)}</div>
    <button class="todo-tag-delete" title="Delete task">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/>
      </svg>
    </button>
  `;

  const ta = div.querySelector('.todo-tag-text');

  /* Auto-resize textarea to content */
  function resizeTA() {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 80) + 'px';
  }
  ta.addEventListener('input', resizeTA);
  requestAnimationFrame(resizeTA);

  /* Save text on blur */
  ta.addEventListener('blur', async () => {
    const todos = await TodoStore.get();
    const item = todos.find(t => t.id === todo.id);
    if (item && item.text !== ta.value) {
      item.text = ta.value;
      await TodoStore.set(todos);
    }
  });

  /* Checkbox: strikethrough, then animate out to archive */
  const cb = div.querySelector('.todo-tag-check');
  cb.addEventListener('change', async () => {
    const todos = await TodoStore.get();
    const item = todos.find(t => t.id === todo.id);
    if (item) {
      item.completed = cb.checked;
      item.completedAt = cb.checked ? new Date().toISOString() : null;
      await TodoStore.set(todos);
    }
    if (cb.checked) {
      div.classList.add('completed');
      // Brief pause so user sees the strikethrough, then fade out
      setTimeout(() => {
        div.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
        div.style.opacity = '0';
        div.style.transform = 'scale(0.88) translateY(-4px)';
        setTimeout(async () => {
          div.remove();
          await updateFolderBadge();
          updateEmptyHint();
        }, 350);
      }, 850);
    } else {
      div.classList.remove('completed');
    }
  });

  /* Delete button */
  div.querySelector('.todo-tag-delete').addEventListener('click', async () => {
    div.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    div.style.opacity = '0';
    div.style.transform = 'scale(0.9)';
    setTimeout(async () => {
      div.remove();
      const todos = await TodoStore.get();
      await TodoStore.set(todos.filter(t => t.id !== todo.id));
      await updateFolderBadge();
      updateEmptyHint();
    }, 200);
  });

  return div;
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ---- Update folder badge count ---- */
async function updateFolderBadge() {
  const todos = await TodoStore.get();
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const count = todos.filter(t => t.completed && new Date(t.createdAt).getTime() > cutoff).length;
  const badge = document.getElementById('todoFolderBadge');
  if (badge) {
    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
  }
}

/* ---- Update empty hint visibility ---- */
function updateEmptyHint() {
  const grid = document.getElementById('todoTagsGrid');
  const hint = document.getElementById('todoEmptyHint');
  if (!grid || !hint) return;
  hint.style.display = grid.querySelector('.todo-tag') ? 'none' : 'block';
}

/* ---- Render all active (non-completed) todos ---- */
async function renderTodos() {
  const grid = document.getElementById('todoTagsGrid');
  if (!grid) return;

  // Remove existing tag elements but keep the empty hint
  grid.querySelectorAll('.todo-tag').forEach(el => el.remove());

  const todos = await purgeOldTodos();
  const active = todos.filter(t => !t.completed);
  const hint = document.getElementById('todoEmptyHint');

  for (const todo of active) {
    grid.insertBefore(buildTagEl(todo), hint);
  }

  await updateFolderBadge();
  updateEmptyHint();
}

/* ---- Add new todo ---- */
async function addTodo(text) {
  if (!text.trim()) return;
  const todos = await TodoStore.get();
  const color = pickColor(todos);

  const newTodo = {
    id: Date.now().toString(),
    text: text.trim().slice(0, 60),
    createdAt: new Date().toISOString(),
    completed: false,
    completedAt: null,
    colorName: color.name,
  };

  todos.push(newTodo);
  await TodoStore.set(todos);

  const grid = document.getElementById('todoTagsGrid');
  const hint = document.getElementById('todoEmptyHint');
  if (grid) {
    const el = buildTagEl(newTodo);
    grid.insertBefore(el, hint);
    // Focus textarea after animation frame
    requestAnimationFrame(() => {
      const ta = el.querySelector('.todo-tag-text');
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    });
  }

  await updateFolderBadge();
  updateEmptyHint();
}

/* ---- Show add-task modal ---- */
function showTodoAddModal() {
  // Prevent duplicate modals
  if (document.querySelector('.todo-add-modal-overlay')) return;

  const overlay = document.createElement('div');
  overlay.className = 'todo-add-modal-overlay';
  overlay.innerHTML = `
    <div class="todo-add-modal">
      <div class="todo-add-modal-title">Add a task</div>
      <textarea class="todo-add-input" id="todoAddInput" placeholder="Describe your task…" maxlength="60"></textarea>
      <div class="todo-add-char-count" id="todoAddCharCount">0 / 60</div>
      <div class="todo-add-actions">
        <button class="todo-add-cancel" id="todoAddCancel">Cancel</button>
        <button class="todo-add-confirm" id="todoAddConfirm" disabled>Add</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const input   = overlay.querySelector('#todoAddInput');
  const counter = overlay.querySelector('#todoAddCharCount');
  const confirm = overlay.querySelector('#todoAddConfirm');

  input.focus();

  input.addEventListener('input', () => {
    const len = input.value.length;
    counter.textContent = `${len} / 60`;
    counter.classList.toggle('over', len >= 60);
    confirm.disabled = input.value.trim().length === 0;
  });

  async function doAdd() {
    const text = input.value.trim();
    if (!text) return;
    overlay.remove();
    await addTodo(text);
  }

  confirm.addEventListener('click', doAdd);
  overlay.querySelector('#todoAddCancel').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doAdd(); }
    if (e.key === 'Escape') overlay.remove();
  });
}

/* ---- Show history folder modal ---- */
async function showHistoryModal() {
  if (document.querySelector('.todo-modal-overlay')) return;

  const todos = await TodoStore.get();
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const historical = todos
    .filter(t => t.completed && new Date(t.createdAt).getTime() > cutoff)
    .sort((a, b) => new Date(b.completedAt || b.createdAt) - new Date(a.completedAt || a.createdAt));

  /* Group by calendar day */
  const byDay = {};
  for (const t of historical) {
    const d = new Date(t.completedAt || t.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if (!byDay[key]) {
      const wd = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];
      byDay[key] = { label: `${wd} ${d.toLocaleString('en', {month:'short'})} ${d.getDate()}`, items: [] };
    }
    byDay[key].items.push(t);
  }

  let daysHtml = '';
  for (const key of Object.keys(byDay).sort().reverse()) {
    const day = byDay[key];
    const itemsHtml = day.items.map(t => {
      const c = MORANDI_COLORS.find(mc => mc.name === t.colorName) || MORANDI_COLORS[0];
      return `<div class="todo-modal-item">
        <div class="todo-modal-item-dot" style="background:${c.color}"></div>
        <span>${escapeHtml(t.text || '(empty)')}</span>
      </div>`;
    }).join('');
    daysHtml += `<div class="todo-modal-day">
      <div class="todo-modal-day-label">${day.label}</div>
      ${itemsHtml}
    </div>`;
  }

  const overlay = document.createElement('div');
  overlay.className = 'todo-modal-overlay';
  overlay.innerHTML = `
    <div class="todo-modal">
      <div class="todo-modal-header">
        <div class="todo-modal-title">Completed (last 7 days)</div>
        <button class="todo-modal-close" id="todoModalClose">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <div class="todo-modal-body">${daysHtml || '<div class="todo-modal-empty">No completed tasks in the last 7 days</div>'}</div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector('#todoModalClose').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
}

/* ---- Init ---- */
function initTodo() {
  document.getElementById('todoAddBtn')?.addEventListener('click', showTodoAddModal);
  document.getElementById('todoFolderBtn')?.addEventListener('click', showHistoryModal);

  /* Ctrl/Cmd+T shortcut — only fires if no modal is open */
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 't' && !e.shiftKey) {
      // Only intercept if no other modal is currently open
      if (!document.querySelector('.todo-add-modal-overlay, .ql-modal-overlay, .todo-modal-overlay')) {
        e.preventDefault();
        showTodoAddModal();
      }
    }
  });

  renderTodos();
}

document.addEventListener('DOMContentLoaded', initTodo);
