import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { Loader2, MapPin } from 'lucide-react';
import type { RoutePoint } from '../types';
import { reverseGeocodeStreet } from '../utils/geo';
import type { GpsSignalQuality, ReverseGeocodeResult } from '../utils/geo';
import {
  CATATKU_DARK_MAP_STYLES,
  CATATKU_LIGHT_MAP_STYLES,
  DEFAULT_MAP_CENTER,
  resolveProductionMapId,
} from './maps/mapStyles';
import { GpsAccuracyCircle, RoutePolyline } from './maps/RouteOverlay';
import {
  FinishRouteMarker,
  InspectedRoadMarker,
  StartRouteMarker,
  UserPositionMarker,
} from './maps/MapMarkers';
import { MapHeader } from './maps/MapHeader';
import { MapControls } from './maps/MapControls';

export interface RunningMapProps {
  activityLabel: string;
  routePoints: RoutePoint[];
  currentPosition: { lat: number; lng: number } | null;
  currentHeading?: number | null;
  gpsAccuracyMeters?: number | null;
  gpsSignal?: GpsSignalQuality;
  gpsStatus?: string;
  currentStreet: ReverseGeocodeResult | null;
  isTracking: boolean;
  isPaused?: boolean;
  isViewingHistory: boolean;
  viewingTitle?: string;
  viewingLocationLabel?: string;
  onRequestLocation: () => void;
  onExitHistoryView?: () => void;
  onNavigateHome?: () => void;
  onOpenSettings?: () => void;
  locatingGps: boolean;
  darkMode?: boolean;
  heightClassName?: string;
}

interface MapCameraHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitRoute: () => void;
  panToUser: () => void;
  resetCompass: () => void;
}

const MapCameraController = React.forwardRef<
  MapCameraHandle,
  {
    mapType: 'roadmap' | 'hybrid';
    darkMode: boolean;
    hasCloudMapId: boolean;
    currentPosition: { lat: number; lng: number } | null;
    routePoints: RoutePoint[];
    autoFollow: boolean;
    isViewingHistory: boolean;
    onHeadingChanged: (heading: number) => void;
  }
>(function MapCameraController(
  {
    mapType,
    darkMode,
    hasCloudMapId,
    currentPosition,
    routePoints,
    autoFollow,
    isViewingHistory,
    onHeadingChanged,
  },
  ref
) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  // Sync map type and client-side minimalist theme smoothly without remounting the map
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
    if (!hasCloudMapId) {
      map.setOptions({
        styles:
          mapType === 'roadmap'
            ? darkMode
              ? CATATKU_DARK_MAP_STYLES
              : CATATKU_LIGHT_MAP_STYLES
            : null,
      });
    }
  }, [map, mapType, darkMode, hasCloudMapId]);

  // Keep Compass icon synced with map camera rotation and clean up listener reliably
  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('heading_changed', () => {
      const h = map.getHeading();
      onHeadingChanged(typeof h === 'number' && Number.isFinite(h) ? h : 0);
    });
    return () => {
      listener.remove();
    };
  }, [map, onHeadingChanged]);

  const fitRouteBounds = useCallback(() => {
    if (!map || !coreLib || routePoints.length === 0) return;
    if (routePoints.length === 1) {
      map.panTo({ lat: routePoints[0].lat, lng: routePoints[0].lng });
      map.setZoom(17);
      return;
    }
    const bounds = new coreLib.LatLngBounds();
    for (const pt of routePoints) {
      bounds.extend({ lat: pt.lat, lng: pt.lng });
    }
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    map.fitBounds(bounds, {
      top: 92,
      right: 76,
      bottom: 84,
      left: isDesktop ? 424 : 36,
    });
  }, [map, coreLib, routePoints]);

  const panToUserPosition = useCallback(() => {
    if (!map || !currentPosition) return;
    map.panTo(currentPosition);
    const currentZoom = map.getZoom() ?? 15;
    if (currentZoom < 16) {
      map.setZoom(17);
    }
  }, [map, currentPosition]);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        if (!map) return;
        const z = map.getZoom() ?? 16;
        map.setZoom(Math.min(20, z + 1));
      },
      zoomOut: () => {
        if (!map) return;
        const z = map.getZoom() ?? 16;
        map.setZoom(Math.max(3, z - 1));
      },
      fitRoute: fitRouteBounds,
      panToUser: panToUserPosition,
      resetCompass: () => {
        if (!map) return;
        map.setHeading(0);
        map.setTilt(0);
        onHeadingChanged(0);
      },
    }),
    [map, fitRouteBounds, panToUserPosition, onHeadingChanged]
  );

  // Follow user smoothly while followGps is active
  useEffect(() => {
    if (!map || !currentPosition || isViewingHistory) return;
    if (autoFollow) {
      panToUserPosition();
    }
  }, [map, currentPosition, autoFollow, isViewingHistory, panToUserPosition]);

  // Auto-frame saved route bounds when opening a workout from history
  useEffect(() => {
    if (!isViewingHistory || routePoints.length === 0) return;
    fitRouteBounds();
  }, [isViewingHistory, routePoints, fitRouteBounds]);

  return null;
});

function MapStatusOverlay() {
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-20 bg-[#F7F8F5]/95 dark:bg-[#181F1C]/95 flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#C46B60] mb-2" />
        <p className="text-sm font-semibold text-[#344B40] dark:text-[#ECEFE9]">
          Peta Google Maps belum dapat dimuat
        </p>
        <p className="text-xs text-[#6B7069] dark:text-[#9AA49D] mt-1 max-w-sm leading-relaxed">
          Periksa koneksi internet atau batas kuota kunci Google Maps Platform Anda. Anda tetap bisa mencatat olahraga secara manual.
        </p>
      </div>
    );
  }

  return null;
}

export const RunningMap = React.memo(function RunningMap({
  activityLabel,
  routePoints,
  currentPosition,
  currentHeading = null,
  gpsAccuracyMeters = null,
  gpsSignal = 'idle',
  gpsStatus = 'Siap melacak rute GPS Anda',
  currentStreet,
  isTracking,
  isPaused = false,
  isViewingHistory,
  viewingTitle,
  viewingLocationLabel,
  onRequestLocation,
  onExitHistoryView,
  onNavigateHome,
  onOpenSettings,
  locatingGps,
  darkMode = false,
  heightClassName = 'h-[54svh] min-h-[380px] max-h-[520px] lg:h-[600px] xl:h-[640px]',
}: RunningMapProps) {
  const [apiKey, setApiKey] = useState<string>(() => {
    return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  });
  const [cloudMapId, setCloudMapId] = useState<string | null>(() =>
    resolveProductionMapId(import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)
  );
  const [loadingConfig, setLoadingConfig] = useState<boolean>(
    () => !import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  );
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [followGps, setFollowGps] = useState(true);
  const [mapHeading, setMapHeading] = useState(0);

  // Tap-on-road inspector state so user can read any street name on the map
  const [inspectedPoint, setInspectedPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [inspectedStreet, setInspectedStreet] = useState<ReverseGeocodeResult | null>(null);
  const [inspectingRoad, setInspectingRoad] = useState(false);
  const inspectReqIdRef = useRef(0);
  const cameraRef = useRef<MapCameraHandle | null>(null);

  // Re-enable Follow GPS automatically whenever a new tracking session starts
  useEffect(() => {
    if (isTracking) {
      setFollowGps(true);
    }
  }, [isTracking]);

  // Fetch browser Maps config (API key + optional production Cloud Map ID)
  useEffect(() => {
    if (apiKey && cloudMapId) {
      setLoadingConfig(false);
      return;
    }
    let cancelled = false;
    fetch('/api/maps/config')
      .then((res) => (res.ok ? res.json() : { apiKey: '', mapId: '' }))
      .then((data: { apiKey?: string; mapId?: string }) => {
        if (!cancelled) {
          if (!apiKey && data.apiKey) {
            setApiKey(data.apiKey);
          }
          const resolvedId = resolveProductionMapId(data.mapId);
          if (resolvedId) {
            setCloudMapId(resolvedId);
          }
          setLoadingConfig(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingConfig(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey, cloudMapId]);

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

  const handleClearInspected = useCallback(() => {
    inspectReqIdRef.current += 1;
    setInspectingRoad(false);
    setInspectedPoint(null);
    setInspectedStreet(null);
  }, []);

  const handleLocateMe = useCallback(() => {
    if (currentPosition) {
      cameraRef.current?.panToUser();
    }
    onRequestLocation();
  }, [currentPosition, onRequestLocation]);

  const handleToggleFollowGps = useCallback(() => {
    setFollowGps((prev) => {
      const next = !prev;
      if (next && currentPosition) {
        cameraRef.current?.panToUser();
      }
      return next;
    });
  }, [currentPosition]);

  const handleToggleMapType = useCallback(() => {
    setMapType((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'));
  }, []);

  const handleResetCompass = useCallback(() => {
    cameraRef.current?.resetCompass();
  }, []);

  const handleZoomIn = useCallback(() => {
    cameraRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    cameraRef.current?.zoomOut();
  }, []);

  const handleFitRoute = useCallback(() => {
    setFollowGps(false);
    cameraRef.current?.fitRoute();
  }, []);

  const handleDragStart = useCallback(() => {
    setFollowGps(false);
  }, []);

  const startPoint = routePoints.length > 0 ? routePoints[0] : null;
  const endPoint =
    isViewingHistory && routePoints.length > 1 ? routePoints[routePoints.length - 1] : null;
  const hasRoute = routePoints.length >= 2;

  const initialCenter = useMemo(
    () =>
      currentPosition ||
      (startPoint ? { lat: startPoint.lat, lng: startPoint.lng } : DEFAULT_MAP_CENTER),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const historyFallbackStreet = useMemo<ReverseGeocodeResult | null>(() => {
    if (!isViewingHistory) return null;
    if (viewingLocationLabel) {
      return {
        streetName: viewingLocationLabel,
        areaName: `${routePoints.length} titik GPS`,
        formattedAddress: viewingLocationLabel,
      };
    }
    return {
      streetName: `${routePoints.length} titik GPS tercatat`,
      areaName: '',
      formattedAddress: '',
    };
  }, [isViewingHistory, viewingLocationLabel, routePoints.length]);

  if (loadingConfig) {
    return (
      <div
        className={`${heightClassName} w-full rounded-3xl bg-[#F7F8F5] dark:bg-[#181F1C] border border-[#344B40]/10 dark:border-white/10 flex flex-col items-center justify-center gap-2.5 text-sm text-[#6B7069] dark:text-[#9AA49D]`}
      >
        <Loader2 className="w-6 h-6 animate-spin text-[#648675] dark:text-[#7EC8A9]" />
        <span>Menyiapkan peta aktivitas CatatKu...</span>
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div
        className={`${heightClassName} w-full rounded-3xl bg-[#F7F8F5] dark:bg-[#181F1C] border border-[#344B40]/10 dark:border-white/10 flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-8 h-8 text-[#648675] dark:text-[#7EC8A9] mb-2" />
        <p className="text-sm font-semibold text-[#344B40] dark:text-[#ECEFE9]">
          Kunci Google Maps Platform belum terdeteksi
        </p>
        <p className="text-xs text-[#6B7069] dark:text-[#9AA49D] mt-1 max-w-sm leading-relaxed">
          Pastikan kunci Google Maps sudah aktif di pengaturan proyek agar peta jalan interaktif dapat tampil. Pencatatan manual tetap tersedia.
        </p>
      </div>
    );
  }

  const activeStreetDisplay =
    inspectedStreet || (isViewingHistory ? historyFallbackStreet : currentStreet);
  const highContrastPolyline = darkMode || mapType === 'hybrid';
  const hasCloudMapId = Boolean(cloudMapId);
  const effectiveCompassAngle = mapHeading !== 0 ? mapHeading : currentHeading ?? 0;

  return (
    <div
      className={`relative ${heightClassName} w-full rounded-3xl overflow-hidden border border-[#344B40]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#161C19] shadow-[0_4px_20px_rgba(24,31,28,0.05)] transition-[height] duration-300`}
    >
      <APIProvider
        apiKey={apiKey}
        language="id"
        region="ID"
        libraries={['marker', 'maps', 'core']}
      >
        <GoogleMap
          key={
            hasCloudMapId
              ? `cloud-${cloudMapId}-${darkMode ? 'dark' : 'light'}`
              : 'catatku-minimal-map'
          }
          mapId={cloudMapId}
          colorScheme={hasCloudMapId ? (darkMode ? 'DARK' : 'LIGHT') : undefined}
          styles={
            !hasCloudMapId && mapType === 'roadmap'
              ? darkMode
                ? CATATKU_DARK_MAP_STYLES
                : CATATKU_LIGHT_MAP_STYLES
              : undefined
          }
          defaultCenter={initialCenter}
          defaultZoom={16}
          gestureHandling={isTracking ? 'greedy' : 'cooperative'}
          disableDefaultUI={true}
          clickableIcons={false}
          onClick={handleMapClick}
          onDragstart={handleDragStart}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          className="w-full h-full"
        >
          <MapCameraController
            ref={cameraRef}
            mapType={mapType}
            darkMode={darkMode}
            hasCloudMapId={hasCloudMapId}
            currentPosition={currentPosition}
            routePoints={routePoints}
            autoFollow={followGps && !isPaused && !isViewingHistory}
            isViewingHistory={isViewingHistory}
            onHeadingChanged={setMapHeading}
          />

          <GpsAccuracyCircle
            center={currentPosition}
            accuracyMeters={gpsAccuracyMeters}
            visible={!isViewingHistory}
            darkMode={darkMode}
          />

          <RoutePolyline points={routePoints} highContrast={highContrastPolyline} />

          {startPoint && (
            <StartRouteMarker
              position={{ lat: startPoint.lat, lng: startPoint.lng }}
              showLabel={isViewingHistory}
              useAdvancedMarker={hasCloudMapId}
            />
          )}

          {endPoint && (
            <FinishRouteMarker
              position={{ lat: endPoint.lat, lng: endPoint.lng }}
              showLabel={isViewingHistory}
              useAdvancedMarker={hasCloudMapId}
            />
          )}

          {currentPosition && !isViewingHistory && (
            <UserPositionMarker
              position={currentPosition}
              heading={currentHeading}
              isTracking={isTracking}
              isPaused={isPaused}
              signalLost={gpsSignal === 'lost' || gpsSignal === 'denied'}
              useAdvancedMarker={hasCloudMapId}
            />
          )}

          {inspectedPoint && (
            <InspectedRoadMarker
              position={inspectedPoint}
              useAdvancedMarker={hasCloudMapId}
            />
          )}
        </GoogleMap>

        <MapStatusOverlay />
      </APIProvider>

      <MapHeader
        activityLabel={activityLabel}
        isTracking={isTracking}
        isPaused={isPaused}
        isViewingHistory={isViewingHistory}
        viewingTitle={viewingTitle}
        onExitHistoryView={onExitHistoryView}
        gpsSignal={gpsSignal}
        gpsAccuracyMeters={gpsAccuracyMeters}
        gpsStatus={gpsStatus}
        activeStreet={activeStreetDisplay}
        inspectedPoint={inspectedPoint}
        inspectingRoad={inspectingRoad}
        onClearInspected={handleClearInspected}
        onNavigateHome={onNavigateHome}
        onOpenSettings={onOpenSettings}
      />

      <MapControls
        mapType={mapType}
        onToggleMapType={handleToggleMapType}
        mapHeading={effectiveCompassAngle}
        onResetCompass={handleResetCompass}
        followGps={followGps}
        onToggleFollowGps={handleToggleFollowGps}
        hasRoute={hasRoute}
        locatingGps={locatingGps}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitRoute={handleFitRoute}
        onLocateMe={handleLocateMe}
      />
    </div>
  );
});
