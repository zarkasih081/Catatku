import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGpsAccuracy,
  computeRouteDistanceKm,
  estimateCalories,
  evaluateGpsSegment,
  formatDurationClock,
  formatPace,
  haversineDistanceKm,
  isDuplicateGpsSample,
  simplifyRoutePoints,
} from '../src/utils/geo';
import { resolveProductionMapId } from '../src/components/maps/mapStyles';
import type { RoutePoint } from '../src/types';

describe('geo utilities', () => {
  it('computes accurate Haversine distance and handles antipodal/identical coordinates safely', () => {
    const same = haversineDistanceKm({ lat: -6.2, lng: 106.8 }, { lat: -6.2, lng: 106.8 });
    assert.equal(same, 0);

    // ~1 degree latitude is ~111.195 km
    const oneDeg = haversineDistanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    assert.ok(oneDeg > 111 && oneDeg < 111.4);

    // Antipodal points should never return NaN
    const antipodal = haversineDistanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 180 });
    assert.ok(Number.isFinite(antipodal) && antipodal > 20000);
  });

  it('rejects stationary jitter, teleport jumps, and impossible speed spikes', () => {
    const base: RoutePoint = { lat: -6.2, lng: 106.8, timestamp: 100000 };

    // 1. Stationary jitter (~1 meter)
    const jitter: RoutePoint = { lat: -6.200008, lng: 106.8, timestamp: 105000 };
    const jitterRes = evaluateGpsSegment(base, jitter, 'lari');
    assert.equal(jitterRes.accepted, false);
    assert.equal(jitterRes.reason, 'jitter');

    // 2. Normal running step (~25 meters in 8 seconds => ~11.25 km/h)
    const normalRun: RoutePoint = { lat: -6.200225, lng: 106.8, timestamp: 108000 };
    const runRes = evaluateGpsSegment(base, normalRun, 'lari');
    assert.equal(runRes.accepted, true);
    assert.ok(runRes.distanceKm > 0.02 && runRes.distanceKm < 0.03);

    // 3. Impossible walking speed spike (~100 meters in 5 seconds => ~72 km/h)
    const spike: RoutePoint = { lat: -6.2009, lng: 106.8, timestamp: 105000 };
    const spikeWalk = evaluateGpsSegment(base, spike, 'jalan');
    assert.equal(spikeWalk.accepted, false);
    assert.equal(spikeWalk.reason, 'speed_spike');

    // 4. Cycling allows higher speed (~50 meters in 5 seconds => ~36 km/h)
    const fastBike: RoutePoint = { lat: -6.20045, lng: 106.8, timestamp: 105000 };
    assert.equal(evaluateGpsSegment(base, fastBike, 'sepeda').accepted, true);
    assert.equal(evaluateGpsSegment(base, fastBike, 'lari').accepted, false);

    // 5. Large GPS teleport jump (>250 meters)
    const jump: RoutePoint = { lat: -6.205, lng: 106.8, timestamp: 105000 };
    const jumpRes = evaluateGpsSegment(base, jump, 'sepeda');
    assert.equal(jumpRes.accepted, false);
    assert.equal(jumpRes.reason, 'jump');
  });

  it('simplifies long route arrays while keeping start and finish points intact', () => {
    const raw: RoutePoint[] = Array.from({ length: 1200 }, (_, idx) => ({
      lat: -6.2 + idx * 0.0001,
      lng: 106.8 + idx * 0.0001,
      timestamp: 100000 + idx * 1000,
    }));

    const simplified = simplifyRoutePoints(raw, 500);
    assert.equal(simplified.length, 500);
    assert.deepEqual(simplified[0], raw[0]);
    assert.deepEqual(simplified[simplified.length - 1], raw[raw.length - 1]);

    // Short arrays remain untouched
    const short = raw.slice(0, 20);
    assert.equal(simplifyRoutePoints(short, 500).length, 20);
  });

  it('formats durations, paces, route distance, and calories accurately', () => {
    assert.equal(formatDurationClock(65), '01:05');
    assert.equal(formatDurationClock(3661), '01:01:01');
    assert.equal(formatPace(5.5), `5'30"`);
    assert.equal(formatPace(5.999), `6'00"`);
    assert.equal(formatPace(null), '—');
    assert.equal(formatPace(0), '—');

    const pts: RoutePoint[] = [
      { lat: -6.2, lng: 106.8, timestamp: 1000 },
      { lat: -6.209, lng: 106.8, timestamp: 2000 },
    ];
    assert.ok(computeRouteDistanceKm(pts) > 0.99 && computeRouteDistanceKm(pts) < 1.01);
    assert.ok(estimateCalories('lari', 1800, 5) > 300);
    assert.ok(estimateCalories('latihan', 1800, 0) > 150);
  });

  it('classifies GPS accuracy into strong, fair, and weak signal tiers', () => {
    assert.equal(classifyGpsAccuracy(8), 'strong');
    assert.equal(classifyGpsAccuracy(15), 'strong');
    assert.equal(classifyGpsAccuracy(28), 'fair');
    assert.equal(classifyGpsAccuracy(40), 'fair');
    assert.equal(classifyGpsAccuracy(55), 'weak');
    assert.equal(classifyGpsAccuracy(null), 'weak');
    assert.equal(classifyGpsAccuracy(0), 'weak');
  });

  it('resolves production Map IDs while strictly rejecting DEMO_MAP_ID', () => {
    assert.equal(resolveProductionMapId(undefined), null);
    assert.equal(resolveProductionMapId(''), null);
    assert.equal(resolveProductionMapId('   '), null);
    assert.equal(resolveProductionMapId('DEMO_MAP_ID'), null);
    assert.equal(resolveProductionMapId('demo_map_id'), null);
    assert.equal(resolveProductionMapId('  8e0a97af9386fef  '), '8e0a97af9386fef');
  });

  it('deduplicates rapid, replayed, or identical GPS coordinate callbacks', () => {
    const first: RoutePoint = { lat: -6.2088, lng: 106.8456, timestamp: 10000 };
    assert.equal(isDuplicateGpsSample(null, first), false);

    // Same timestamp or older timestamp
    assert.equal(isDuplicateGpsSample(first, { lat: -6.209, lng: 106.846, timestamp: 10000 }), true);
    assert.equal(isDuplicateGpsSample(first, { lat: -6.209, lng: 106.846, timestamp: 9500 }), true);

    // Identical coordinates even after time passes
    assert.equal(isDuplicateGpsSample(first, { lat: -6.2088, lng: 106.8456, timestamp: 13000 }), true);

    // Rapid callback under minIntervalMs (400ms)
    assert.equal(isDuplicateGpsSample(first, { lat: -6.2089, lng: 106.8457, timestamp: 10200 }), true);

    // Genuine new GPS fix
    assert.equal(isDuplicateGpsSample(first, { lat: -6.2089, lng: 106.8457, timestamp: 11500 }), false);
  });
});
