import React, { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { RoutePoint } from '../../types';
import { ROUTE_STROKE_STYLES } from './mapStyles';

interface RoutePolylineProps {
  points: RoutePoint[];
  highContrast: boolean;
}

/**
 * Renders a smooth, continuous dual-layer route line (subtle casing + CatatKu sage-green core).
 * Uses incremental MVCArray appends during live GPS tracking so the line extends seamlessly
 * without flickering, breaking, or reallocating the entire path on every coordinate fix.
 */
export const RoutePolyline = React.memo(function RoutePolyline({
  points,
  highContrast,
}: RoutePolylineProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const casingRef = useRef<google.maps.Polyline | null>(null);
  const coreRef = useRef<google.maps.Polyline | null>(null);
  const syncedMetaRef = useRef<{ length: number; firstTimestamp: number | null }>({
    length: 0,
    firstTimestamp: null,
  });

  // Create or restyle polylines when theme/mapType changes
  useEffect(() => {
    if (!map || !mapsLib) return;
    const palette = highContrast ? ROUTE_STROKE_STYLES.highContrast : ROUTE_STROKE_STYLES.light;

    if (!casingRef.current) {
      casingRef.current = new mapsLib.Polyline({
        strokeColor: palette.casingColor,
        strokeOpacity: palette.casingOpacity,
        strokeWeight: palette.casingWeight,
        geodesic: true,
        clickable: false,
        zIndex: 1,
      });
    } else {
      casingRef.current.setOptions({
        strokeColor: palette.casingColor,
        strokeOpacity: palette.casingOpacity,
        strokeWeight: palette.casingWeight,
      });
    }

    if (!coreRef.current) {
      coreRef.current = new mapsLib.Polyline({
        strokeColor: palette.coreColor,
        strokeOpacity: palette.coreOpacity,
        strokeWeight: palette.coreWeight,
        geodesic: true,
        clickable: false,
        zIndex: 2,
      });
    } else {
      coreRef.current.setOptions({
        strokeColor: palette.coreColor,
        strokeOpacity: palette.coreOpacity,
        strokeWeight: palette.coreWeight,
      });
    }
  }, [map, mapsLib, highContrast]);

  // Incrementally append new GPS vertices or replace path when switching routes
  useEffect(() => {
    if (!map || !coreLib || !casingRef.current || !coreRef.current) return;

    const firstTs = points.length > 0 ? points[0].timestamp : null;
    const prevMeta = syncedMetaRef.current;
    const isIncrementalAppend =
      prevMeta.length > 0 &&
      points.length > prevMeta.length &&
      prevMeta.firstTimestamp !== null &&
      firstTs === prevMeta.firstTimestamp;

    if (isIncrementalAppend) {
      const casingPath = casingRef.current.getPath();
      const corePath = coreRef.current.getPath();
      for (let i = prevMeta.length; i < points.length; i++) {
        const latLng = new coreLib.LatLng(points[i].lat, points[i].lng);
        casingPath.push(latLng);
        corePath.push(latLng);
      }
    } else {
      const fullPath = points.map((p) => ({ lat: p.lat, lng: p.lng }));
      casingRef.current.setPath(fullPath);
      coreRef.current.setPath(fullPath);
    }

    syncedMetaRef.current = { length: points.length, firstTimestamp: firstTs };

    const targetMap = points.length >= 2 ? map : null;
    if (casingRef.current.getMap() !== targetMap) {
      casingRef.current.setMap(targetMap);
    }
    if (coreRef.current.getMap() !== targetMap) {
      coreRef.current.setMap(targetMap);
    }
  }, [map, coreLib, points, highContrast]);

  // Clean up Google Maps instances on unmount
  useEffect(() => {
    return () => {
      if (casingRef.current) {
        casingRef.current.setMap(null);
        casingRef.current = null;
      }
      if (coreRef.current) {
        coreRef.current.setMap(null);
        coreRef.current = null;
      }
      syncedMetaRef.current = { length: 0, firstTimestamp: null };
    };
  }, []);

  return null;
});

interface GpsAccuracyCircleProps {
  center: { lat: number; lng: number } | null;
  accuracyMeters: number | null;
  visible: boolean;
  darkMode: boolean;
}

export const GpsAccuracyCircle = React.memo(function GpsAccuracyCircle({
  center,
  accuracyMeters,
  visible,
  darkMode,
}: GpsAccuracyCircleProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    const shouldShow =
      visible &&
      center !== null &&
      typeof accuracyMeters === 'number' &&
      Number.isFinite(accuracyMeters) &&
      accuracyMeters > 3 &&
      accuracyMeters <= 120;

    const strokeColor = darkMode ? '#7EC8A9' : '#648675';

    if (!shouldShow) {
      if (circleRef.current) {
        circleRef.current.setMap(null);
      }
      return;
    }

    if (!circleRef.current) {
      circleRef.current = new mapsLib.Circle({
        center,
        radius: accuracyMeters,
        fillColor: strokeColor,
        fillOpacity: darkMode ? 0.13 : 0.11,
        strokeColor,
        strokeOpacity: darkMode ? 0.34 : 0.3,
        strokeWeight: 1,
        clickable: false,
        zIndex: 0,
        map,
      });
    } else {
      circleRef.current.setOptions({
        center,
        radius: accuracyMeters,
        fillColor: strokeColor,
        fillOpacity: darkMode ? 0.13 : 0.11,
        strokeColor,
        strokeOpacity: darkMode ? 0.34 : 0.3,
        map,
      });
    }
  }, [map, mapsLib, center, accuracyMeters, visible, darkMode]);

  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, []);

  return null;
});
