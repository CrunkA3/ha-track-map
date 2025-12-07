import {
  LitElement,
  html,
  css,
} from "https://cdn.jsdelivr.net/gh/lit/dist@3/core/lit-core.min.js";

export default class Logger {
  static _debugEnabled = false;

  static enableDebug() {
    Logger._debugEnabled = true;
    Logger.debug("Debug enabled.");
  }

  static debug(...args) {
    if (!Logger._debugEnabled) return;
    if (args.length === 1) {
      console.debug("[HaMapCard] " + args[0]);
      return;
    } else {
      console.debug(...args);
    }
  }

  static isDebugEnabled() {
    return Logger._debugEnabled;
  }

  static error(...args) {
    console.error(...args);
  }

  static warn(...args) {
    console.warn(...args);
  }

  static info(...args) {
    console.info(...args);
  }
}

class TrackMap extends LitElement {
  static get properties() {
    return {
      hass: {},
      config: {},
    };
  }

  setupNeeded = true;

  //set hass(hass) {
  //  this.hass = hass;
  //}

  setup() {
    Logger.debug("[MapCard] Setting up map card");

    this.themeMode = this._config.themeMode;
    this.map = this._setupMap();

    // redraw the map every time it resizes
    this.resizeObserver = this._setupResizeObserver();

    try {
      this.setupNeeded = false;
      this.render();
      this.hasError = false;
    } catch (e) {
      this.hasError = true;
      this.hadError = true;
      Logger.error(e);
      // HaMapUtilities.renderWarningOnMap(this.map, "Error found in first run, check Console");
    }
    Logger.debug("[MapCard] Map card setup complete");
  }

  firstUpdated() {
    this.setup();
  }

  render() {
    if (this.map) {
      if (this.setupNeeded) {
        this.setup();
      }

      const entity = this.hass.states[this._config.entity];
      const coords = entity.attributes[this._config.trackAttribute];

      // Markers
      if (this._markers) {
        this._markers.forEach(marker => this.map.removeLayer(marker));
      }
      coords.forEach(coord => {
        L.marker(coord).addTo(this.map);
      });

      // Track
      if (this._polyline) {
        this.map.removeLayer(this._polyline);
      }
      this._polyline = L.polyline(coords, {color: 'red'}).addTo(this.map);
      this.map.fitBounds(this._polyline.getBounds());

      if (!this.hasError && this.hadError) {
        HaMapUtilities.removeWarningOnMap(
          this.map,
          "Error found, check Console"
        );
        HaMapUtilities.removeWarningOnMap(
          this.map,
          "Error found in first run, check Console"
        );
        this.hadError = false;
      }
    }

    return html`
      <link rel="stylesheet" href="/static/images/leaflet/leaflet.css" />
      <ha-card header="${this._config.title}">
        <div id="mapContainer">
          <div id="map" style="min-height: ${this._config.mapHeight}px">
            <ha-icon-button
              label="Reset focus"
              style="${this._isDarkMode()
                ? "color:#ffffff;"
                : "color:#000000;"} position: absolute; top: 75px; left: 3px; z-index: 1;"
              @click=${this._fitMap}
              tabindex="0"
            >
              <ha-icon icon="mdi:image-filter-center-focus"></ha-icon>
            </ha-icon-button>
          </div>
        </div>
      </ha-card>
    `;
  }

  _setupResizeObserver() {
    if (this.resizeObserver) {
      return this.resizeObserver;
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (entry.target === this.map?.getContainer()) {
          this.map?.invalidateSize();
          this.initialViewRenderService?.setup();
        }
      }
    });

    resizeObserver.observe(this.map.getContainer());
    return resizeObserver;
  }

  /** @returns {L.Map} Leaflet Map */
  _setupMap() {
    const L = window.L;

    L.Icon.Default.imagePath = "/static/images/leaflet/images/";

    const mapEl = this.shadowRoot.querySelector("#map");
    let map = L.map(mapEl, this._config.mapOptions).setView(
      [48.89263984397605, 11.413239868191047],
      13
    );

    // Add dark class if darkmode
    this._isDarkMode()
      ? mapEl.classList.add("dark")
      : mapEl.classList.add("light");

    let tileUrl = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    let layer = new L.tileLayer(tileUrl, {
      attribution: "© OpenStreetMap contributors",
    });
    map.addLayer(layer);
    return map;
  }

  // The user supplied configuration. Throw an exception and Home Assistant
  // will render an error card.
  setConfig(config) {
    if (!config.entity) {
      throw new Error("You need to define an entity");
    }
    if (!config.trackAttribute) {
      throw new Error("You need to define an trackAttribute");
    }
    this._config = config;
    this.setupNeeded = true;
  }

  // The height of your card. Home Assistant uses this to automatically
  // distribute all cards over the available columns in masonry view
  getCardSize() {
    return 3;
  }

  // The rules for sizing your card in the grid in sections view
  getGridOptions() {
    return {
      rows: 3,
      columns: 6,
      min_rows: 3,
      max_rows: 3,
    };
  }

  _isDarkMode() {
    return (
      this.themeMode === "dark" ||
      (this.themeMode === "auto" && Boolean(this.hass.themes.darkMode))
    );
  }

  static get styles() {
    return css`
      ha-card {
        height: 100%;
        display: flex;
        width: 100%;
        flex-direction: column;
        overflow: hidden;
      }

      #mapContainer {
        border-radius: var(--ha-card-border-radius, 12px);
        overflow: hidden;
        z-index: 0;
        height: 100%;
        width: 100%;
      }

      #map {
        height: 100%;
      }
    `;
  }
}
customElements.define("track-map", TrackMap);
