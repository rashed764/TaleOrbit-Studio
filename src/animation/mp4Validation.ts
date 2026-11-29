export interface Mp4ValidationInput {
  status: number;
  contentType: string | null | undefined;
  bytes: Uint8Array;
  minBytes?: number;
}

export type Mp4ValidationResult =
  | {
      ok: true;
      sizeBytes: number;
      majorBrand: string;
    }
  | {
      ok: false;
      detectedKind: 'http_error' | 'html_interstitial' | 'json_error' | 'empty_or_truncated' | 'invalid_signature';
      reason: string;
    };

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  const end = Math.min(bytes.length, start + len);
  let out = '';
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/**
 * Validates that an HTTP download payload is genuinely an ISO BMFF MP4 video,
 * explicitly rejecting HTTP 200 HTML Cookie-check pages, JSON error blobs,
 * and empty or truncated buffers before saving to disk.
 */
export function validateMp4ResponsePayload(input: Mp4ValidationInput): Mp4ValidationResult {
  const { status, contentType, bytes, minBytes = 1024 } = input;
  const ct = (contentType || '').toLowerCase();

  if (status < 200 || status >= 300) {
    return {
      ok: false,
      detectedKind: 'http_error',
      reason: `Server returned HTTP ${status} while fetching MP4.`,
    };
  }

  const headText = readAscii(bytes, 0, 512).trimStart();
  const headLower = headText.toLowerCase();

  if (
    ct.includes('text/html') ||
    headLower.startsWith('<!doctype html') ||
    headLower.startsWith('<html') ||
    headLower.includes('<title>cookie check</title>')
  ) {
    return {
      ok: false,
      detectedKind: 'html_interstitial',
      reason:
        'Download blocked: server/proxy returned an HTML page (such as a Cookie check interstitial) instead of a video/mp4 stream.',
    };
  }

  if (ct.includes('application/json') || headText.startsWith('{') || headText.startsWith('[')) {
    return {
      ok: false,
      detectedKind: 'json_error',
      reason: 'Download blocked: server returned JSON instead of a video/mp4 binary.',
    };
  }

  if (bytes.byteLength === 0 || bytes.byteLength < minBytes) {
    return {
      ok: false,
      detectedKind: 'empty_or_truncated',
      reason: `Download blocked: payload is empty or truncated (${bytes.byteLength} bytes; expected >= ${minBytes} bytes).`,
    };
  }

  if (bytes.byteLength < 12) {
    return {
      ok: false,
      detectedKind: 'empty_or_truncated',
      reason: 'Download blocked: file is too small to contain an ISO BMFF ftyp header.',
    };
  }

  // ISO Base Media File Format: [4-byte box size][4-byte 'ftyp'][4-byte major brand]
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ftypBoxSize = view.getUint32(0, false);
  const boxType = readAscii(bytes, 4, 4);
  const majorBrand = readAscii(bytes, 8, 4);

  if (boxType !== 'ftyp' || ftypBoxSize < 16 || ftypBoxSize > bytes.byteLength) {
    return {
      ok: false,
      detectedKind: 'invalid_signature',
      reason: `Download blocked: missing ISO BMFF "ftyp" signature (received "${boxType || 'unknown'}"${ct ? `, content-type "${ct}"` : ''}).`,
    };
  }

  return {
    ok: true,
    sizeBytes: bytes.byteLength,
    majorBrand,
  };
}
