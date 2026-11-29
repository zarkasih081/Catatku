import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EphemeralGeocodeCache,
  MAX_AUDIO_BASE64_CHARS,
  MAX_IMAGE_BASE64_CHARS,
  clampIntegerCount,
  isTransientAiError,
  normalizeAndValidateAudioMime,
  normalizeAndValidateImageMime,
  safeParseJsonObject,
  validateBase64Media,
  validateCoordinates,
  validateNoteTextInput,
  withTransientRetry,
} from '../server/validators';

describe('server validators & security guards', () => {
  it('validates note text inputs with min/max bounds and type checks', () => {
    assert.ok(validateNoteTextInput(123, 'abc', 20, 'diringkas').error);
    assert.ok(validateNoteTextInput('A'.repeat(201), 'B'.repeat(50), 20, 'diringkas').error);
    assert.ok(validateNoteTextInput('Judul', 'pendek', 20, 'diringkas').error);
    assert.ok(validateNoteTextInput('Judul', 'A'.repeat(20001), 20, 'diringkas').error);

    const ok = validateNoteTextInput('  ', 'Isi catatan belajar yang cukup panjang.', 20, 'diringkas');
    assert.equal(ok.error, undefined);
    assert.equal(ok.title, 'Tanpa Judul');
  });

  it('enforces strict MIME allowlists for images and audio', () => {
    assert.equal(normalizeAndValidateImageMime('image/jpeg'), 'image/jpeg');
    assert.equal(normalizeAndValidateImageMime('image/jpg; charset=utf-8'), 'image/jpeg');
    assert.equal(normalizeAndValidateImageMime('image/png'), 'image/png');
    assert.equal(normalizeAndValidateImageMime('image/svg+xml'), null);
    assert.equal(normalizeAndValidateImageMime('text/html'), null);
    assert.equal(normalizeAndValidateImageMime(undefined), null);

    assert.equal(normalizeAndValidateAudioMime('audio/webm;codecs=opus'), 'audio/webm');
    assert.equal(normalizeAndValidateAudioMime('audio/x-m4a'), 'audio/mp4');
    assert.equal(normalizeAndValidateAudioMime('video/webm'), 'audio/webm');
    assert.equal(normalizeAndValidateAudioMime('application/javascript'), null);
  });

  it('validates base64 media payloads and enforces size limits', () => {
    const valid = validateBase64Media('SGVsbG8gd29ybGQ=', MAX_IMAGE_BASE64_CHARS, 'Kosong', 'Besar');
    assert.equal(valid.error, undefined);
    assert.equal(valid.data, 'SGVsbG8gd29ybGQ=');

    const badChars = validateBase64Media('<script>alert(1)</script>', MAX_IMAGE_BASE64_CHARS, 'Kosong', 'Besar');
    assert.ok(badChars.error);

    const tooBig = validateBase64Media('A'.repeat(100), 50, 'Kosong', 'Besar');
    assert.equal(tooBig.error, 'Besar');
    assert.ok(MAX_AUDIO_BASE64_CHARS > MAX_IMAGE_BASE64_CHARS);
  });

  it('validates geographic coordinates and integer bounds', () => {
    assert.deepEqual(validateCoordinates('-6.2', '106.8'), { lat: -6.2, lng: 106.8 });
    assert.equal(validateCoordinates('95', '106.8'), null);
    assert.equal(validateCoordinates('-6.2', '181'), null);
    assert.equal(validateCoordinates('', '106.8'), null);
    assert.equal(validateCoordinates('NaN', '106.8'), null);

    assert.equal(clampIntegerCount(100, 5, 3, 8), 8);
    assert.equal(clampIntegerCount(-2, 5, 3, 8), 3);
    assert.equal(clampIntegerCount('bad', 5, 3, 8), 5);
  });

  it('parses markdown-fenced JSON safely without throwing on malformed output', () => {
    assert.deepEqual(safeParseJsonObject('```json\n{"overview":"Ringkas"}\n```'), {
      overview: 'Ringkas',
    });
    assert.deepEqual(safeParseJsonObject('not valid json'), {});
    assert.deepEqual(safeParseJsonObject('[1,2,3]'), {});
  });

  it('retries transient AI failures once and propagates non-transient errors immediately', async () => {
    assert.equal(isTransientAiError(new Error('503 UNAVAILABLE')), true);
    assert.equal(isTransientAiError(new Error('400 INVALID_ARGUMENT')), false);

    let attempts = 0;
    const recovered = await withTransientRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('503 UNAVAILABLE');
        return 'ok';
      },
      1,
      5
    );
    assert.equal(recovered, 'ok');
    assert.equal(attempts, 2);

    let badAttempts = 0;
    await assert.rejects(
      () =>
        withTransientRetry(
          async () => {
            badAttempts += 1;
            throw new Error('400 INVALID_ARGUMENT');
          },
          2,
          5
        ),
      /400 INVALID_ARGUMENT/
    );
    assert.equal(badAttempts, 1);
  });

  it('expires and evicts entries properly in EphemeralGeocodeCache', () => {
    const cache = new EphemeralGeocodeCache(1000, 2);
    cache.set(-6.20001, 106.80001, { streetName: 'Jl. Sudirman', areaName: 'Jakarta', formattedAddress: 'Jl. Sudirman, Jakarta' }, 100);
    // Quantized to 4 decimals -> cache hit
    assert.equal(cache.get(-6.20004, 106.80002, 500)?.streetName, 'Jl. Sudirman');
    // Expired after TTL
    assert.equal(cache.get(-6.20001, 106.80001, 1200), null);

    // Max capacity eviction
    cache.set(-6.1, 106.1, { streetName: 'A', areaName: '', formattedAddress: 'A' }, 2000);
    cache.set(-6.2, 106.2, { streetName: 'B', areaName: '', formattedAddress: 'B' }, 2000);
    cache.set(-6.3, 106.3, { streetName: 'C', areaName: '', formattedAddress: 'C' }, 2000);
    assert.equal(cache.get(-6.1, 106.1, 2100), null);
    assert.equal(cache.get(-6.3, 106.3, 2100)?.streetName, 'C');
  });
});
