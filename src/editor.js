// editor.js — editor por bloques, enlazado al documento Yjs.

import {
  ELEMENTS, ELEMENT_ORDER, nextTypeAfter, cycleType, autoDetect,
} from './screenplay.js';
import { ydoc, blocks, makeBlock } from './collab.js';
import { openMenu, closeMenu } from './contextmenu.js';

let editorEl = null;
let awareness = null;
let activeId = null;

export function initEditor(el) {
  editorEl = el;
  blocks.observeDeep((events, txn) => reconcile(txn && txn.origin));
  editorEl.addEventListener('input', onInput);
  editorEl.addEventListener('keydown', onKeydown);
  editorEl.addEventListener('focusin', onFocusChange);
  document.addEventListener('selectionchange', onFocusChange);
  fullRender();
}

// ---------- utilidades de modelo ----------
function arr() { return blocks.toArray(); }
function indexOfBlock(id) { return arr().findIndex((m) => m.get('id') === id); }
function getBlockMap(id) { return arr().find((m) => m.get('id') === id); }
function isFirst(id) { return indexOfBlock(id) === 0; }
function blockElById(id) { return editorEl.querySelector(`:scope > [data-id="${CSS.escape(id)}"]`); }

// ---------- render / reconciliación ----------
export function fullRender() { reconcile('init'); }

function createBlockEl(m) {
  const el = document.createElement('div');
  el.className = 'block';
  el.dataset.id = m.get('id');
  el.contentEditable = 'true';
  return el;
}

function reconcile(origin) {
  if (!editorEl) return;
  const desired = arr();
  const ids = new Set(desired.map((m) => m.get('id')));

  for (const child of [...editorEl.children]) {
    if (!ids.has(child.dataset.id)) child.remove();
  }

  let prev = null;
  for (const m of desired) {
    const id = m.get('id');
    let el = blockElById(id) || createBlockEl(m);

    if (prev) { if (prev.nextSibling !== el) prev.after(el); }
    else if (editorEl.firstChild !== el) { editorEl.prepend(el); }

    const type = m.get('type');
    if (el.dataset.type !== type) {
      el.dataset.type = type;
      el.dataset.typeLabel = ELEMENTS[type].label;
      el.dataset.placeholder = ELEMENTS[type].placeholder;
    }

    // El texto del bloque enfocado no se toca en ediciones locales (evita
    // mover el cursor). Las ediciones remotas sí se reflejan preservando caret.
    if (origin !== 'local') {
      const str = m.get('text').toString();
      if (el.textContent !== str) {
        const focused = document.activeElement === el;
        const caret = focused ? getCaret(el) : null;
        el.textContent = str;
        if (focused) setCaret(el, Math.min(caret, str.length));
      }
    }
    prev = el;
  }
  renderPresence();
}

// ---------- entrada de texto ----------
function onInput(e) {
  const el = e.target.closest('.block');
  if (!el) return;
  const m = getBlockMap(el.dataset.id);
  if (!m) return;
  applyTextDiff(m.get('text'), el.textContent);

  const det = autoDetect(el.textContent, m.get('type'));
  if (det !== m.get('type')) ydoc.transact(() => m.set('type', det), 'local');

  closeMenu();
}

function applyTextDiff(yText, newStr) {
  const oldStr = yText.toString();
  if (oldStr === newStr) return;
  let start = 0;
  const min = Math.min(oldStr.length, newStr.length);
  while (start < min && oldStr[start] === newStr[start]) start++;
  let eo = oldStr.length, en = newStr.length;
  while (eo > start && en > start && oldStr[eo - 1] === newStr[en - 1]) { eo--; en--; }
  ydoc.transact(() => {
    if (eo - start > 0) yText.delete(start, eo - start);
    const ins = newStr.slice(start, en);
    if (ins) yText.insert(start, ins);
  }, 'local');
}

// ---------- teclado ----------
function onKeydown(e) {
  const el = e.target.closest('.block');
  if (!el) return;
  const m = getBlockMap(el.dataset.id);
  if (!m) return;
  const type = m.get('type');

  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEnter(el, m); }
  else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); insertNewline(el, m); }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const nt = e.shiftKey ? cyclePrev(type) : cycleType(type);
    ydoc.transact(() => m.set('type', nt), 'local');
  } else if (e.key === 'Backspace') {
    if (getCaret(el) === 0 && getSelLen() === 0 && !isFirst(m.get('id'))) {
      e.preventDefault();
      mergePrev(m);
    }
  } else if (e.key === '/' && el.textContent === '') {
    e.preventDefault();
    openMenuFor(el, m);
  } else if (e.key === 'ArrowUp' && getCaret(el) === 0) {
    moveFocus(m, -1, e);
  } else if (e.key === 'ArrowDown' && getCaret(el) === el.textContent.length) {
    moveFocus(m, +1, e);
  }
}

function cyclePrev(type) {
  const cyc = ['action', 'character', 'dialogue', 'parenthetical', 'scene_heading', 'transition'];
  const i = cyc.indexOf(type);
  return cyc[(i - 1 + cyc.length) % cyc.length];
}

function handleEnter(el, m) {
  const yt = m.get('text');
  const off = getCaret(el);
  const full = yt.toString();
  const before = full.slice(0, off);
  const after = full.slice(off);
  const idx = indexOfBlock(m.get('id'));
  let newId = null;

  ydoc.transact(() => {
    if (after.length) yt.delete(off, after.length);
    const nb = makeBlock(nextTypeAfter(m.get('type')), after);
    newId = nb.get('id');
    blocks.insert(idx + 1, [nb]);
  }, 'local');

  el.textContent = before;
  const nbEl = blockElById(newId);
  if (nbEl) {
    nbEl.textContent = after;
    nbEl.focus();
    setCaret(nbEl, 0);
    openMenuFor(nbEl, getBlockMap(newId));
  }
}

function insertNewline(el, m) {
  const yt = m.get('text');
  const off = getCaret(el);
  ydoc.transact(() => yt.insert(off, '\n'), 'local');
  el.textContent = yt.toString();
  setCaret(el, off + 1);
}

function mergePrev(m) {
  const idx = indexOfBlock(m.get('id'));
  if (idx <= 0) return;
  const prevM = blocks.get(idx - 1);
  const prevYt = prevM.get('text');
  const prevLen = prevYt.toString().length;
  const curText = m.get('text').toString();

  ydoc.transact(() => {
    if (curText.length) prevYt.insert(prevLen, curText);
    blocks.delete(idx, 1);
  }, 'local');

  const prevEl = blockElById(prevM.get('id'));
  if (prevEl) {
    prevEl.textContent = prevYt.toString();
    prevEl.focus();
    setCaret(prevEl, prevLen);
  }
}

function moveFocus(m, dir, e) {
  const idx = indexOfBlock(m.get('id'));
  const t = idx + dir;
  if (t < 0 || t >= blocks.length) return;
  e.preventDefault();
  const tm = blocks.get(t);
  const el = blockElById(tm.get('id'));
  if (el) { el.focus(); setCaret(el, dir < 0 ? el.textContent.length : 0); }
}

function openMenuFor(el, m) {
  openMenu(el, {
    current: m.get('type'),
    navWhile: () => el.textContent === '',
    onPick: (type) => {
      ydoc.transact(() => m.set('type', type), 'local');
      el.focus();
      setCaret(el, el.textContent.length);
    },
  });
}

// ---------- caret ----------
function getCaret(el) {
  const sel = window.getSelection();
  if (!sel.rangeCount) return el.textContent.length;
  const range = sel.getRangeAt(0);
  const pre = range.cloneRange();
  pre.selectNodeContents(el);
  pre.setEnd(range.endContainer, range.endOffset);
  return pre.toString().length;
}
function getSelLen() {
  const sel = window.getSelection();
  return sel.rangeCount ? sel.getRangeAt(0).toString().length : 0;
}
function setCaret(el, offset) {
  const sel = window.getSelection();
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  let node = walker.nextNode();
  let remaining = offset;
  if (!node) { range.selectNodeContents(el); range.collapse(true); }
  else {
    while (node) {
      const len = node.textContent.length;
      if (remaining <= len) { range.setStart(node, remaining); break; }
      remaining -= len;
      const nxt = walker.nextNode();
      if (!nxt) { range.setStart(node, len); break; }
      node = nxt;
    }
    range.collapse(true);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

// ---------- foco / presencia ----------
function onFocusChange() {
  const a = document.activeElement;
  const el = a && a.classList && a.classList.contains('block') ? a : null;
  const id = el ? el.dataset.id : null;
  if (id !== activeId) {
    if (activeId) { const old = blockElById(activeId); if (old) old.classList.remove('active-block'); }
    activeId = id;
    if (id) { const cur = blockElById(id); if (cur) cur.classList.add('active-block'); }
  }
  if (awareness) awareness.setLocalStateField('cursor', { blockId: id });
}

export function setAwareness(a) {
  awareness = a;
  if (a) {
    a.on('change', renderPresence);
    onFocusChange();
  }
  renderPresence();
}

function renderPresence() {
  // limpiar marcas remotas
  editorEl.querySelectorAll('.block.remote-edit').forEach((b) => {
    b.classList.remove('remote-edit');
    b.style.removeProperty('--remote-color');
  });

  const presenceBox = document.getElementById('presence');
  if (presenceBox) presenceBox.innerHTML = '';

  if (!awareness) return;
  const states = awareness.getStates();
  const me = awareness.clientID;
  let count = 0;

  states.forEach((st, clientId) => {
    if (clientId === me) return;
    const user = st.user || {};
    count++;
    // avatar en la barra superior
    if (presenceBox) {
      const av = document.createElement('span');
      av.className = 'avatar';
      av.style.background = user.color || '#999';
      av.textContent = (user.name || '?').trim().charAt(0).toUpperCase() || '?';
      av.title = user.name || 'Colaborador';
      presenceBox.appendChild(av);
    }
    // marca en el bloque donde está editando
    const bid = st.cursor && st.cursor.blockId;
    if (bid) {
      const bEl = blockElById(bid);
      if (bEl) {
        bEl.classList.add('remote-edit');
        bEl.style.setProperty('--remote-color', user.color || '#888');
      }
    }
  });

  const status = document.getElementById('status-right');
  if (status) status.textContent = count > 0 ? `${count} colaborador(es) en línea` : '';
}

export function focusFirst() {
  const first = editorEl.firstElementChild;
  if (first) { first.focus(); setCaret(first, first.textContent.length); }
}
