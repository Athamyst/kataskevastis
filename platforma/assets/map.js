/* Χάρτης OpenStreetMap. Φορτώνει μόνο όταν τον ανοίξει ο χρήστης, γιατί τότε ο browser του ζητά εικόνες από τρίτο server. */
(function () {
  var BASE = '/platforma/assets/vendor/leaflet-1.9.4/', loading;
  // Σημείο εκκίνησης ανά περιφερειακή ενότητα: [πλάτος, μήκος]
  var CENTERS = {
    'kentrikos-tomeas': [37.984, 23.728], 'voreios-tomeas': [38.05, 23.8], 'notios-tomeas': [37.92, 23.72], 'dytikos-tomeas': [38.02, 23.68],
    peiraias: [37.943, 23.647], 'anatoliki-attiki': [38.0, 23.9], 'dytiki-attiki': [38.05, 23.5], 'nisoi-attikis': [37.75, 23.45],
    drama: [41.15, 24.147], evros: [40.85, 25.876], thasos: [40.78, 24.71], kavala: [40.937, 24.412], xanthi: [41.135, 24.888], rodopi: [41.119, 25.405],
    thessaloniki: [40.64, 22.944], imathia: [40.524, 22.202], kilkis: [40.993, 22.875], pella: [40.802, 22.047], pieria: [40.272, 22.509], serres: [41.09, 23.549], chalkidiki: [40.37, 23.44],
    grevena: [40.084, 21.427], kastoria: [40.517, 21.268], kozani: [40.3, 21.789], florina: [40.782, 21.41],
    arta: [39.16, 20.985], thesprotia: [39.503, 20.266], ioannina: [39.665, 20.853], preveza: [38.956, 20.751],
    karditsa: [39.364, 21.921], larisa: [39.639, 22.419], magnisia: [39.361, 22.943], sporades: [39.16, 23.62], trikala: [39.555, 21.768],
    zakynthos: [37.787, 20.9], ithaki: [38.365, 20.72], kerkyra: [39.62, 19.92], kefallinia: [38.18, 20.57], lefkada: [38.83, 20.705],
    aitoloakarnania: [38.624, 21.41], achaia: [38.246, 21.735], ileia: [37.675, 21.441],
    voiotia: [38.436, 22.876], evvoia: [38.464, 23.603], evrytania: [38.913, 21.795], fthiotida: [38.9, 22.434], fokida: [38.527, 22.377],
    argolida: [37.568, 22.806], arkadia: [37.51, 22.373], korinthia: [37.939, 22.932], lakonia: [37.074, 22.43], messinia: [37.039, 22.114],
    ikaria: [37.6, 26.16], lesvos: [39.107, 26.555], limnos: [39.9, 25.2], samos: [37.755, 26.976], chios: [38.368, 26.136],
    andros: [37.835, 24.9], thira: [36.417, 25.432], kalymnos: [36.95, 26.985], karpathos: [35.51, 27.21], 'kea-kythnos': [37.5, 24.37], kos: [36.893, 27.288],
    milos: [36.73, 24.43], mykonos: [37.447, 25.35], naxos: [37.08, 25.45], paros: [37.08, 25.17], rodos: [36.4, 28.2], syros: [37.43, 24.92], tinos: [37.59, 25.13],
    irakleio: [35.339, 25.144], lasithi: [35.19, 25.717], rethymno: [35.365, 24.482], chania: [35.514, 24.018]
  };

  function load() {
    return loading = loading || new Promise(function (done, failed) {
      var css = document.createElement('link'), js = document.createElement('script');
      css.rel = 'stylesheet';
      css.href = BASE + 'leaflet.css';
      js.src = BASE + 'leaflet.js';
      js.onload = done;
      js.onerror = function () { loading = null; js.remove(); failed(new Error('map')); };
      document.head.append(css, js);
    });
  }
  async function create(el, center, zoom) {
    await load();
    var map = L.map(el, { zoomControl: false, minZoom: 6, maxBounds: [[33, 17], [43.5, 32]], maxBoundsViscosity: 1 }).setView(center, zoom);
    map.attributionControl.setPrefix(false);
    L.control.zoom({ zoomInTitle: 'Μεγέθυνση', zoomOutTitle: 'Σμίκρυνση' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);
    return map;
  }
  function round(p) { return { lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 }; }

  window.PLATFORM_MAP = {
    // Επιλογή σημείου. Το onPick παίρνει {lat, lng} ή null.
    picker: async function (el, area, onPick) {
      var map = await create(el, CENTERS[area] || [38.6, 23.6], CENTERS[area] ? 11 : 6), marker;
      function set(p) {
        p = p && round(p);
        if (!p) { if (marker) marker.remove(); marker = null; onPick(null); return; }
        if (!marker) {
          marker = L.marker(p, { draggable: true, alt: 'Τοποθεσία έργου' }).addTo(map);
          marker.on('dragend', function () { set(marker.getLatLng()); });
        }
        marker.setLatLng(p);
        onPick(p);
      }
      map.on('click', function (e) { set(e.latlng); });
      return {
        set: function (p) { set(p); map.setView(p, 16); },
        pickCenter: function () { set(map.getCenter()); },
        clear: function () { set(null); },
        moveTo: function (key) { if (!marker && CENTERS[key]) map.setView(CENTERS[key], 11); }
      };
    },
    show: async function (el, p) {
      var map = await create(el, p, 15);
      L.marker(p, { alt: 'Τοποθεσία έργου' }).addTo(map);
      L.circle(p, { radius: 100, color: '#c9520d', weight: 2 }).addTo(map);
    }
  };
})();
