#!/usr/bin/env node
/*
 * Servidor de señalización propio para Script Writer Coop (compatible con y-webrtc).
 *
 * IMPORTANTE: este servidor SOLO intercambia los mensajes del "apretón de manos"
 * inicial entre navegadores (quién está en cada sala). NO ve, NO transporta y
 * NO almacena el contenido del guion. El guion viaja cifrado de extremo a extremo
 * directamente entre los navegadores vía WebRTC.
 *
 * Uso:
 *   cd tools && npm install
 *   PORT=4444 node signaling-server.js
 *
 * Luego, en la app, pon en "Avanzado → servidor de señalización":
 *   ws://localhost:4444        (si pruebas en tu propia máquina)
 *   ws://<tu-ip-tailscale>:4444 (para que tu amigo se conecte por la red privada)
 */
const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 4444;
const HOST = process.env.HOST || '0.0.0.0';
const PING_TIMEOUT = 30000;

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Script Writer Coop · signaling server activo\n');
});

const wss = new WebSocket.Server({ server });
const topics = new Map(); // topic -> Set<conn>

const send = (conn, msg) => {
  if (conn.readyState !== WebSocket.CONNECTING && conn.readyState !== WebSocket.OPEN) return conn.close();
  try { conn.send(JSON.stringify(msg)); } catch (_e) { conn.close(); }
};

wss.on('connection', (conn) => {
  const subscribed = new Set();
  let closed = false;
  let pongReceived = true;

  const pingInterval = setInterval(() => {
    if (!pongReceived) { conn.close(); clearInterval(pingInterval); return; }
    pongReceived = false;
    try { conn.ping(); } catch (_e) { conn.close(); }
  }, PING_TIMEOUT);

  conn.on('pong', () => { pongReceived = true; });

  conn.on('close', () => {
    subscribed.forEach((name) => {
      const subs = topics.get(name);
      if (subs) { subs.delete(conn); if (subs.size === 0) topics.delete(name); }
    });
    subscribed.clear();
    closed = true;
    clearInterval(pingInterval);
  });

  conn.on('message', (data) => {
    let message = data;
    if (typeof message !== 'object') { try { message = JSON.parse(message); } catch { return; } }
    else { try { message = JSON.parse(message.toString()); } catch { return; } }
    if (!message || !message.type || closed) return;

    switch (message.type) {
      case 'subscribe':
        (message.topics || []).forEach((name) => {
          if (typeof name !== 'string') return;
          let topic = topics.get(name);
          if (!topic) { topic = new Set(); topics.set(name, topic); }
          topic.add(conn);
          subscribed.add(name);
        });
        break;
      case 'unsubscribe':
        (message.topics || []).forEach((name) => {
          const subs = topics.get(name);
          if (subs) subs.delete(conn);
        });
        break;
      case 'publish':
        if (message.topic) {
          const receivers = topics.get(message.topic);
          if (receivers) { message.clients = receivers.size; receivers.forEach((r) => send(r, message)); }
        }
        break;
      case 'ping':
        send(conn, { type: 'pong' });
        break;
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Señalización escuchando en ws://${HOST}:${PORT}`);
  console.log('Recuerda: este servidor no ve el contenido del guion (solo el handshake).');
});
