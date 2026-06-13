const CITY_COORDS = {
  tegucigalpa: [14.0818, -87.2068],
  "san pedro sula": [15.5042, -88.025],
  "la ceiba": [15.7597, -86.7822],
  choluteca: [13.3, -87.1833],
  comayagua: [14.45, -87.6333],
  danli: [14.0333, -86.5833],
  siguatepeque: [14.6, -87.8333],
  juticalpa: [14.6667, -86.2167],
  "santa rosa de copan": [14.7667, -88.7792],
  "puerto cortes": [15.8833, -87.9333],
  yoro: [15.1333, -87.1333],
  olanchito: [15.4833, -86.5833],
  "el progreso": [15.4, -87.8],
  tocoa: [15.6833, -86],
  catacamas: [14.8333, -85.9167],
};

const DEFAULT_CENTER = [14.8, -86.5];

function normalizeCity(ciudad) {
  return String(ciudad || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function hashSeed(seed) {
  let hash = 0;
  const value = String(seed);
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function coordsForCity(ciudad, seed = "") {
  const key = normalizeCity(ciudad);
  const base = CITY_COORDS[key] || DEFAULT_CENTER;
  const hash = hashSeed(seed || key);
  const offsetLat = ((hash % 100) - 50) / 4000;
  const offsetLng = (((hash >> 8) % 100) - 50) / 4000;

  return {
    latitud: Number((base[0] + offsetLat).toFixed(6)),
    longitud: Number((base[1] + offsetLng).toFixed(6)),
  };
}

module.exports = {
  CITY_COORDS,
  DEFAULT_CENTER,
  normalizeCity,
  coordsForCity,
};
