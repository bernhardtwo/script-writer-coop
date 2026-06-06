# Script Writer Coop

Editor de guion cinematográfico **colaborativo en tiempo real**, ligero y sin servidor propio. Está pensado para escribir un guion entre dos o más personas, con menú contextual de elementos (escena, acción, personaje, diálogo, acotación, transición) y exportación a los formatos más usados de la industria.

- **Sin backend.** Es una página estática: se publica gratis en GitHub Pages.
- **Colaboración P2P (navegador a navegador)** con [Yjs](https://yjs.dev) + [y-webrtc](https://github.com/yjs/y-webrtc).
- **Cifrado de extremo a extremo** entre los participantes (contraseña de sala).
- **Guardado local automático** en el navegador (IndexedDB): tu borrador no se pierde.
- **Exporta** a PDF, Fountain (`.fountain`), Final Draft (`.fdx`) y texto plano. Importa Fountain.

---

## Stack (mínimo a propósito)

| Pieza | Tecnología | Por qué |
|---|---|---|
| Interfaz | HTML + CSS + JavaScript (ES Modules) | Cero build. Se sube tal cual a GitHub Pages. |
| Documento colaborativo | Yjs (CRDT) | Fusiona ediciones simultáneas sin conflictos. |
| Red en tiempo real | y-webrtc (WebRTC) | Conexión directa entre navegadores, sin servidor de datos. |
| Guardado local | y-indexeddb | Persistencia offline en el navegador. |
| Exportar PDF | jsPDF (cargado por CDN bajo demanda) | Genera el PDF en el propio navegador. |

No hay `npm install` ni compilación para usar la app. Las dependencias se cargan por **import map** desde `esm.sh` con versiones fijadas (ver `index.html`).

---

## Cómo usarlo en tu computadora (local)

Como usa módulos ES, ábrelo desde un servidor local (no con doble clic al `index.html`):

```bash
# Opción A: Python (ya viene en Mac/Linux y en muchos Windows)
python -m http.server 8000

# Opción B: Node
npx serve .
```

Luego abre `http://localhost:8000` en tu navegador.

### Atajos de teclado del editor

| Tecla | Acción |
|---|---|
| **Enter** | Crea el siguiente bloque y abre el **menú contextual** de tipo |
| Escribir | Cierra el menú y conserva el tipo sugerido |
| **↑/↓** (con el menú abierto y bloque vacío) | Mover selección del menú |
| **1–6** (menú abierto, bloque vacío) | Elegir tipo directo |
| **Tab / Shift+Tab** | Cambiar el tipo del bloque actual (cicla) |
| **/** (en bloque vacío) | Abrir el menú contextual |
| **Shift+Enter** | Salto de línea dentro del mismo bloque |
| **Backspace** al inicio | Une el bloque con el anterior |

El editor también **autodetecta** encabezados de escena (`INT.`, `EXT.`, …) y transiciones (`CORTE A:`).

---

## Publicarlo gratis en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo `script-writer-coop`) y sube estos archivos a la raíz.
2. En GitHub: **Settings → Pages**.
3. En *Build and deployment*, elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`. Guarda.
4. En 1–2 minutos tendrás una URL del tipo `https://TU_USUARIO.github.io/script-writer-coop/`.

El archivo `.nojekyll` ya está incluido para que GitHub sirva la carpeta `src/` sin problemas. No necesitas GitHub Actions ni build.

### Colaborar (modo recomendado, 100% navegador)

1. Tú y tu compañero abren **la misma URL** (la de GitHub Pages, o cada quien su `localhost`).
2. Clic en **Colaborar**.
3. Acuerden por un canal privado (mensaje cifrado, llamada) **dos datos iguales**:
   - **Nombre de sala** (p. ej. `nuestro-guion-2026`).
   - **Contraseña de sala** (una frase secreta; **es la clave de cifrado**).
4. Ambos pulsan **Conectar**. A partir de ahí editan en vivo: verás el avatar de tu compañero y un borde de color en el bloque donde está escribiendo.

> Para sincronizar, ambos deben estar conectados **al mismo tiempo** (es P2P, no hay servidor que guarde el estado). Si uno se desconecta, su copia queda guardada localmente y se vuelve a fusionar al reconectar.

---

## Privacidad y seguridad (léelo)

- **El contenido del guion nunca pasa por un servidor.** Viaja directo entre los navegadores por WebRTC (DTLS), y además **cifrado con la contraseña de la sala** (extremo a extremo). Sin la contraseña, nadie puede leer la sala.
- **Usa siempre contraseña** y que sea difícil de adivinar. Sin contraseña, cualquiera que sepa el nombre de la sala podría unirse.
- **Servidor de señalización:** WebRTC necesita un intermediario solo para el "apretón de manos" inicial (intercambiar cómo conectarse). Ese servidor **no ve tu guion**. Por defecto se usan servidores públicos de la comunidad Yjs. Para máxima fiabilidad/privacidad puedes correr el tuyo (ver abajo).
- No subas a GitHub ningún archivo con contraseñas. La contraseña se escribe en la app en el momento de colaborar y no se guarda en el repositorio.

---

## Opción alternativa: tu localhost + tu amigo conectado de forma segura

Si prefieres que **tu máquina sea la fuente de la sesión** y que tu amigo se conecte a ti sin exponer **nada** a internet, usa **Tailscale**. Crea una red privada (VPN de malla) entre tus dispositivos: tu amigo te ve por una IP privada `100.x.x.x` que **no es accesible desde el internet público**. No abres puertos en tu router, no expones tu IP, no hay URL pública.

### Pasos (una sola vez)

1. **Instalen Tailscale los dos** (gratis para uso personal): https://tailscale.com/download. Inicien sesión cada quien con su cuenta.
2. **Compártanse el dispositivo.** En el panel de Tailscale, comparte tu máquina con tu amigo (o únanse ambos a la misma "tailnet"/red, p. ej. mediante una invitación). Así tu amigo podrá alcanzar tu IP `100.x.x.x`.
3. **Anota tu IP de Tailscale.** En tu máquina:
   ```bash
   tailscale ip -4      # algo como 100.101.102.103
   ```

### Cada vez que vayan a escribir

1. **Tú** levantas la app y el servidor de señalización propio:
   ```bash
   # Terminal 1 — la app estática
   python -m http.server 8000

   # Terminal 2 — el servidor de señalización (solo handshake, no ve el guion)
   cd tools
   npm install          # solo la primera vez
   PORT=4444 node signaling-server.js
   ```
2. **Tu amigo** abre en su navegador la app servida por ti, a través de la IP privada de Tailscale:
   ```
   http://100.101.102.103:8000      # usa TU IP de Tailscale
   ```
   (También pueden abrir cada uno su propia copia desde GitHub Pages; lo único que tiene que ser común es el servidor de señalización y la sala.)
3. Los dos hacen clic en **Colaborar**, ponen la **misma sala + contraseña**, y en **Avanzado → servidor de señalización** escriben:
   ```
   ws://100.101.102.103:4444        # TU IP de Tailscale
   ```
4. **Conectar.** Ya están escribiendo juntos por la red privada, sin nada expuesto al internet público y con el guion cifrado de extremo a extremo.

### Por qué esto es seguro en ambos lados

- **Nada de abrir puertos ni reenvío en el router.** Tailscale conecta los dispositivos por una red privada cifrada (WireGuard); no expones tu IP pública.
- La señalización corre **dentro** de esa red privada (`100.x.x.x`), no en internet.
- El contenido del guion va **cifrado de extremo a extremo** por la contraseña de la sala, además del cifrado de WebRTC y de Tailscale.
- Cuando terminan, **detén el servidor** (`Ctrl+C`) y, si quieres, apaga Tailscale. No queda nada accesible.

> Evita exponer tu localhost con túneles públicos (ngrok, etc.) salvo que sepas lo que haces: esos sí publican una URL accesible por cualquiera. Tailscale mantiene todo privado entre ustedes dos.

---

## Estructura del proyecto

```
.
├── index.html              # App (import map + interfaz)
├── .nojekyll               # Para que GitHub Pages sirva /src
├── src/
│   ├── main.js             # Arranque y cableado de la UI
│   ├── editor.js           # Editor por bloques + enlace a Yjs
│   ├── screenplay.js       # Tipos de elemento y reglas de flujo
│   ├── contextmenu.js      # Menú contextual (Enter / '/')
│   ├── collab.js           # Documento Yjs + colaboración P2P (y-webrtc)
│   ├── export.js           # PDF / Fountain / FDX / TXT + importar
│   └── styles.css          # Estilos (tipografía Courier de guion)
└── tools/
    ├── signaling-server.js # Servidor de señalización propio (opcional)
    └── package.json
```

## Limitaciones conocidas (v1)

- Si dos personas editan **la misma línea exacta** a la vez, se fusiona por prefijo/sufijo; en líneas distintas la fusión es perfecta.
- La paginación del PDF es aproximada al estándar (carta, Courier 12pt, márgenes de guion), no calca el motor de Final Draft.
- Pensado para grupos pequeños (2–6). Para equipos grandes conviene un servidor de sincronización dedicado.

## Licencia

MIT. Úsalo y modifícalo libremente.
