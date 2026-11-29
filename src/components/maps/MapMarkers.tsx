import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AdvancedMarker, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Flag, MapPin, Play } from 'lucide-react';

interface BaseMarkerProps {
  position: { lat: number; lng: number };
  title: string;
  useAdvancedMarker: boolean;
  zIndex?: number;
  anchorBottom?: boolean;
  children: React.ReactNode;
}

/**
 * Lightweight OverlayView portal marker used when no Cloud Map ID is configured,
 * allowing CatatKu's minimalist JSON map theme without deprecated google.maps.Marker
 * or hardcoded DEMO_MAP_ID.
 */
function OverlayViewMarker({
  position,
  title,
  zIndex = 10,
  anchorBottom = false,
  children,
}: Omit<BaseMarkerProps, 'useAdvancedMarker'>) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    const div = document.createElement('div');
    div.style.position = 'absolute';
    div.style.pointerEvents = 'auto';
    div.style.zIndex = String(zIndex);
    div.title = title;

    class PortalOverlay extends mapsLib.OverlayView {
      onAdd() {
        const panes = this.getPanes();
        panes?.overlayMouseTarget.appendChild(div);
        setContainer(div);
      }

      draw() {
        const projection = this.getProjection();
        if (!projection) return;
        const point = projection.fromLatLngToDivPixel(
          new google.maps.LatLng(position.lat, position.lng)
        );
        if (!point) return;
        div.style.left = `${point.x}px`;
        div.style.top = `${point.y}px`;
        div.style.transform = anchorBottom
          ? 'translate(-50%, -100%)'
          : 'translate(-50%, -50%)';
      }

      onRemove() {
        if (div.parentNode) {
          div.parentNode.removeChild(div);
        }
        setContainer(null);
      }
    }

    const overlay = new PortalOverlay();
    overlay.setMap(map);

    return () => {
      overlay.setMap(null);
    };
  }, [map, mapsLib, position.lat, position.lng, title, zIndex, anchorBottom]);

  if (!container) return null;
  return createPortal(children, container);
}

function UnifiedMarker({
  position,
  title,
  useAdvancedMarker,
  zIndex = 10,
  anchorBottom = false,
  children,
}: BaseMarkerProps) {
  if (useAdvancedMarker) {
    return (
      <AdvancedMarker position={position} title={title} zIndex={zIndex}>
        {children}
      </AdvancedMarker>
    );
  }
  return (
    <OverlayViewMarker
      position={position}
      title={title}
      zIndex={zIndex}
      anchorBottom={anchorBottom}
    >
      {children}
    </OverlayViewMarker>
  );
}

interface StartRouteMarkerProps {
  position: { lat: number; lng: number };
  showLabel?: boolean;
  useAdvancedMarker: boolean;
}

export const StartRouteMarker = React.memo(function StartRouteMarker({
  position,
  showLabel = false,
  useAdvancedMarker,
}: StartRouteMarkerProps) {
  return (
    <UnifiedMarker
      position={position}
      title="Titik Awal Rute"
      useAdvancedMarker={useAdvancedMarker}
      zIndex={20}
    >
      <div className="flex flex-col items-center select-none">
        {showLabel && (
          <span className="mb-1 px-2 py-0.5 rounded-lg bg-[#344B40]/92 text-white text-[10px] font-semibold tracking-wide shadow-xs whitespace-nowrap">
            Mulai
          </span>
        )}
        <div className="h-7 w-7 rounded-full bg-[#344B40] border-[2.5px] border-white shadow-[0_2px_8px_rgba(24,31,28,0.28)] flex items-center justify-center ring-2 ring-[#648675]/35">
          <Play className="w-3 h-3 text-white fill-white translate-x-[0.5px]" />
        </div>
      </div>
    </UnifiedMarker>
  );
});

interface FinishRouteMarkerProps {
  position: { lat: number; lng: number };
  showLabel?: boolean;
  useAdvancedMarker: boolean;
}

export const FinishRouteMarker = React.memo(function FinishRouteMarker({
  position,
  showLabel = false,
  useAdvancedMarker,
}: FinishRouteMarkerProps) {
  return (
    <UnifiedMarker
      position={position}
      title="Titik Akhir Rute"
      useAdvancedMarker={useAdvancedMarker}
      zIndex={25}
    >
      <div className="flex flex-col items-center select-none">
        {showLabel && (
          <span className="mb-1 px-2 py-0.5 rounded-lg bg-[#B85A4F]/92 text-white text-[10px] font-semibold tracking-wide shadow-xs whitespace-nowrap">
            Selesai
          </span>
        )}
        <div className="h-7 w-7 rounded-full bg-[#C46B60] border-[2.5px] border-white shadow-[0_2px_8px_rgba(24,31,28,0.28)] flex items-center justify-center ring-2 ring-[#D98D83]/45">
          <Flag className="w-3.5 h-3.5 text-white" />
        </div>
      </div>
    </UnifiedMarker>
  );
});

interface UserPositionMarkerProps {
  position: { lat: number; lng: number };
  heading: number | null;
  isTracking: boolean;
  isPaused: boolean;
  signalLost?: boolean;
  useAdvancedMarker: boolean;
}

export const UserPositionMarker = React.memo(function UserPositionMarker({
  position,
  heading,
  isTracking,
  isPaused,
  signalLost = false,
  useAdvancedMarker,
}: UserPositionMarkerProps) {
  return (
    <UnifiedMarker
      position={position}
      title="Posisi Anda Saat Ini"
      useAdvancedMarker={useAdvancedMarker}
      zIndex={35}
    >
      <div className="relative flex items-center justify-center w-11 h-11 select-none">
        {heading !== null && !signalLost && (
          <div
            className="absolute inset-0 flex items-start justify-center pointer-events-none"
            style={{ transform: `rotate(${heading}deg)` }}
          >
            <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[11px] border-b-[#648675]/80 dark:border-b-[#7EC8A9]/85 -mt-0.5" />
          </div>
        )}
        {isTracking && !isPaused && !signalLost && (
          <span className="absolute inset-0.5 rounded-full bg-[#648675]/35 dark:bg-[#7EC8A9]/30 animate-gps-beacon" />
        )}
        <span
          className={`absolute w-7 h-7 rounded-full ${
            signalLost
              ? 'bg-[#D98D83]/28'
              : 'bg-[#648675]/20 dark:bg-[#7EC8A9]/22'
          }`}
        />
        <div
          className={`relative w-[18px] h-[18px] rounded-full border-[3px] border-white shadow-[0_2px_8px_rgba(24,31,28,0.32)] flex items-center justify-center ${
            signalLost
              ? 'bg-[#C46B60]'
              : isPaused
              ? 'bg-[#B98541]'
              : 'bg-[#344B40] dark:bg-[#648675]'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
        </div>
      </div>
    </UnifiedMarker>
  );
});

interface InspectedRoadMarkerProps {
  position: { lat: number; lng: number };
  useAdvancedMarker: boolean;
}

export const InspectedRoadMarker = React.memo(function InspectedRoadMarker({
  position,
  useAdvancedMarker,
}: InspectedRoadMarkerProps) {
  return (
    <UnifiedMarker
      position={position}
      title="Titik Jalan yang Dipilih"
      useAdvancedMarker={useAdvancedMarker}
      zIndex={30}
      anchorBottom={true}
    >
      <div className="flex flex-col items-center select-none">
        <div className="h-8 w-8 rounded-full bg-[#648675] border-[2.5px] border-white shadow-[0_3px_10px_rgba(24,31,28,0.28)] flex items-center justify-center">
          <MapPin className="w-4 h-4 text-white" />
        </div>
        <div className="w-1.5 h-1.5 rounded-full bg-[#344B40]/45 mt-0.5" />
      </div>
    </UnifiedMarker>
  );
});
