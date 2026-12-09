import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ISTANBUL_CENTER } from '../../utils/categories';
import { pinIcon } from './pins';

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const round = (n) => Math.round(n * 1e6) / 1e6;

/** Click the map or drag the pin to set the business location. `value` is { lat, lng } or null. */
export default function LocationPicker({ value, onChange, color = '#4f46e5' }) {
  const { t } = useTranslation();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const start = value ? [value.lat, value.lng] : ISTANBUL_CENTER;
    const map = L.map(containerRef.current, { center: start, zoom: value ? 15 : 11 });
    L.tileLayer(TILE_URL, { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 }).addTo(map);
    map.on('click', (e) => onChangeRef.current({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) }));
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // The map is created once; later value changes are synced by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const at = [value.lat, value.lng];
    if (!markerRef.current) {
      const marker = L.marker(at, { draggable: true, icon: pinIcon(color), keyboard: true, title: t('settings.dragToAdjust') }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        onChangeRef.current({ lat: round(p.lat), lng: round(p.lng) });
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(at);
    }
    if (!map.getBounds().contains(at)) map.panTo(at);
  }, [value, color, t]);

  useEffect(() => {
    markerRef.current?.setIcon(pinIcon(color));
  }, [color]);

  return <div ref={containerRef} className="z-0 h-64 w-full overflow-hidden rounded-xl border border-slate-200" role="region" aria-label={t('settings.pickLocation')} />;
}
