import { Buffer } from 'node:buffer';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

/**
 * Small, dependency-free ZIP reader/writer used by the prepared-project import
 * and package-export paths.
 *
 * Security notes:
 * - The reader only accepts paths that stay inside the archive root.
 * - Absolute paths, drive letters, "..", backslash traversal, NUL bytes and
 *   symlink entries are rejected.
 * - Stored and deflate compression are supported. Encrypted, multi-disk and
 *   ZIP64 archives are rejected rather than guessed at.
 */

export interface ZipEntryInput {
  path: string;
  data: Uint8Array | string;
  compress?: boolean;
}

export interface ZipEntry {
  path: string;
  data: Buffer;
  isDirectory: boolean;
}

export interface ZipReadOptions {
  maxEntries?: number;
  maxTotalUncompressedBytes?: number;
  maxEntryUncompressedBytes?: number;
  maxCompressionRatio?: number;
}

export const ZIP_LIMITS: Required<ZipReadOptions> = {
  maxEntries: 5_000,
  maxTotalUncompressedBytes: 512 * 1024 * 1024,
  maxEntryUncompressedBytes: 256 * 1024 * 1024,
  maxCompressionRatio: 2_000,
};

export class ZipArchiveError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ZipArchiveError';
    this.code = code;
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Normalise a package path to POSIX form and reject anything unsafe. */
export function validateArchivePath(rawPath: string): string {
  if (typeof rawPath !== 'string' || rawPath.length === 0) {
    throw new ZipArchiveError('EMPTY_PATH', 'Archive entry has an empty path.');
  }
  if (rawPath.includes('\0')) {
    throw new ZipArchiveError('NUL_BYTE', 'Archive entry path contains a NUL byte.');
  }

  const normalizedSlashes = rawPath.replace(/\\/g, '/');
  if (normalizedSlashes.startsWith('/') || /^[a-zA-Z]:/.test(normalizedSlashes)) {
    throw new ZipArchiveError('ABSOLUTE_PATH', `Archive entry uses an absolute path: ${rawPath}`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalizedSlashes)) {
    throw new ZipArchiveError('URL_PATH', `Archive entry uses a URL: ${rawPath}`);
  }

  const trimmed = normalizedSlashes.endsWith('/')
    ? normalizedSlashes.slice(0, -1)
    : normalizedSlashes;
  const parts = trimmed.split('/');
  if (parts.some((part) => part.length === 0 || part === '.')) {
    throw new ZipArchiveError('INVALID_PATH', `Archive entry has an empty or dot segment: ${rawPath}`);
  }
  if (parts.some((part) => part === '..')) {
    throw new ZipArchiveError('PATH_TRAVERSAL', `Archive entry attempts path traversal: ${rawPath}`);
  }
  if (parts.some((part) => /^[a-zA-Z]:$/.test(part))) {
    throw new ZipArchiveError('ABSOLUTE_PATH', `Archive entry contains a drive letter: ${rawPath}`);
  }
  return parts.join('/');
}

export function isSafeArchivePath(rawPath: string): boolean {
  try {
    validateArchivePath(rawPath);
    return true;
  } catch {
    return false;
  }
}

function dosDateTime(): { time: number; date: number } {
  // Deterministic timestamp: 1980-01-01 00:00:00. Keeps package bytes stable.
  return { time: 0, date: (1 << 5) | 1 };
}

export function createZipArchive(entries: readonly ZipEntryInput[]): Buffer {
  if (entries.length === 0) {
    throw new ZipArchiveError('EMPTY_ARCHIVE', 'Cannot create an empty ZIP archive.');
  }
  if (entries.length > 65_535) {
    throw new ZipArchiveError('TOO_MANY_ENTRIES', 'ZIP archives support at most 65,535 entries.');
  }

  const { time, date } = dosDateTime();
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  const seen = new Set<string>();
  let offset = 0;

  for (const entry of entries) {
    const path = entry.path.replace(/\\/g, '/');
    if (!path || path.includes('\0')) {
      throw new ZipArchiveError('INVALID_PATH', 'ZIP entry path is empty or contains a NUL byte.');
    }
    if (seen.has(path)) {
      throw new ZipArchiveError('DUPLICATE_PATH', `Duplicate ZIP entry: ${path}`);
    }
    seen.add(path);

    const isDirectory = path.endsWith('/');
    const data = typeof entry.data === 'string'
      ? Buffer.from(entry.data, 'utf8')
      : Buffer.from(entry.data);
    if (data.byteLength > 0xffffffff) {
      throw new ZipArchiveError('ENTRY_TOO_LARGE', `ZIP entry is too large: ${path}`);
    }
    const shouldCompress = entry.compress !== false && !isDirectory && data.byteLength > 64;
    const stored = shouldCompress ? deflateRawSync(data, { level: 9 }) : data;
    const compression = shouldCompress ? 8 : 0;
    const checksum = crc32(data);
    const nameBytes = Buffer.from(path, 'utf8');
    if (nameBytes.byteLength > 0xffff) {
      throw new ZipArchiveError('NAME_TOO_LONG', `ZIP entry name is too long: ${path}`);
    }

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename
    local.writeUInt16LE(compression, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(stored.byteLength, 18);
    local.writeUInt32LE(data.byteLength, 22);
    local.writeUInt16LE(nameBytes.byteLength, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBytes, stored);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(compression, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(stored.byteLength, 20);
    central.writeUInt32LE(data.byteLength, 24);
    central.writeUInt16LE(nameBytes.byteLength, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBytes);

    offset += local.byteLength + nameBytes.byteLength + stored.byteLength;
    if (offset > 0xffffffff) {
      throw new ZipArchiveError('ARCHIVE_TOO_LARGE', 'ZIP archive exceeds the non-ZIP64 size limit.');
    }
  }

  const centralOffset = offset;
  const centralSize = centralParts.reduce((sum, part) => sum + part.byteLength, 0);
  if (centralOffset + centralSize > 0xffffffff) {
    throw new ZipArchiveError('ARCHIVE_TOO_LARGE', 'ZIP archive exceeds the non-ZIP64 size limit.');
  }

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(centralOffset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, end]);
}

function findEndOfCentralDirectory(buffer: Buffer): number {
  const minOffset = Math.max(0, buffer.length - 65_557);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      return i;
    }
  }
  throw new ZipArchiveError('EOCD_NOT_FOUND', 'Not a valid ZIP archive: end-of-central-directory not found.');
}

export function readZipArchive(
  buffer: Uint8Array | Buffer,
  options: ZipReadOptions = {},
): ZipEntry[] {
  const limits = { ...ZIP_LIMITS, ...options };
  const archive = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (archive.byteLength < 22) {
    throw new ZipArchiveError('ARCHIVE_TOO_SMALL', 'Not a valid ZIP archive: file is too small.');
  }

  const eocd = findEndOfCentralDirectory(archive);
  const diskNumber = archive.readUInt16LE(eocd + 4);
  const centralDisk = archive.readUInt16LE(eocd + 6);
  const entriesOnDisk = archive.readUInt16LE(eocd + 8);
  const totalEntries = archive.readUInt16LE(eocd + 10);
  const centralSize = archive.readUInt32LE(eocd + 12);
  const centralOffset = archive.readUInt32LE(eocd + 16);

  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== totalEntries) {
    throw new ZipArchiveError('MULTI_DISK', 'Multi-disk ZIP archives are not supported.');
  }
  if (totalEntries === 0 || centralSize === 0) {
    throw new ZipArchiveError('EMPTY_ARCHIVE', 'ZIP archive contains no files.');
  }
  if (totalEntries > limits.maxEntries) {
    throw new ZipArchiveError('TOO_MANY_ENTRIES', `ZIP archive exceeds ${limits.maxEntries} entries.`);
  }
  if (centralOffset === 0xffffffff || centralSize === 0xffffffff || totalEntries === 0xffff) {
    throw new ZipArchiveError('ZIP64_UNSUPPORTED', 'ZIP64 archives are not supported.');
  }
  if (centralOffset + centralSize > archive.length || centralOffset > eocd) {
    throw new ZipArchiveError('BAD_CENTRAL_DIRECTORY', 'ZIP central directory is outside the archive.');
  }

  const entries: ZipEntry[] = [];
  const seen = new Set<string>();
  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < totalEntries; index++) {
    if (cursor + 46 > archive.length || archive.readUInt32LE(cursor) !== 0x02014b50) {
      throw new ZipArchiveError('BAD_CENTRAL_ENTRY', 'ZIP central directory entry is malformed.');
    }

    const flags = archive.readUInt16LE(cursor + 8);
    const compression = archive.readUInt16LE(cursor + 10);
    const checksum = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const externalAttributes = archive.readUInt32LE(cursor + 38);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const headerEnd = cursor + 46 + nameLength + extraLength + commentLength;

    if (headerEnd > archive.length) {
      throw new ZipArchiveError('BAD_CENTRAL_ENTRY', 'ZIP central directory entry name is truncated.');
    }
    if ((flags & 0x0001) !== 0) {
      throw new ZipArchiveError('ENCRYPTED', 'Encrypted ZIP entries are not supported.');
    }
    if ((flags & 0x0800) === 0) {
      throw new ZipArchiveError('NON_UTF8_NAME', 'ZIP entry name is not marked as UTF-8.');
    }
    if ((flags & 0x0040) !== 0 && index === 0) {
      // Strong encryption flag is already covered by bit 0 in practice, but keep explicit.
      throw new ZipArchiveError('ENCRYPTED', 'Encrypted ZIP entries are not supported.');
    }
    if (compression !== 0 && compression !== 8) {
      throw new ZipArchiveError('UNSUPPORTED_COMPRESSION', `Unsupported ZIP compression method ${compression}.`);
    }
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new ZipArchiveError('ZIP64_UNSUPPORTED', 'ZIP64 entries are not supported.');
    }
    if (uncompressedSize > limits.maxEntryUncompressedBytes) {
      throw new ZipArchiveError('ENTRY_TOO_LARGE', 'ZIP entry exceeds the configured size limit.');
    }
    if (compressedSize > 0 && uncompressedSize / compressedSize > limits.maxCompressionRatio) {
      throw new ZipArchiveError('SUSPICIOUS_COMPRESSION', 'ZIP entry has a suspicious compression ratio.');
    }

    const nameBytes = archive.subarray(cursor + 46, cursor + 46 + nameLength);
    const rawName = nameBytes.toString('utf8');
    const normalizedPath = validateArchivePath(rawName);
    if (seen.has(normalizedPath)) {
      throw new ZipArchiveError('DUPLICATE_PATH', `Duplicate ZIP entry: ${normalizedPath}`);
    }
    seen.add(normalizedPath);

    const unixMode = (externalAttributes >>> 16) & 0xffff;
    if ((unixMode & 0xf000) === 0xa000) {
      throw new ZipArchiveError('SYMLINK', `ZIP entry is a symbolic link: ${normalizedPath}`);
    }

    const isDirectory = rawName.endsWith('/');
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > limits.maxTotalUncompressedBytes) {
      throw new ZipArchiveError('ARCHIVE_TOO_LARGE', 'ZIP archive exceeds the total uncompressed size limit.');
    }

    if (isDirectory) {
      if (uncompressedSize !== 0) {
        throw new ZipArchiveError('BAD_DIRECTORY_ENTRY', `ZIP directory entry contains data: ${normalizedPath}`);
      }
      entries.push({ path: normalizedPath, data: Buffer.alloc(0), isDirectory: true });
      cursor = headerEnd;
      continue;
    }

    if (localOffset + 30 > archive.length || archive.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new ZipArchiveError('BAD_LOCAL_ENTRY', `ZIP local entry is malformed: ${normalizedPath}`);
    }
    const localNameLength = archive.readUInt16LE(localOffset + 26);
    const localExtraLength = archive.readUInt16LE(localOffset + 28);
    const localName = archive
      .subarray(localOffset + 30, localOffset + 30 + localNameLength)
      .toString('utf8');
    if (validateArchivePath(localName) !== normalizedPath) {
      throw new ZipArchiveError('NAME_MISMATCH', `ZIP local and central names differ: ${normalizedPath}`);
    }
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataStart > archive.length || dataEnd > archive.length) {
      throw new ZipArchiveError('TRUNCATED_ENTRY', `ZIP entry data is truncated: ${normalizedPath}`);
    }

    const payload = archive.subarray(dataStart, dataEnd);
    let data: Buffer;
    if (compression === 0) {
      data = Buffer.from(payload);
    } else {
      try {
        data = inflateRawSync(payload, { maxOutputLength: limits.maxEntryUncompressedBytes });
      } catch {
        throw new ZipArchiveError('DECOMPRESSION_FAILED', `ZIP entry could not be decompressed: ${normalizedPath}`);
      }
    }
    if (data.byteLength !== uncompressedSize) {
      throw new ZipArchiveError('SIZE_MISMATCH', `ZIP entry size does not match its header: ${normalizedPath}`);
    }
    if (data.byteLength > limits.maxEntryUncompressedBytes) {
      throw new ZipArchiveError('ENTRY_TOO_LARGE', 'ZIP entry exceeds the configured size limit.');
    }
    if (crc32(data) !== checksum) {
      throw new ZipArchiveError('CRC_MISMATCH', `ZIP entry failed its CRC check: ${normalizedPath}`);
    }

    entries.push({ path: normalizedPath, data, isDirectory: false });
    cursor = headerEnd;
  }

  return entries;
}
