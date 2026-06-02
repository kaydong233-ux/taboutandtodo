/* ================================================================
   Quick Links Module — beside greeting in header
   - Max 8 links
   - Auto-fetch page title via fetch() proxy approach (best-effort)
   - Rename support: click label to rename
   - Right-click to show delete X
   - Drag to reorder
   - Drop URL from address bar to add
   - Storage: chrome.storage.local (ext) or localStorage (preview)
   ================================================================ */
'use strict';

/* ---- Storage ---- */
const QLStore = {
  async get() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        const r = await chrome.storage.local.get('quickLinks');
        return Array.isArray(r.quickLinks) ? r.quickLinks : [];
      }
    } catch {}
    try { return JSON.parse(localStorage.getItem('tabout_quicklinks') || '[]'); } catch { return []; }
  },
  async set(links) {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        await chrome.storage.local.set({ quickLinks: links });
        return;
      }
    } catch {}
    try { localStorage.setItem('tabout_quicklinks', JSON.stringify(links)); } catch {}
  }
};

const QL_MAX = 8;

/* ---- Favicon URL helper ---- */
function getFaviconUrl(url) {
  try {
    const u = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=32`;
  } catch { return ''; }
}

/* ---- Fallback initials from name or hostname ---- */
function getInitials(name, url) {
  const src = (name && name.trim()) ? name.trim() : (() => {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return '?'; }
  })();
  return src.slice(0, 2).toUpperCase();
}

/* ---- Try to fetch page title for a URL (best-effort, CORS permitting) ---- */
async function fetchPageTitle(url) {
  try {
    // Works in extension context (no CORS restrictions); silently fails in browser preview
    const resp = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(4000) });
    if (!resp.ok) return null;
    const html = await resp.text();
    const match = html.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
    if (match) return match[1].trim();
  } catch {}
  return null;
}

/* ---- Build one Quick Link element ---- */
function buildQLItem(link, allLinks) {
  const wrapper = document.createElement('div');
  wrapper.className = 'ql-item-wrap';
  wrapper.dataset.id = link.id;

  const anchor = document.createElement('a');
  anchor.className = 'ql-item';
  anchor.href = link.url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.title = link.name || link.url;

  const faviconUrl = getFaviconUrl(link.url);
  const initials   = getInitials(link.name, link.url);
  const displayName = link.name || (() => {
    try { return new URL(link.url).hostname.replace(/^www\./, ''); } catch { return link.url; }
  })();

  anchor.innerHTML = `
    <div class="ql-icon-wrap">
      <img class="ql-favicon" src="${faviconUrl}" alt=""
        onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
      <div class="ql-icon-fallback" style="display:none">${initials}</div>
    </div>
    <div class="ql-label" title="${displayName}">${displayName}</div>
  `;

  /* Delete button — shown on right-click */
  const delBtn = document.createElement('button');
  delBtn.className = 'ql-delete';
  delBtn.title = 'Remove';
  delBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="3" stroke="currentColor" width="8" height="8"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/></svg>`;

  wrapper.appendChild(anchor);
  wrapper.appendChild(delBtn);

  /* Right-click → toggle delete X */
  wrapper.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const isShowing = wrapper.classList.contains('show-delete');
    // Hide all others first
    document.querySelectorAll('.ql-item-wrap.show-delete').forEach(el => el.classList.remove('show-delete'));
    if (!isShowing) wrapper.classList.add('show-delete');
  });

  /* Delete */
  delBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    wrapper.style.transition = 'opacity 0.2s, transform 0.2s';
    wrapper.style.opacity = '0';
    wrapper.style.transform = 'scale(0.85)';
    setTimeout(async () => {
      wrapper.remove();
      const links = await QLStore.get();
      await QLStore.set(links.filter(l => l.id !== link.id));
      updateAddBtn();
    }, 200);
  });

  /* Double-click label → inline rename */
  const label = anchor.querySelector('.ql-label');
  label.addEventListener('dblclick', (e) => {
    e.preventDefault();
    startInlineRename(wrapper, link, label);
  });

  /* Drag to reorder */
  wrapper.draggable = true;
  wrapper.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', link.id);
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => wrapper.classList.add('ql-dragging'), 0);
  });
  wrapper.addEventListener('dragend', () => wrapper.classList.remove('ql-dragging'));
  wrapper.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
  wrapper.addEventListener('drop', async (e) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('text/plain');
    if (!draggedId || draggedId === link.id) return;
    const links = await QLStore.get();
    const fromIdx = links.findIndex(l => l.id === draggedId);
    const toIdx   = links.findIndex(l => l.id === link.id);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = links.splice(fromIdx, 1);
    links.splice(toIdx, 0, moved);
    await QLStore.set(links);
    renderQuickLinks();
  });

  return wrapper;
}

/* ---- Inline rename on double-click ---- */
function startInlineRename(wrapper, link, labelEl) {
  const currentName = labelEl.textContent;
  const input = document.createElement('input');
  input.type = 'text';
  input.value = currentName;
  input.className = 'ql-rename-input';
  input.maxLength = 12;
  labelEl.replaceWith(input);
  input.select();

  async function commitRename() {
    const newName = input.value.trim();
    const links = await QLStore.get();
    const item = links.find(l => l.id === link.id);
    if (item) {
      item.name = newName || '';
      await QLStore.set(links);
    }
    link.name = newName;
    const newLabel = document.createElement('div');
    newLabel.className = 'ql-label';
    const display = newName || (() => {
      try { return new URL(link.url).hostname.replace(/^www\./, ''); } catch { return link.url; }
    })();
    newLabel.textContent = display;
    newLabel.title = display;
    input.replaceWith(newLabel);
    // Re-attach dblclick handler
    newLabel.addEventListener('dblclick', (e) => {
      e.preventDefault();
      startInlineRename(wrapper, link, newLabel);
    });
  }

  input.addEventListener('blur', commitRename);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    if (e.key === 'Escape') { input.value = currentName; input.blur(); }
  });
}

/* ---- Update / render add button ---- */
function updateAddBtn() {
  const container = document.getElementById('quickLinksContainer');
  if (!container) return;
  const existing = container.querySelector('.ql-add-btn');
  if (existing) existing.remove();

  const count = container.querySelectorAll('.ql-item-wrap').length;
  if (count >= QL_MAX) return;

  const btn = document.createElement('button');
  btn.className = 'ql-add-btn';
  btn.title = 'Add shortcut (max 8)';
  btn.innerHTML = `<div class="ql-add-icon">+</div><div class="ql-add-lbl">Add</div>`;
  btn.addEventListener('click', showQLAddModal);
  container.appendChild(btn);
}

/* ---- Render all quick links ---- */
async function renderQuickLinks() {
  const container = document.getElementById('quickLinksContainer');
  if (!container) return;
  container.innerHTML = '';

  const links = await QLStore.get();
  for (const link of links) {
    container.appendChild(buildQLItem(link, links));
  }
  updateAddBtn();
}

/* ---- Add link modal (with optional auto-fetch title) ---- */
function showQLAddModal() {
  const overlay = document.createElement('div');
  overlay.className = 'ql-modal-overlay';
  overlay.innerHTML = `
    <div class="ql-modal">
      <div class="ql-modal-title">Add shortcut</div>
      <div class="ql-modal-field">
        <label>URL</label>
        <input class="ql-modal-input" id="qlInputUrl" type="url" placeholder="https://example.com" autocomplete="url" spellcheck="false">
      </div>
      <div class="ql-modal-field">
        <label>Name <span style="font-weight:400;text-transform:none;letter-spacing:0;font-size:10px;color:var(--muted)">(optional — auto-fetched if blank)</span></label>
        <input class="ql-modal-input" id="qlInputName" type="text" placeholder="Auto-fetched from page…" maxlength="14" autocomplete="off">
      </div>
      <div id="qlFetchStatus" style="font-size:11px;color:var(--muted);margin-bottom:4px;min-height:16px;"></div>
      <div class="ql-modal-actions">
        <button class="ql-modal-cancel" id="qlCancel">Cancel</button>
        <button class="ql-modal-confirm" id="qlConfirm" disabled>Add</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const urlInput    = overlay.querySelector('#qlInputUrl');
  const nameInput   = overlay.querySelector('#qlInputName');
  const confirmBtn  = overlay.querySelector('#qlConfirm');
  const cancelBtn   = overlay.querySelector('#qlCancel');
  const fetchStatus = overlay.querySelector('#qlFetchStatus');

  urlInput.focus();

  let fetchTimer = null;

  function normalizeUrl(val) {
    val = val.trim();
    if (!val) return '';
    if (!val.startsWith('http://') && !val.startsWith('https://')) val = 'https://' + val;
    return val;
  }

  function validateUrl(val) {
    try { new URL(val); return true; } catch { return false; }
  }

  urlInput.addEventListener('input', () => {
    const raw = urlInput.value.trim();
    const url = normalizeUrl(raw);
    const valid = raw.length > 0 && validateUrl(url);
    confirmBtn.disabled = !valid;

    // Auto-fetch title after 800ms of no typing (only if name field is empty)
    clearTimeout(fetchTimer);
    if (valid && !nameInput.value.trim()) {
      fetchStatus.textContent = 'Fetching page title…';
      fetchTimer = setTimeout(async () => {
        const title = await fetchPageTitle(url);
        if (title && !nameInput.value.trim()) {
          nameInput.placeholder = title;
          fetchStatus.textContent = `✓ Got: ${title.slice(0, 30)}`;
        } else if (!title) {
          fetchStatus.textContent = '';
          nameInput.placeholder = 'Auto-fetched from page…';
        }
      }, 800);
    } else if (!valid) {
      fetchStatus.textContent = '';
    }
  });

  async function doAdd() {
    const url = normalizeUrl(urlInput.value);
    if (!validateUrl(url)) return;

    // Name: manual > fetched placeholder > hostname
    let name = nameInput.value.trim();
    if (!name && nameInput.placeholder !== 'Auto-fetched from page…') {
      name = nameInput.placeholder; // the fetched title
    }

    const links = await QLStore.get();
    if (links.length >= QL_MAX) { overlay.remove(); return; }

    links.push({ id: Date.now().toString(), url, name });
    await QLStore.set(links);
    overlay.remove();
    renderQuickLinks();
  }

  confirmBtn.addEventListener('click', doAdd);
  cancelBtn.addEventListener('click', () => { clearTimeout(fetchTimer); overlay.remove(); });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) { clearTimeout(fetchTimer); overlay.remove(); } });
  urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (!confirmBtn.disabled) doAdd(); }
    if (e.key === 'Escape') { clearTimeout(fetchTimer); overlay.remove(); }
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (!confirmBtn.disabled) doAdd(); }
    if (e.key === 'Escape') { clearTimeout(fetchTimer); overlay.remove(); }
  });
}

/* ---- Drop a URL from address bar / bookmark bar onto the container ---- */
function initDrop() {
  const container = document.getElementById('quickLinksContainer');
  if (!container) return;

  container.addEventListener('dragover', (e) => {
    if (e.dataTransfer.types.includes('text/uri-list') || e.dataTransfer.types.includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'link';
    }
  });

  container.addEventListener('drop', async (e) => {
    // Only handle external drops (not internal reorder drops which have a ql item id)
    const internalId = e.dataTransfer.getData('text/plain');
    const links = await QLStore.get();
    // If internalId matches an existing link, it's a reorder — ignore here
    if (links.find(l => l.id === internalId)) return;

    const url = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (!url || !url.startsWith('http')) return;
    e.preventDefault();

    if (links.length >= QL_MAX) return;
    links.push({ id: Date.now().toString(), url, name: '' });
    await QLStore.set(links);
    renderQuickLinks();
  });
}

/* ---- Close all show-delete states when clicking outside ---- */
function initGlobalClickDismiss() {
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.ql-item-wrap')) {
      document.querySelectorAll('.ql-item-wrap.show-delete').forEach(el => el.classList.remove('show-delete'));
    }
  }, { passive: true });
}

/* ---- Init ---- */
function initQuickLinks() {
  renderQuickLinks();
  initDrop();
  initGlobalClickDismiss();
}

document.addEventListener('DOMContentLoaded', initQuickLinks);
