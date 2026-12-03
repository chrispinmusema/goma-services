import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type MapProfessional = {
  profile_id: string;
  display_name: string;
  category_name: string;
  neighborhood: string | null;
  latitude: number;
  longitude: number;
};

type Props = {
  professionals: MapProfessional[];
  clientLocation?: { latitude: number; longitude: number } | null;
  className?: string;
};

const GOMA: L.LatLngExpression = [-1.67, 29.222];

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!);
}

function professionalPin(name: string) {
  return L.divIcon({
    className: 'professional-map-marker',
    iconSize: [180, 72],
    iconAnchor: [90, 70],
    html: `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;width:180px;transform:translateY(1px)"><span style="max-width:176px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:999px;background:#fff;color:#183451;padding:3px 9px;font:700 12px/18px system-ui,sans-serif;box-shadow:0 1px 6px #18345155">${escapeHtml(name)}</span><svg width="36" height="46" viewBox="0 0 36 46" aria-hidden="true" style="filter:drop-shadow(0 2px 3px #18345166)"><path d="M18 2C8.6 2 2 8.7 2 17.5c0 11.2 16 26.3 16 26.3s16-15.1 16-26.3C34 8.7 27.4 2 18 2Z" fill="#0d5ebd" stroke="#fff" stroke-width="3"/><circle cx="18" cy="17" r="6" fill="#fff"/></svg></div>`,
  });
}

export function ProfessionalMap({ professionals, clientLocation, className }: Props) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!elementRef.current || mapRef.current) return;
    const map = L.map(elementRef.current, { scrollWheelZoom: false, zoomControl: false }).setView(GOMA, 13);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const resize = window.setTimeout(() => map.invalidateSize(), 100);
    return () => {
      window.clearTimeout(resize);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points: L.LatLng[] = [];

    professionals.forEach((professional) => {
      const point = L.latLng(professional.latitude, professional.longitude);
      points.push(point);
      const marker = L.marker(point, {
        icon: professionalPin(professional.display_name),
        title: professional.display_name,
        alt: `Position de ${professional.display_name}`,
      }).addTo(layer);
      const popup = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = professional.display_name;
      const trade = document.createElement('div');
      trade.textContent = professional.category_name;
      const neighborhood = document.createElement('div');
      neighborhood.textContent = professional.neighborhood ?? 'Goma';
      const link = document.createElement('a');
      link.href = `/professionnels/${encodeURIComponent(professional.profile_id)}`;
      link.textContent = 'Voir le profil';
      link.className = 'professional-map-popup-link';
      popup.append(name, trade, neighborhood, link);
      marker.bindPopup(popup);
    });

    if (clientLocation) {
      const point = L.latLng(clientLocation.latitude, clientLocation.longitude);
      points.push(point);
      L.circleMarker(point, {
        radius: 8,
        color: '#ffffff',
        weight: 3,
        fillColor: '#16a05b',
        fillOpacity: 1,
      }).bindPopup('Votre position').addTo(layer);
    }

    if (points.length > 1) map.fitBounds(L.latLngBounds(points).pad(0.18), { maxZoom: 15 });
    else if (points.length === 1) map.setView(points[0], 15);
    else map.setView(GOMA, 13);
    window.setTimeout(() => map.invalidateSize(), 50);
  }, [professionals, clientLocation]);

  return <div ref={elementRef} className={className ?? 'h-[420px] w-full rounded-2xl'} role="application" aria-label="Carte des professionnels qui partagent leur emplacement" />;
}
