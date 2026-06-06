// export.js — exportadores e importador de guion.

import { FDX_TYPE } from './screenplay.js';

function download(filename, content, mime) {
  const blob = (content instanceof Blob) ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const safe = (t) => (t || 'guion').replace(/[^\w\-]+/g, '_').slice(0, 60);

// ---------- Texto plano ----------
export function exportTxt(doc) {
  let out = (doc.title ? doc.title.toUpperCase() + '\n\n\n' : '');
  for (const b of doc.blocks) {
    const text = b.text || '';
    switch (b.type) {
      case 'scene_heading': out += '\n' + text.toUpperCase() + '\n\n'; break;
      case 'character':     out += '\n' + ' '.repeat(20) + text.toUpperCase() + '\n'; break;
      case 'parenthetical': out += ' '.repeat(15) + text + '\n'; break;
      case 'dialogue':      out += ' '.repeat(10) + text + '\n'; break;
      case 'transition':    out += '\n' + ' '.repeat(45) + text.toUpperCase() + '\n\n'; break;
      default:              out += text + '\n\n';
    }
  }
  download(safe(doc.title) + '.txt', out, 'text/plain;charset=utf-8');
}

// ---------- Fountain ----------
export function exportFountain(doc) {
  let out = '';
  if (doc.title) out += `Title: ${doc.title}\n\n`;
  let prevType = null;
  for (const b of doc.blocks) {
    const text = (b.text || '').trim();
    switch (b.type) {
      case 'scene_heading':
        out += `\n.${text.toUpperCase()}\n\n`;
        break;
      case 'character':
        out += `@${text.toUpperCase()}\n`;
        break;
      case 'parenthetical':
        out += text.startsWith('(') ? `${text}\n` : `(${text})\n`;
        break;
      case 'dialogue':
        out += `${text}\n`;
        break;
      case 'transition':
        out += `\n> ${text.toUpperCase()}\n\n`;
        break;
      default:
        out += `${text}\n\n`;
    }
    prevType = b.type;
  }
  download(safe(doc.title) + '.fountain', out.trim() + '\n', 'text/plain;charset=utf-8');
}

// ---------- Final Draft (.fdx) ----------
export function exportFdx(doc) {
  const esc = (s) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let paras = '';
  for (const b of doc.blocks) {
    const type = FDX_TYPE[b.type] || 'Action';
    let text = b.text || '';
    if (b.type === 'scene_heading' || b.type === 'character' || b.type === 'transition') {
      text = text.toUpperCase();
    }
    paras += `    <Paragraph Type="${type}">\n      <Text>${esc(text)}</Text>\n    </Paragraph>\n`;
  }
  const xml =
`<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<FinalDraft DocumentType="Script" Template="No" Version="5">
  <Content>
${paras}  </Content>
</FinalDraft>
`;
  download(safe(doc.title) + '.fdx', xml, 'application/xml');
}

// ---------- PDF (jsPDF, márgenes estándar de guion) ----------
export async function exportPdf(doc) {
  const { jsPDF } = await import('https://esm.sh/jspdf@2.5.2');
  // Unidades en pulgadas, carta 8.5 x 11
  const pdf = new jsPDF({ unit: 'in', format: 'letter' });
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(12);

  const PAGE_H = 11, BOTTOM = 1.0, TOP = 1.0;
  const LINE = 1 / 6; // 12pt ≈ 1/6"
  // Geometría por tipo: [left, width]
  const GEO = {
    scene_heading: [1.5, 6.0],
    action:        [1.5, 6.0],
    character:     [3.7, 3.0],
    dialogue:      [2.5, 3.5],
    parenthetical: [3.1, 2.5],
    transition:    [6.0, 2.0],
  };

  let y = TOP;
  let page = 1;
  const newPage = () => { pdf.addPage(); page++; y = TOP; pdf.setFont('courier', 'normal'); pdf.setFontSize(12); };

  if (doc.title) {
    pdf.setFontSize(12);
    pdf.text(doc.title.toUpperCase(), 4.25, 4.5, { align: 'center' });
    newPage();
  }

  for (const b of doc.blocks) {
    let text = b.text || '';
    if (b.type === 'scene_heading' || b.type === 'character' || b.type === 'transition') text = text.toUpperCase();
    if (b.type === 'parenthetical' && text && !text.startsWith('(')) text = `(${text})`;

    const [left, width] = GEO[b.type] || GEO.action;
    const lines = text.length ? pdf.splitTextToSize(text, width) : [''];

    // espacio antes de ciertos elementos
    if (['scene_heading', 'character', 'transition'].includes(b.type)) {
      y += LINE;
      if (y > PAGE_H - BOTTOM) newPage();
    }

    for (const ln of lines) {
      if (y > PAGE_H - BOTTOM) newPage();
      if (b.type === 'transition') {
        pdf.text(ln, 7.0, y, { align: 'right' });
      } else {
        pdf.text(ln, left, y);
      }
      y += LINE;
    }
    if (b.type === 'action' || b.type === 'dialogue' || b.type === 'scene_heading') y += LINE * 0.5;
  }

  pdf.save(safe(doc.title) + '.pdf');
}

// ---------- Guardar / abrir copia local (.json) ----------
export function exportJson(doc) {
  download(safe(doc.title) + '.json', JSON.stringify(doc, null, 2), 'application/json');
}

// ---------- Importar Fountain ----------
export function parseFountain(src) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out = { title: '', blocks: [] };
  let i = 0;

  // Título opcional al inicio (Title: ...)
  const tm = src.match(/^Title:\s*(.+)$/m);
  if (tm) out.title = tm[1].trim();

  let prevWasCharacter = false;
  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (/^Title:/i.test(line) || /^(Author|Credit|Source|Draft date|Contact):/i.test(line)) continue;
    if (line === '') { prevWasCharacter = false; continue; }

    let type = 'action';
    let text = line;

    if (line.startsWith('.') && !line.startsWith('..')) { type = 'scene_heading'; text = line.slice(1); prevWasCharacter = false; }
    else if (/^(INT|EXT|EST|INT\.\/EXT|I\/E)[\.\s]/i.test(line)) { type = 'scene_heading'; prevWasCharacter = false; }
    else if (line.startsWith('>') ) { type = 'transition'; text = line.replace(/^>\s?/, '').replace(/<$/, ''); prevWasCharacter = false; }
    else if (/[A-ZÁÉÍÓÚÑ]+:?$/.test(line) && /TO:$/.test(line.toUpperCase())) { type = 'transition'; prevWasCharacter = false; }
    else if (line.startsWith('@')) { type = 'character'; text = line.slice(1); prevWasCharacter = true; }
    else if (line === line.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(line) && line.length < 40 && !line.endsWith('.')) {
      type = 'character'; prevWasCharacter = true;
    }
    else if (line.startsWith('(') && line.endsWith(')')) { type = 'parenthetical'; }
    else if (prevWasCharacter) { type = 'dialogue'; }
    else { type = 'action'; prevWasCharacter = false; }

    out.blocks.push({ type, text });
  }
  if (out.blocks.length === 0) out.blocks.push({ type: 'scene_heading', text: '' });
  return out;
}
