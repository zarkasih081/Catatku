import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { Crosshair, Layers, Loader2, MapPin, Navigation, X } from 'lucide-react';
import type { RoutePoint } from '../types';
import { reverseGeocodeStreet } from '../utils/geo';
import type { ReverseGeocodeResult } from '../utils/geo';

interface RunningMapProps {
  routePoints: RoutePoint[];
  currentPosition: { lat: number; lng: number } | null;
  currentStreet: ReverseGeocodeResult | null;
  isTracking: boolean;
  isPaused?: boolean;
  isViewingHistory: boolean;
  viewingTitle?: string;
  onRequestLocation: () => void;
  onExitHistoryView?: () => void;
  locatingGps: boolean;
  darkMode?: boolean;
  heightClassName?: string;
  topRightOverlay?: React.ReactNode;
}

const DEFAULT_CENTER = { lat: -6.2088, lng: 106.8456 };

function RoutePolyline({
  points,
  highContrast,
}: {
  points: RoutePoint[];
  highContrast: boolean;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const haloRef = useRef<google.maps.Polyline | null>(null);
  const coreRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    const haloColor = highContrast ? '#141816' : '#FAF8F4';
    const haloOpacity = highContrast ? 0.88 : 0.84;
    const coreColor = highContrast ? '#5ED0A8' : '#356857';

    if (!haloRef.current) {
      haloRef.current = new mapsLib.Polyline({
        strokeColor: haloColor,
        strokeOpacity: haloOpacity,
        strokeWeight: 9,
        geodesic: true,
        zIndex: 1,
        map,
      });
    } else {
      haloRef.current.setOptions({
        strokeColor: haloColor,
        strokeOpacity: haloOpacity,
      });
    }

    if (!coreRef.current) {
      coreRef.current = new mapsLib.Polyline({
        strokeColor: coreColor,
        strokeOpacity: 0.98,
        strokeWeight: 5,
        geodesic: true,
        zIndex: 2,
        map,
      });
    } else {
      coreRef.current.setOptions({
        strokeColor: coreColor,
      });
    }

    const path = points.map((p) => ({ lat: p.lat, lng: p.lng }));
    const visibleMap = points.length >= 2 ? map : null;
    haloRef.current.setPath(path);
    haloRef.current.setMap(visibleMap);
    coreRef.current.setPath(path);
    coreRef.current.setMap(visibleMap);

    return () => {
      if (haloRef.current) haloRef.current.setMap(null);
      if (coreRef.current) coreRef.current.setMap(null);
    };
  }, [map, mapsLib, points, highContrast]);

  useEffect(() => {
    return () => {
      if (haloRef.current) {
        haloRef.current.setMap(null);
        haloRef.current = null;
      }
      if (coreRef.current) {
        coreRef.current.setMap(null);
        coreRef.current = null;
      }
    };
  }, []);

  return null;
}

function MapTypeSync({ mapType }: { mapType: 'roadmap' | 'hybrid' }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);
  return null;
}

function MapCameraSync({
  currentPosition,
  routePoints,
  autoFollow,
  isViewingHistory,
  recenterTick,
}: {
  currentPosition: { lat: number; lng: number } | null;
  routePoints: RoutePoint[];
  autoFollow: boolean;
  isViewingHistory: boolean;
  recenterTick: number;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  // Follow user smoothly at street-readable zoom (17) while tracking (unless user manually panned) or when recenter is tapped
  useEffect(() => {
    if (!map || !currentPosition || isViewingHistory) return;
    if (autoFollow || recenterTick > 0) {
      map.panTo(currentPosition);
      const currentZoom = map.getZoom() ?? 15;
      if (currentZoom < 16) {
        map.setZoom(17);
      }
    }
  }, [map, currentPosition, autoFollow, isViewingHistory, recenterTick]);

  // Fit bounds when inspecting a saved GPS route
  useEffect(() => {
    if (!map || !coreLib || !isViewingHistory || routePoints.length === 0) return;
    if (routePoints.length === 1) {
      map.panTo({ lat: routePoints[0].lat, lng: routePoints[0].lng });
      map.setZoom(17);
      return;
    }
    const bounds = new coreLib.LatLngBounds();
    for (const pt of routePoints) {
      bounds.extend({ lat: pt.lat, lng: pt.lng });
    }
    map.fitBounds(bounds, 56);
  }, [map, coreLib, isViewingHistory, routePoints]);

  return null;
}

function MapStatusOverlay() {
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-20 bg-[#F1EDE4]/95 dark:bg-[#191F1C]/95 flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#B04437] mb-2" />
        <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
          Peta Google Maps belum dapat dimuat
        </p>
        <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-1 max-w-sm leading-relaxed">
          Periksa koneksi internet atau batas kuota kunci Google Maps Platform Anda. Anda tetap bisa mencatat olahraga secara manual.
        </p>
      </div>
    );
  }

  return null;
}

export function RunningMap({
  routePoints,
  currentPosition,
  currentStreet,
  isTracking,
  isPaused = false,
  isViewingHistory,
  viewingTitle,
  onRequestLocation,
  onExitHistoryView,
  locatingGps,
  darkMode = false,
  heightClassName = 'h-[400px] sm:h-[470px] lg:h-[520px]',
  topRightOverlay,
}: RunningMapProps) {
  const [apiKey, setApiKey] = useState<string>(() => {
    return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  });
  const [loadingKey, setLoadingKey] = useState<boolean>(
    () => !import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  );
  const [recenterTick, setRecenterTick] = useState(0);
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [userPanned, setUserPanned] = useState(false);

  // Tap-on-road inspector state so user can read ANY street name on the map
  const [inspectedPoint, setInspectedPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [inspectedStreet, setInspectedStreet] = useState<ReverseGeocodeResult | null>(null);
  const [inspectingRoad, setInspectingRoad] = useState(false);
  const inspectReqIdRef = useRef(0);

  // Resume auto-follow automatically whenever a new tracking session starts
  useEffect(() => {
    if (isTracking) {
      setUserPanned(false);
    }
  }, [isTracking]);

  useEffect(() => {
    if (apiKey) {
      setLoadingKey(false);
      return;
    }
    let cancelled = false;
    fetch('/api/maps/config')
      .then((res) => (res.ok ? res.json() : { apiKey: '' }))
      .then((data: { apiKey?: string }) => {
        if (!cancelled) {
          setApiKey(data.apiKey || '');
          setLoadingKey(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingKey(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  const handleMapClick = useCallback(async (ev: MapMouseEvent) => {
    const latLng = ev.detail.latLng;
    if (!latLng) return;
    const reqId = ++inspectReqIdRef.current;
    const coords = { lat: latLng.lat, lng: latLng.lng };
    setInspectedPoint(coords);
    setInspectingRoad(true);
    const result = await reverseGeocodeStreet(coords.lat, coords.lng);
    if (inspectReqIdRef.current !== reqId) return;
    setInspectedStreet(
      result || {
        streetName: 'Koordinat dipilih',
        areaName: '',
        formattedAddress: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
      }
    );
    setInspectingRoad(false);
  }, []);

  const handleRecenterClick = () => {
    setUserPanned(false);
    if (currentPosition) {
      setRecenterTick((t) => t + 1);
    }
    onRequestLocation();
  };

  const startPoint = routePoints.length > 0 ? routePoints[0] : null;
  const endPoint =
    isViewingHistory && routePoints.length > 1
      ? routePoints[routePoints.length - 1]
      : null;
  const initialCenter =
    currentPosition || (startPoint ? { lat: startPoint.lat, lng: startPoint.lng } : DEFAULT_CENTER);

  if (loadingKey) {
    return (
      <div
        className={`${heightClassName} w-full rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/8 dark:border-white/8 flex flex-col items-center justify-center gap-2.5 text-sm text-[#666E67] dark:text-[#99A39B]`}
      >
        <Loader2 className="w-6 h-6 animate-spin text-[#356857] dark:text-[#88CBB1]" />
        <span>Menyiapkan peta interaktif Google Maps...</span>
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div
        className={`${heightClassName} w-full rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/8 dark:border-white/8 flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-8 h-8 text-[#356857] dark:text-[#88CBB1] mb-2" />
        <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
          Kunci Google Maps Platform belum terdeteksi
        </p>
        <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-1 max-w-sm leading-relaxed">
          Pastikan kunci Google Maps sudah aktif di pengaturan proyek agar peta jalan interaktif dapat tampil. Pencatatan manual tetap tersedia.
        </p>
      </div>
    );
  }

  const activeStreetDisplay = inspectedStreet || currentStreet;
  const highContrastPolyline = darkMode || mapType === 'hybrid';
  const showFollowResume = isTracking && userPanned;

  return (
    <div
      className={`relative ${heightClassName} w-full rounded-3xl overflow-hidden border border-[#2A261F]/10 dark:border-white/10 bg-[#EAE6DC] dark:bg-[#1A211D] shadow-[0_2px_12px_rgba(35,40,36,0.06)] transition-[height] duration-300`}
    >
      <APIProvider
        apiKey={apiKey}
        language="id"
        region="ID"
        libraries={['marker', 'maps', 'core']}
      >
        <GoogleMap
          mapId="DEMO_MAP_ID"
          colorScheme={darkMode ? 'DARK' : 'LIGHT'}
          defaultCenter={initialCenter}
          defaultZoom={16}
          gestureHandling={isTracking ? 'greedy' : 'cooperative'}
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          zoomControl={true}
          onClick={handleMapClick}
          onDragstart={() => {
            if (isTracking) setUserPanned(true);
          }}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          className="w-full h-full"
        >
          <MapTypeSync mapType={mapType} />
          <RoutePolyline points={routePoints} highContrast={highContrastPolyline} />

          <MapCameraSync
            currentPosition={currentPosition}
            routePoints={routePoints}
            autoFollow={isTracking && !isPaused && !userPanned}
            isViewingHistory={isViewingHistory}
            recenterTick={recenterTick}
          />

          {/* Start point marker */}
          {startPoint && (
            <AdvancedMarker
              position={{ lat: startPoint.lat, lng: startPoint.lng }}
              title="Titik Mulai"
            >
              <div className="h-8 w-8 rounded-full bg-[#356857] border-[3px] border-[#FAF8F4] shadow-md flex items-center justify-center text-[11px] font-bold text-white">
                M
              </div>
            </AdvancedMarker>
          )}

          {/* Finish point marker (when viewing saved history) */}
          {endPoint && (
            <AdvancedMarker
              position={{ lat: endPoint.lat, lng: endPoint.lng }}
              title="Titik Selesai"
            >
              <div className="h-8 w-8 rounded-full bg-[#B04437] border-[3px] border-[#FAF8F4] shadow-md flex items-center justify-center text-[11px] font-bold text-white">
                S
              </div>
            </AdvancedMarker>
          )}

          {/* Modern live GPS position beacon */}
          {currentPosition && !isViewingHistory && (
            <AdvancedMarker position={currentPosition} title="Posisi Anda Saat Ini">
              <div className="relative flex items-center justify-center w-10 h-10">
                {isTracking && !isPaused && (
                  <span className="absolute inset-0 rounded-full bg-[#356857]/35 animate-gps-beacon" />
                )}
                <span className="absolute w-7 h-7 rounded-full bg-[#356857]/20" />
                <div className="relative w-5 h-5 rounded-full bg-[#356857] border-[3px] border-white shadow-md flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
              </div>
            </AdvancedMarker>
          )}

          {/* Inspected road pin (when user taps any street to read its name) */}
          {inspectedPoint && (
            <AdvancedMarker position={inspectedPoint} title="Jalan yang Dipilih">
              <Pin
                background="#4E6E87"
                borderColor="#294052"
                glyphColor="#FFFFFF"
                scale={0.92}
              />
            </AdvancedMarker>
          )}
        </GoogleMap>

        <MapStatusOverlay />
      </APIProvider>

      {/* Top Controls Overlay: Clean Peta/Satelit Toggle + Desktop-Only Optional Overlay */}
      <div className="absolute top-3.5 left-3.5 right-3.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center p-1 rounded-2xl bg-[#FAF8F4]/92 dark:bg-[#191F1C]/92 backdrop-blur-md border border-[#2A261F]/10 dark:border-white/10 shadow-sm">
          <button
            type="button"
            onClick={() => setMapType('roadmap')}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              mapType === 'roadmap'
                ? 'bg-[#356857] text-white'
                : 'text-[#4F5852] dark:text-[#B4BEB7] hover:text-[#232824] dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Peta</span>
          </button>
          <button
            type="button"
            onClick={() => setMapType('hybrid')}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mapType === 'hybrid'
                ? 'bg-[#356857] text-white'
                : 'text-[#4F5852] dark:text-[#B4BEB7] hover:text-[#232824] dark:hover:text-white'
            }`}
          >
            Satelit
          </button>
        </div>

        {topRightOverlay && (
          <div className="pointer-events-auto hidden sm:flex items-center gap-2">
            {topRightOverlay}
          </div>
        )}
      </div>

      {/* Saved Route Banner (when inspecting history) */}
      {isViewingHistory && viewingTitle && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-10 max-w-[90%] rounded-2xl bg-[#232824]/90 dark:bg-[#141816]/92 text-[#FAF8F4] px-3.5 py-2 shadow-lg backdrop-blur-md flex items-center gap-2.5 text-xs">
          <Navigation className="w-3.5 h-3.5 text-[#88CBB1] shrink-0" />
          <span className="truncate font-medium">Rute: {viewingTitle}</span>
          {onExitHistoryView && (
            <button
              type="button"
              onClick={onExitHistoryView}
              className="ml-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-0.5 text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Bottom Floating Street Reader & Locate Me Controls */}
      <div className="absolute bottom-3.5 left-3.5 right-14 z-10 flex items-end justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto max-w-[calc(100%-60px)] sm:max-w-sm rounded-2xl bg-[#FAF8F4]/92 dark:bg-[#191F1C]/92 backdrop-blur-md border border-[#2A261F]/10 dark:border-white/10 px-3.5 py-2.5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#356857] dark:text-[#88CBB1] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {inspectedPoint
                    ? 'Jalan yang Dipilih'
                    : isTracking
                    ? 'Lokasi Saat Ini'
                    : 'Info Jalan Peta'}
                </span>
              </p>
              {inspectingRoad ? (
                <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Membaca nama jalan...
                </p>
              ) : activeStreetDisplay ? (
                <>
                  <p className="text-xs sm:text-sm font-semibold text-[#232824] dark:text-[#ECEFE9] leading-snug mt-0.5 truncate">
                    {activeStreetDisplay.streetName}
                  </p>
                  {activeStreetDisplay.areaName && (
                    <p className="text-[11px] text-[#666E67] dark:text-[#99A39B] truncate">
                      {activeStreetDisplay.areaName}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5 leading-snug">
                  Ketuk titik di peta untuk membaca nama jalan, atau tekan Lokasi Saya.
                </p>
              )}
            </div>
            {inspectedPoint && (
              <button
                type="button"
                onClick={() => {
                  inspectReqIdRef.current += 1;
                  setInspectingRoad(false);
                  setInspectedPoint(null);
                  setInspectedStreet(null);
                }}
                className="min-h-[30px] min-w-[30px] rounded-xl flex items-center justify-center text-[#666E67] dark:text-[#99A39B] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Tutup info jalan"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleRecenterClick}
          disabled={locatingGps}
          className={`pointer-events-auto min-h-[44px] px-3.5 rounded-2xl backdrop-blur-md border shadow-sm text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
            showFollowResume
              ? 'bg-[#356857] border-[#356857] text-white hover:bg-[#295345]'
              : 'bg-[#FAF8F4]/92 dark:bg-[#191F1C]/92 border-[#2A261F]/10 dark:border-white/10 text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#252D28]'
          }`}
          title={showFollowResume ? 'Kembali ikuti posisi GPS Anda' : 'Pusatkan ke lokasi GPS saya'}
        >
          {locatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#356857] dark:text-[#88CBB1]" />
          ) : (
            <Crosshair
              className={`w-4 h-4 ${
                showFollowResume ? 'text-white' : 'text-[#356857] dark:text-[#88CBB1]'
              }`}
            />
          )}
          <span className={showFollowResume ? 'inline' : 'hidden sm:inline'}>
            {showFollowResume ? 'Ikuti Posisi' : 'Lokasi Saya'}
          </span>
        </button>
      </div>
    </div>
  );
}
