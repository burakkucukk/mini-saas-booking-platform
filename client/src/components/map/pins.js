import L from 'leaflet';

/** Teardrop pin as a Leaflet divIcon, so no external marker images are needed. */
export function pinIcon(color) {
  return L.divIcon({
    className: 'pin-icon',
    iconSize: [34, 42],
    iconAnchor: [17, 40],
    popupAnchor: [0, -36],
    html: `<svg width="34" height="42" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 4px rgba(15,23,42,.35))">
      <path d="M17 1C8.7 1 2 7.5 2 15.6 2 26 17 41 17 41s15-15 15-25.4C32 7.5 25.3 1 17 1z" fill="${color}" stroke="#fff" stroke-width="2"/>
      <circle cx="17" cy="15.5" r="5.5" fill="#fff"/></svg>`,
  });
}
