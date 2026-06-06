// main.js — arranque y cableado de la interfaz.

import {
  ydoc, blocks, meta, localPersistence, ensureSeed,
  connect, disconnect, isConnected, getAwareness,
  setTitle, getTitle, toPlain, loadPlain, randomColor,
} from './collab.js';
import { initEditor, fullRender, setAwareness, focusFirst } from './editor.js';
import {
  exportTxt, exportFountain, exportFdx, exportPdf, exportJson, parseFountain,
} from './export.js';

const $ = (id) => document.getElementById(id);

// ---------- arranque ----------
localPersistence.whenSynced.then(() => {
  ensureSeed();
  initEditor($('editor'));
  $('title-input').value = getTitle();
  setStatus('Borrador cargado · guardado local activo');
  setTimeout(focusFirst, 50);
});

// Reflejar cambios de título remotos
meta.observe(() => {
  const t = getTitle();
  if ($('title-input').value !== t) $('title-input').value = t;
});
$('title-input').addEventListener('input', (e) => setTitle(e.target.value || 'Sin título'));

// ---------- exportar / importar ----------
$('export-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  $('export-menu').classList.toggle('hidden');
});
document.addEventListener('click', () => $('export-menu').classList.add('hidden'));

$('export-menu').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const action = btn.dataset.export;
  const doc = toPlain();
  switch (action) {
    case 'pdf': exportPdf(doc).catch((err) => alert('No se pudo generar el PDF: ' + err.message)); break;
    case 'fountain': exportFountain(doc); break;
    case 'fdx': exportFdx(doc); break;
    case 'txt': exportTxt(doc); break;
    case 'save-local': exportJson(doc); break;
    case 'import-fountain': openFile(['.fountain', '.txt'], importFountainFile); break;
    case 'load-local': openFile(['.json'], importJsonFile); break;
  }
});

function openFile(accept, cb) {
  const input = $('file-input');
  input.accept = accept.join(',');
  input.onchange = () => { if (input.files[0]) cb(input.files[0]); input.value = ''; };
  input.click();
}
function importFountainFile(file) {
  const r = new FileReader();
  r.onload = () => { loadPlain(parseFountain(r.result), 'import'); fullRender(); setStatus('Importado: ' + file.name); };
  r.readAsText(file);
}
function importJsonFile(file) {
  const r = new FileReader();
  r.onload = () => {
    try { loadPlain(JSON.parse(r.result), 'import'); fullRender(); setStatus('Abierto: ' + file.name); }
    catch (err) { alert('Archivo no válido: ' + err.message); }
  };
  r.readAsText(file);
}

// ---------- colaboración ----------
const connectBtn = $('connect-btn');
connectBtn.addEventListener('click', () => {
  if (isConnected()) {
    disconnect();
    setConnUI(false);
    setAwareness(null);
    setStatus('Colaboración detenida');
  } else {
    prefillModal();
    $('collab-modal').classList.remove('hidden');
    $('room-input').focus();
  }
});
$('collab-cancel').addEventListener('click', () => $('collab-modal').classList.add('hidden'));
$('collab-go').addEventListener('click', startCollab);

function prefillModal() {
  if (!$('name-input').value) $('name-input').value = localGet('swc-name') || '';
  if (!$('room-input').value) $('room-input').value = localGet('swc-room') || '';
}

function startCollab() {
  const room = $('room-input').value.trim();
  const password = $('pass-input').value.trim();
  const name = $('name-input').value.trim() || 'Anónimo';
  const signaling = $('signal-input').value.split('\n').map((s) => s.trim()).filter(Boolean);

  if (!room) { alert('Pon un nombre de sala.'); return; }
  if (!password) {
    if (!confirm('Sin contraseña la sala no va cifrada. ¿Continuar de todos modos?')) return;
  }

  localSet('swc-name', name);
  localSet('swc-room', room);

  connect({ room, password, name, color: randomColor(), signaling });
  setAwareness(getAwareness());
  setConnUI(true);
  $('collab-modal').classList.add('hidden');
  setStatus(`Conectado a la sala "${room}"`);
}

function setConnUI(on) {
  $('conn-dot').className = 'dot ' + (on ? 'dot-on' : 'dot-off');
  connectBtn.lastChild.textContent = on ? ' En sala' : ' Colaborar';
}

// ---------- utilidades ----------
function setStatus(t) { $('status-left').textContent = t; }
function localGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function localSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

// Aviso antes de cerrar si hay sesión colaborativa
window.addEventListener('beforeunload', (e) => {
  if (isConnected()) { e.preventDefault(); e.returnValue = ''; }
});
