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
};

const GOMA: L.LatLngExpression = [-1.67, 29.222];

export function ProfessionalMap({ professionals, clientLocation }: Props) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!elementRef.current || mapRef.current) return;
    const map = L.map(elementRef.current, { scrollWheelZoom: false }).setView(GOMA, 13);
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
      const marker = L.circleMarker(point, {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: '#0d5ebd',
        fillOpacity: 1,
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

  return <div ref={elementRef} className="h-[420px] w-full rounded-2xl" role="application" aria-label="Carte des professionnels qui partagent leur emplacement" />;
}
