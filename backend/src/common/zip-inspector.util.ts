export interface ZipInspectResult {
  zipEntryCount: number;
  zipFileCount: number;
  zipEntries: { name: string; sizeBytes: number }[];
  hasZeroByteEntry: boolean;
  hasZeroByteFile: boolean;
  isSuspiciousEmptyArchive: boolean;
  verifiedNonEmpty: boolean;
}

/**
 * Đọc trực tiếp bảng Central Directory (chữ ký 0x02014b50) của tệp ZIP trên RAM
 * để liệt kê danh sách tệp bên trong và phát hiện tệp ZIP rỗng / tệp 0 byte giả mạo.
 */
export function inspectZipArchiveBuffer(buf: Buffer): ZipInspectResult {
  const entries: { name: string; sizeBytes: number }[] = [];
  const CD_SIG = 0x02014b50;
  let offset = 0;

  while (offset + 46 <= buf.length) {
    const idx = findUint32LE(buf, CD_SIG, offset);
    if (idx === -1 || idx + 46 > buf.length) break;

    const uncompressedSize = buf.readUInt32LE(idx + 24);
    const fileNameLen = buf.readUInt16LE(idx + 28);
    const extraLen = buf.readUInt16LE(idx + 30);
    const commentLen = buf.readUInt16LE(idx + 32);

    const nameStart = idx + 46;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > buf.length) break;

    const rawName = buf.subarray(nameStart, nameEnd).toString('utf8');
    const isDirectory = rawName.endsWith('/');

    if (!isDirectory && rawName.trim()) {
      entries.push({
        name: rawName.slice(0, 140),
        sizeBytes: uncompressedSize,
      });
    }

    offset = nameEnd + extraLen + commentLen;
    if (entries.length >= 40) break;
  }

  const hasZeroByteEntry = entries.some((e) => e.sizeBytes === 0);
  const isSuspiciousEmptyArchive = entries.length === 0;
  return {
    zipEntryCount: entries.length,
    zipFileCount: entries.length,
    zipEntries: entries,
    hasZeroByteEntry,
    hasZeroByteFile: hasZeroByteEntry,
    isSuspiciousEmptyArchive,
    verifiedNonEmpty: entries.length > 0 && !hasZeroByteEntry,
  };
}

function findUint32LE(buf: Buffer, target: number, fromOffset: number): number {
  const b0 = target & 0xff;
  const b1 = (target >>> 8) & 0xff;
  const b2 = (target >>> 16) & 0xff;
  const b3 = (target >>> 24) & 0xff;

  for (let i = fromOffset; i <= buf.length - 4; i++) {
    if (
      buf[i] === b0 &&
      buf[i + 1] === b1 &&
      buf[i + 2] === b2 &&
      buf[i + 3] === b3
    ) {
      return i;
    }
  }
  return -1;
}
