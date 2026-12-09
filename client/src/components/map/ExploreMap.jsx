import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import 'leaflet/dist/leaflet.css';
import { ISTANBUL_CENTER, categoryMeta } from '../../utils/categories';
import { formatPrice } from '../../utils/format';
import { pinIcon } from './pins';

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function popupHtml(b) {
  const meta = categoryMeta(b.category);
  const rows = [
    `<span style="display:inline-block;margin-bottom:6px;padding:2px 8px;border-radius:999px;background:${meta.pin}1a;color:${meta.pin};font-size:11px;font-weight:600">${meta.label}</span>`,
    `<div style="font-size:14px;font-weight:700;color:#0f172a;line-height:1.3">${escapeHtml(b.name)}</div>`,
  ];
  const sub = [b.distanceKm != null ? i18n.t('explore.kmAway', { distance: b.distanceKm }) : null, b.startingPrice != null ? `${i18n.t('explore.from')} ${formatPrice(b.startingPrice)}` : null].filter(Boolean);
  if (sub.length) rows.push(`<div style="margin-top:2px;font-size:12px;color:#64748b">${escapeHtml(sub.join(' · '))}</div>`);
  rows.push(
    `<a href="/book/${encodeURIComponent(b.slug)}" data-book="${escapeHtml(b.slug)}" style="display:block;margin-top:10px;padding:8px 12px;border-radius:10px;background:#4f46e5;color:#fff;text-align:center;font-size:13px;font-weight:600;text-decoration:none">${i18n.t('explore.bookNow')}</a>`
  );
  return `<div style="min-width:170px">${rows.join('')}</div>`;
}

/** Leaflet + OpenStreetMap map showing one pin per business. `userPoint` ({lat,lng}) adds a "you are here" dot. */
export default function ExploreMap({ businesses, userPoint, className = '' }) {
  const { t, i18n: i18nInstance } = useTranslation();
  const language = i18nInstance.language;
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    const map = L.map(containerRef.current, { center: ISTANBUL_CENTER, zoom: 11, scrollWheelZoom: true });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Popup links navigate client-side instead of reloading the app.
    const onClick = (e) => {
      const link = e.target.closest?.('a[data-book]');
      if (!link || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      navigate(`/book/${link.dataset.book}`);
    };
    containerRef.current.addEventListener('click', onClick);
    const container = containerRef.current;

    return () => {
      container.removeEventListener('click', onClick);
      map.remove();
      mapRef.current = null;
    };
  }, [navigate]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    layer.clearLayers();
    userRef.current?.remove();
    userRef.current = null;

    const points = [];
    businesses.forEach((b) => {
      if (b.latitude == null || b.longitude == null) return;
      const at = [Number(b.latitude), Number(b.longitude)];
      points.push(at);
      L.marker(at, { icon: pinIcon(categoryMeta(b.category).pin), title: b.name, keyboard: true }).bindPopup(popupHtml(b)).addTo(layer);
    });

    if (userPoint) {
      const at = [userPoint.lat, userPoint.lng];
      points.push(at);
      userRef.current = L.circleMarker(at, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip(t('explore.youAreHere')).addTo(map);
    }

    if (points.length) map.fitBounds(L.latLngBounds(points).pad(0.2), { maxZoom: 14, animate: false });
    else map.setView(ISTANBUL_CENTER, 11, { animate: false });
  }, [businesses, userPoint, language, t]);

  // The container can resize when the split layout toggles.
  useEffect(() => {
    const ro = new ResizeObserver(() => mapRef.current?.invalidateSize());
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  return <div ref={containerRef} className={`z-0 ${className}`} role="region" aria-label={t('explore.mapLabel')} />;
}
