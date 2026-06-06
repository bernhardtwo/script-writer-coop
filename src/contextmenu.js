// contextmenu.js — menú contextual de elementos de guion.
// Se abre al pulsar Enter (bloque nuevo) o '/' en un bloque vacío.

import { ELEMENTS, ELEMENT_ORDER, ICONS } from './screenplay.js';

const menuEl = document.getElementById('context-menu');
let open = false;
let sel = 0;
let items = [];
let onPick = () => {};
let navWhile = () => false;
let keyHandler = null;

export function isOpen() { return open; }

export function openMenu(anchorEl, { onPick: pick, navWhile: nav, current }) {
  onPick = pick || (() => {});
  navWhile = nav || (() => false);
  items = ELEMENT_ORDER.slice();
  sel = Math.max(0, items.indexOf(current));

  render();
  position(anchorEl);
  menuEl.classList.remove('hidden');
  open = true;

  keyHandler = (e) => handleKey(e);
  document.addEventListener('keydown', keyHandler, true);
  setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
}

export function closeMenu() {
  if (!open) return;
  open = false;
  menuEl.classList.add('hidden');
  document.removeEventListener('keydown', keyHandler, true);
  document.removeEventListener('mousedown', outside, true);
}

function render() {
  menuEl.innerHTML = '';
  items.forEach((type, i) => {
    const el = ELEMENTS[type];
    const row = document.createElement('div');
    row.className = 'cm-item' + (i === sel ? ' sel' : '');
    row.innerHTML =
      `<span class="cm-ico">${ICONS[type]}</span>` +
      `<span>${el.label}</span>` +
      `<span class="cm-key">${el.key}</span>`;
    row.addEventListener('mousedown', (ev) => { ev.preventDefault(); pickAt(i); });
    row.addEventListener('mouseenter', () => { sel = i; highlight(); });
    menuEl.appendChild(row);
  });
}

function highlight() {
  [...menuEl.children].forEach((c, i) => c.classList.toggle('sel', i === sel));
}

function position(anchorEl) {
  const r = anchorEl.getBoundingClientRect();
  menuEl.style.top = (window.scrollY + r.bottom + 4) + 'px';
  menuEl.style.left = (window.scrollX + Math.min(r.left, window.innerWidth - 260)) + 'px';
}

function pickAt(i) {
  const type = items[i];
  closeMenu();
  onPick(type);
}

function handleKey(e) {
  // Atajos por número siempre disponibles con la tecla mostrada
  const numIndex = items.findIndex((t) => ELEMENTS[t].key === e.key);

  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); return; }

  // Navegación con flechas / Enter solo mientras el bloque siga vacío,
  // para no estorbar la escritura.
  if (navWhile()) {
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); sel = (sel + 1) % items.length; highlight(); return; }
    if (e.key === 'ArrowUp')   { e.preventDefault(); e.stopPropagation(); sel = (sel - 1 + items.length) % items.length; highlight(); return; }
    if (e.key === 'Enter')     { e.preventDefault(); e.stopPropagation(); pickAt(sel); return; }
    if (numIndex >= 0)         { e.preventDefault(); e.stopPropagation(); pickAt(numIndex); return; }
  }
  // Si el usuario empieza a escribir, el editor cerrará el menú vía 'input'.
}

function outside(e) {
  if (!menuEl.contains(e.target)) closeMenu();
}
