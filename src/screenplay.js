// screenplay.js — definición de elementos de guion y reglas de flujo.

export const ELEMENTS = {
  scene_heading: { label: 'Escena',     placeholder: 'INT. LUGAR - DÍA',                key: '1' },
  action:        { label: 'Acción',     placeholder: 'Describe lo que ocurre…',         key: '2' },
  character:     { label: 'Personaje',  placeholder: 'NOMBRE DEL PERSONAJE',            key: '3' },
  dialogue:      { label: 'Diálogo',    placeholder: 'Lo que dice el personaje…',       key: '4' },
  parenthetical: { label: 'Acotación',  placeholder: '(en voz baja)',                   key: '5' },
  transition:    { label: 'Transición', placeholder: 'CORTE A:',                        key: '6' },
};

export const ELEMENT_ORDER = [
  'scene_heading', 'action', 'character', 'dialogue', 'parenthetical', 'transition',
];

export const ICONS = {
  scene_heading: '#', action: '¶', character: '@', dialogue: '“', parenthetical: '( )', transition: '»',
};

// Tipo por defecto del bloque que sigue a otro al pulsar Enter.
export function nextTypeAfter(type) {
  switch (type) {
    case 'scene_heading': return 'action';
    case 'action':        return 'action';
    case 'character':     return 'dialogue';
    case 'dialogue':      return 'character';
    case 'parenthetical': return 'dialogue';
    case 'transition':    return 'scene_heading';
    default:              return 'action';
  }
}

// Tab cicla entre los tipos más usados según el contexto.
export function cycleType(type) {
  const cyc = ['action', 'character', 'dialogue', 'parenthetical', 'scene_heading', 'transition'];
  const i = cyc.indexOf(type);
  return cyc[(i + 1) % cyc.length];
}

// Autodetección ligera por contenido (al escribir).
export function autoDetect(text, currentType) {
  const t = text.trim().toUpperCase();
  if (/^(INT|EXT|EST|INT\.\/EXT|I\/E)[\.\s]/.test(t)) return 'scene_heading';
  if (/(CORTE A:|CUT TO:|FUNDIDO|FADE (IN|OUT)|DISSOLVE TO:|SMASH CUT)/.test(t) && t.endsWith(':')) return 'transition';
  return currentType;
}

// Mapa a nombres de tipo de Final Draft (.fdx)
export const FDX_TYPE = {
  scene_heading: 'Scene Heading',
  action: 'Action',
  character: 'Character',
  dialogue: 'Dialogue',
  parenthetical: 'Parenthetical',
  transition: 'Transition',
};
