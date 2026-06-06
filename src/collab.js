// collab.js — documento compartido (Yjs) + colaboración P2P (y-webrtc).
// El contenido se guarda local en IndexedDB y, al colaborar, se sincroniza
// cifrado de extremo a extremo entre navegadores. Ningún servidor ve el guion.

import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { IndexeddbPersistence } from 'y-indexeddb';

// Servidores de señalización por defecto (solo hacen el "apretón de manos";
// no transportan ni ven el contenido). Se pueden sustituir en la UI.
export const DEFAULT_SIGNALING = [
  'wss://y-webrtc-eu.fly.dev',
  'wss://signaling.yjs.dev',
];

export const ydoc = new Y.Doc();
export const blocks = ydoc.getArray('blocks');   // Y.Array<Y.Map>
export const meta = ydoc.getMap('meta');         // { title }

// Persistencia local automática (el borrador no se pierde al cerrar).
const LOCAL_KEY = 'script-writer-coop';
export const localPersistence = new IndexeddbPersistence(LOCAL_KEY, ydoc);

let provider = null;
let _onStatus = () => {};

export function onStatus(cb) { _onStatus = cb; }

export function isConnected() { return !!provider; }

export function getAwareness() { return provider ? provider.awareness : null; }

// Crea un bloque nuevo como Y.Map con texto colaborativo.
export function makeBlock(type, text = '') {
  const m = new Y.Map();
  m.set('id', 'b' + Math.random().toString(36).slice(2, 10));
  m.set('type', type);
  const yt = new Y.Text();
  if (text) yt.insert(0, text);
  m.set('text', yt);
  return m;
}

// Garantiza que el documento tenga al menos un bloque (tras cargar persistencia).
export function ensureSeed() {
  if (blocks.length === 0) {
    ydoc.transact(() => {
      blocks.push([makeBlock('scene_heading', '')]);
    }, 'seed');
  }
}

export function connect({ room, password, name, color, signaling }) {
  if (provider) provider.destroy();

  const servers = (signaling && signaling.length) ? signaling : DEFAULT_SIGNALING;

  provider = new WebrtcProvider(room, ydoc, {
    signaling: servers,
    password: password || undefined, // cifra la sala extremo a extremo
    maxConns: 20,
    filterBcConns: false,
  });

  provider.awareness.setLocalStateField('user', {
    name: name || 'Anónimo',
    color: color || randomColor(),
  });

  provider.on('status', (e) => _onStatus({ connected: true, ...e }));
  provider.on('peers', (e) => _onStatus({ connected: true, peers: e }));

  _onStatus({ connected: true });
  return provider;
}

export function disconnect() {
  if (provider) {
    provider.destroy();
    provider = null;
  }
  _onStatus({ connected: false });
}

export function setTitle(t) { meta.set('title', t); }
export function getTitle() { return meta.get('title') || 'Sin título'; }

export function randomColor() {
  const palette = ['#e57373','#64b5f6','#81c784','#ffb74d','#ba68c8','#4db6ac','#f06292','#a1887f','#9575cd','#4dd0e1'];
  return palette[Math.floor(Math.random() * palette.length)];
}

// Exporta el modelo a un objeto plano (para exportadores y guardado .json).
export function toPlain() {
  return {
    title: getTitle(),
    blocks: blocks.toArray().map((m) => ({
      id: m.get('id'),
      type: m.get('type'),
      text: m.get('text').toString(),
    })),
  };
}

// Reemplaza todo el documento con un conjunto de bloques planos (import/abrir).
export function loadPlain(data, origin = 'load') {
  ydoc.transact(() => {
    blocks.delete(0, blocks.length);
    const list = (data.blocks || []).map((b) => makeBlock(b.type || 'action', b.text || ''));
    blocks.push(list);
    if (data.title) meta.set('title', data.title);
  }, origin);
  ensureSeed();
}
