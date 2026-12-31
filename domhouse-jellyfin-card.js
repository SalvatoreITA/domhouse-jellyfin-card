/*
 * DomHouse Jellyfin Card
 * Card Lovelace per i client Jellyfin (integrazione Jellyfin DomHouse)
 * Salvatore Lentini · DomHouse.it
 */
const DJC_VERSION = "1.0.1";

const DJC_DEFAULTS = {
  title: "Jellyfin",
  auto: true,
  entities: [],
  show_inactive: false,
  show_volume: true,
  show_header: true,
  seek_back: 10,
  seek_forward: 30,
};

const fmtTime = (s) => {
  if (s == null || isNaN(s)) return "--:--";
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

class DomHouseJellyfinCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("domhouse-jellyfin-card-editor");
  }

  static getStubConfig() {
    return { ...DJC_DEFAULTS };
  }

  setConfig(config) {
    this._config = { ...DJC_DEFAULTS, ...config };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._lastKey = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const key = this._players()
      .map((id) => {
        const s = hass.states[id];
        if (!s) return id;
        const a = s.attributes;
        return [id, s.state, a.media_title, a.entity_picture, a.volume_level, a.is_volume_muted, a.media_position_updated_at, a.media_duration].join("|");
      })
      .join("§") + "§" + (this._sensor() ? hass.states[this._sensor()]?.state : "");
    if (key !== this._lastKey) {
      this._lastKey = key;
      this._render();
    }
  }

  connectedCallback() {
    this._timer = setInterval(() => this._tick(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  getCardSize() {
    return 2 + this._visiblePlayers().length * 2;
  }

  /* ---------- dati ---------- */

  _jellyfinEntities(domain) {
    const h = this._hass;
    if (!h?.entities) return [];
    return Object.values(h.entities)
      .filter((e) => e.platform === "jellyfin" && e.entity_id.startsWith(domain + ".") && !e.hidden)
      .map((e) => e.entity_id);
  }

  _players() {
    if (!this._hass) return [];
    const list = this._config.auto ? this._jellyfinEntities("media_player") : this._config.entities || [];
    return list.filter((id) => id.startsWith("media_player."));
  }

  _sensor() {
    return this._config.sensor || this._jellyfinEntities("sensor")[0];
  }

  _isActive(st) {
    return st && ["playing", "paused", "buffering"].includes(st.state);
  }

  _visiblePlayers() {
    if (!this._hass) return [];
    return this._players()
      .map((id) => this._hass.states[id])
      .filter((st) => st && st.state !== "unavailable" && (this._config.show_inactive || this._isActive(st)))
      .sort((a, b) => (b.state === "playing") - (a.state === "playing"));
  }

  _position(st) {
    const a = st.attributes;
    if (a.media_position == null) return null;
    let pos = a.media_position;
    if (st.state === "playing" && a.media_position_updated_at) {
      pos += (Date.now() - new Date(a.media_position_updated_at).getTime()) / 1000;
    }
    return a.media_duration ? Math.min(pos, a.media_duration) : pos;
  }

  _subtitle(a) {
    if (a.media_series_title) {
      const se =
        a.media_season != null && a.media_episode != null
          ? `S${String(a.media_season).padStart(2, "0")}E${String(a.media_episode).padStart(2, "0")} · `
          : "";
      return `${a.media_series_title} · ${se}`.replace(/ · $/, "");
    }
    return [a.media_artist, a.media_album_name].filter(Boolean).join(" · ");
  }

  /* ---------- azioni ---------- */

  _call(service, entity_id, data = {}) {
    this._hass.callService("media_player", service, { entity_id, ...data });
  }

  _handleClick(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.dataset.entity;
    const st = this._hass.states[id];
    const pos = this._position(st) || 0;
    switch (btn.dataset.action) {
      case "playpause":
        this._call("media_play_pause", id);
        break;
      case "stop":
        this._call("media_stop", id);
        break;
      case "back":
        this._call("media_seek", id, { seek_position: Math.max(0, pos - this._config.seek_back) });
        break;
      case "forward":
        this._call("media_seek", id, { seek_position: pos + this._config.seek_forward });
        break;
      case "mute":
        this._call("volume_mute", id, { is_volume_muted: !st.attributes.is_volume_muted });
        break;
      case "more":
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
        break;
    }
  }

  _handleInput(ev) {
    const t = ev.target;
    if (t.dataset.role === "volume") {
      this._call("volume_set", t.dataset.entity, { volume_level: Number(t.value) / 100 });
    }
  }

  _handleSeek(ev) {
    const bar = ev.target.closest("[data-role=progress]");
    if (!bar) return;
    const st = this._hass.states[bar.dataset.entity];
    const dur = st?.attributes.media_duration;
    if (!dur) return;
    const r = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    this._call("media_seek", bar.dataset.entity, { seek_position: Math.round(dur * ratio) });
  }

  _tick() {
    if (!this.shadowRoot || !this._hass) return;
    this.shadowRoot.querySelectorAll("[data-role=progress]").forEach((bar) => {
      const st = this._hass.states[bar.dataset.entity];
      if (!st || st.state !== "playing") return;
      const pos = this._position(st);
      const dur = st.attributes.media_duration;
      const fill = bar.querySelector(".fill");
      if (fill && dur) fill.style.width = `${(pos / dur) * 100}%`;
      const cur = this.shadowRoot.querySelector(`[data-role=cur][data-entity="${bar.dataset.entity}"]`);
      if (cur) cur.textContent = fmtTime(pos);
    });
  }

  /* ---------- render ---------- */

  _renderPlayer(st) {
    const a = st.attributes;
    const id = st.entity_id;
    const name = a.friendly_name || id;
    const active = this._isActive(st);
    const pic = a.entity_picture;
    const pos = this._position(st);
    const dur = a.media_duration;
    const pct = pos != null && dur ? (pos / dur) * 100 : 0;
    const playing = st.state === "playing";
    const vol = Math.round((a.volume_level ?? 0) * 100);

    if (!active) {
      return `
        <div class="player idle">
          <div class="idle-row" data-action="more" data-entity="${esc(id)}">
            <ha-icon icon="mdi:television"></ha-icon>
            <span class="dev">${esc(name)}</span>
            <span class="badge">${st.state === "off" ? "spento" : "inattivo"}</span>
          </div>
        </div>`;
    }

    return `
      <div class="player">
        ${pic ? `<div class="bg" style="background-image:url('${esc(pic.replace(/'/g, "%27").replace(/"/g, "%22"))}')"></div>` : ""}
        <div class="content">
          <div class="art ${pic ? "" : "noart"}" data-action="more" data-entity="${esc(id)}">
            ${pic ? `<img src="${esc(pic)}" alt="">` : `<ha-icon icon="mdi:movie-open-play"></ha-icon>`}
          </div>
          <div class="info">
            <div class="dev"><ha-icon icon="mdi:cast-connected"></ha-icon>${esc(name)}
              <span class="state ${playing ? "on" : ""}">${playing ? "in riproduzione" : "in pausa"}</span>
            </div>
            <div class="title">${esc(a.media_title || "Sconosciuto")}</div>
            <div class="sub">${esc(this._subtitle(a))}</div>
          </div>
        </div>
        ${
          dur
            ? `<div class="progress-wrap">
                 <span class="t" data-role="cur" data-entity="${esc(id)}">${fmtTime(pos)}</span>
                 <div class="progress" data-role="progress" data-entity="${esc(id)}"><div class="fill" style="width:${pct}%"></div></div>
                 <span class="t">${fmtTime(dur)}</span>
               </div>`
            : ""
        }
        <div class="controls">
          <button data-action="back" data-entity="${esc(id)}" title="-${this._config.seek_back}s"><ha-icon icon="mdi:rewind-${this._config.seek_back}"></ha-icon></button>
          <button class="main" data-action="playpause" data-entity="${esc(id)}"><ha-icon icon="${playing ? "mdi:pause" : "mdi:play"}"></ha-icon></button>
          <button data-action="forward" data-entity="${esc(id)}" title="+${this._config.seek_forward}s"><ha-icon icon="mdi:fast-forward-${this._config.seek_forward}"></ha-icon></button>
          <button data-action="stop" data-entity="${esc(id)}"><ha-icon icon="mdi:stop"></ha-icon></button>
          ${
            this._config.show_volume && a.volume_level != null
              ? `<div class="vol">
                   <button data-action="mute" data-entity="${esc(id)}"><ha-icon icon="${a.is_volume_muted ? "mdi:volume-off" : "mdi:volume-high"}"></ha-icon></button>
                   <input type="range" min="0" max="100" value="${vol}" data-role="volume" data-entity="${esc(id)}">
                 </div>`
              : ""
          }
        </div>
      </div>`;
  }

  _render() {
    if (!this.shadowRoot || !this._config) return;
    if (!this._hass) {
      this.shadowRoot.innerHTML = "";
      return;
    }
    const players = this._visiblePlayers();
    const sensor = this._sensor();
    const count = sensor ? this._hass.states[sensor]?.state : players.filter((p) => this._isActive(p)).length;

    this.shadowRoot.innerHTML = `
      <style>${DJC_STYLE}</style>
      <ha-card>
        ${
          this._config.show_header
            ? `<div class="header">
                 <div class="logo"><ha-icon icon="mdi:jellyfish"></ha-icon></div>
                 <div class="htitle">${esc(this._config.title)}</div>
                 <div class="count"><ha-icon icon="mdi:account-multiple"></ha-icon>${esc(count ?? 0)}</div>
               </div>`
            : ""
        }
        <div class="list">
          ${
            players.length
              ? players.map((p) => this._renderPlayer(p)).join("")
              : `<div class="empty"><ha-icon icon="mdi:sleep"></ha-icon><span>Nessuna riproduzione in corso</span></div>`
          }
        </div>
      </ha-card>`;

    const card = this.shadowRoot.querySelector("ha-card");
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-role=progress]")) this._handleSeek(e);
      else this._handleClick(e);
    });
    card.addEventListener("change", (e) => this._handleInput(e));
  }
}

const DJC_STYLE = `
  :host { --djc-accent: #aa5cc3; --djc-accent2: #00a4dc; }
  ha-card { overflow: hidden; padding-bottom: 8px; }
  .header { display:flex; align-items:center; gap:12px; padding:14px 16px 6px; }
  .logo { width:38px; height:38px; border-radius:12px; display:flex; align-items:center; justify-content:center;
          background:linear-gradient(135deg,var(--djc-accent),var(--djc-accent2)); color:#fff; }
  .htitle { flex:1; font-size:1.15em; font-weight:600; }
  .count { display:flex; align-items:center; gap:4px; padding:4px 10px; border-radius:20px; font-weight:600;
           background:rgba(var(--rgb-primary-color,3,169,244),.12); color:var(--primary-color); --mdc-icon-size:18px; }
  .list { display:flex; flex-direction:column; gap:10px; padding:8px 12px; }
  .player { position:relative; border-radius:16px; overflow:hidden; background:var(--secondary-background-color); }
  .bg { position:absolute; inset:-20px; background-size:cover; background-position:center; filter:blur(22px) brightness(.45); transform:scale(1.1); }
  .player:not(.idle) { color:#fff; background:#2a2d36; }
  .content, .progress-wrap, .controls { position:relative; }
  .content { display:flex; gap:12px; padding:12px; }
  .art { width:78px; min-width:78px; height:110px; border-radius:10px; overflow:hidden; cursor:pointer;
         box-shadow:0 4px 14px rgba(0,0,0,.4); }
  .art img { width:100%; height:100%; object-fit:cover; }
  .art.noart { display:flex; align-items:center; justify-content:center; background:rgba(255,255,255,.1); --mdc-icon-size:36px; }
  .info { flex:1; min-width:0; display:flex; flex-direction:column; justify-content:center; gap:4px; }
  .dev { display:flex; align-items:center; gap:6px; font-size:.85em; opacity:.85; --mdc-icon-size:16px; flex-wrap:wrap; }
  .state { font-size:.8em; padding:1px 8px; border-radius:10px; background:rgba(255,255,255,.15); }
  .state.on { background:linear-gradient(90deg,var(--djc-accent),var(--djc-accent2)); }
  .title { font-size:1.15em; font-weight:700; line-height:1.2; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .sub { font-size:.9em; opacity:.8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .progress-wrap { display:flex; align-items:center; gap:8px; padding:0 12px; font-size:.75em; font-variant-numeric:tabular-nums; }
  .progress { flex:1; height:6px; border-radius:3px; background:rgba(255,255,255,.25); cursor:pointer; overflow:hidden; }
  .fill { height:100%; border-radius:3px; background:linear-gradient(90deg,var(--djc-accent),var(--djc-accent2)); transition:width 1s linear; }
  .controls { display:flex; align-items:center; gap:4px; padding:8px 8px 10px; }
  button { background:none; border:none; color:inherit; cursor:pointer; width:40px; height:40px; border-radius:50%;
           display:flex; align-items:center; justify-content:center; }
  button:hover { background:rgba(255,255,255,.12); }
  button.main { width:48px; height:48px; background:#fff; color:#111; --mdc-icon-size:28px; }
  .vol { flex:1; display:flex; align-items:center; gap:2px; min-width:90px; }
  .vol input { flex:1; accent-color:var(--djc-accent2); min-width:40px; }
  .idle-row { display:flex; align-items:center; gap:10px; padding:10px 12px; cursor:pointer; --mdc-icon-size:20px; }
  .idle-row .dev { flex:1; font-size:.95em; opacity:1; }
  .badge { font-size:.75em; padding:2px 8px; border-radius:10px; background:var(--divider-color); color:var(--secondary-text-color); }
  .empty { display:flex; flex-direction:column; align-items:center; gap:6px; padding:20px; color:var(--secondary-text-color); --mdc-icon-size:32px; }
`;

/* ================= EDITOR ================= */

class DomHouseJellyfinCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...DJC_DEFAULTS, ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  _schema() {
    return [
      { name: "title", label: "Titolo", selector: { text: {} } },
      { name: "auto", label: "Trova automaticamente i client Jellyfin", selector: { boolean: {} } },
      ...(this._config.auto
        ? []
        : [
            {
              name: "entities",
              label: "Client Jellyfin",
              selector: { entity: { multiple: true, filter: { domain: "media_player", integration: "jellyfin" } } },
            },
          ]),
      {
        name: "sensor",
        label: "Sensore client attivi (vuoto = automatico)",
        selector: { entity: { filter: { domain: "sensor", integration: "jellyfin" } } },
      },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "show_inactive", label: "Mostra client inattivi", selector: { boolean: {} } },
          { name: "show_volume", label: "Mostra volume", selector: { boolean: {} } },
          { name: "show_header", label: "Mostra intestazione", selector: { boolean: {} } },
        ],
      },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "seek_back", label: "Salto indietro", selector: { select: { mode: "dropdown", options: ["5", "10", "15", "30"].map((v) => ({ value: v, label: `${v} s` })) } } },
          { name: "seek_forward", label: "Salto avanti", selector: { select: { mode: "dropdown", options: ["5", "10", "15", "30"].map((v) => ({ value: v, label: `${v} s` })) } } },
        ],
      },
    ];
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._root) {
      this._root = document.createElement("div");
      this._root.innerHTML = `
        <style>
          .credit { text-align:center; margin-top:18px; font-size:12px; color:var(--secondary-text-color); opacity:.8; }
          .credit a { color:inherit; text-decoration:none; }
        </style>`;
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => s.label ?? s.name;
      this._form.addEventListener("value-changed", (ev) => {
        const v = { ...ev.detail.value };
        v.seek_back = Number(v.seek_back);
        v.seek_forward = Number(v.seek_forward);
        if (!v.sensor) delete v.sensor;
        const autoChanged = v.auto !== this._config.auto;
        this._config = v;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
        if (autoChanged) this._form.schema = this._schema();
      });
      const credit = document.createElement("div");
      credit.className = "credit";
      credit.innerHTML = `<a href="https://domhouse.it" target="_blank" rel="noopener">Salvatore Lentini · DomHouse.it</a>`;
      this._root.append(this._form, credit);
      this.appendChild(this._root);
    }
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = {
      ...this._config,
      seek_back: String(this._config.seek_back),
      seek_forward: String(this._config.seek_forward),
    };
  }
}

customElements.define("domhouse-jellyfin-card", DomHouseJellyfinCard);
customElements.define("domhouse-jellyfin-card-editor", DomHouseJellyfinCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "domhouse-jellyfin-card",
  name: "DomHouse Jellyfin Card",
  description: "Client Jellyfin in riproduzione con copertina, avanzamento e comandi",
  preview: true,
  documentationURL: "https://domhouse.it",
});

console.info(
  `%c DOMHOUSE-JELLYFIN-CARD %c v${DJC_VERSION} `,
  "color:#fff;background:linear-gradient(90deg,#aa5cc3,#00a4dc);font-weight:700",
  "color:#00a4dc;background:#222"
);
