/**
 * Safely trims a RIFF/WAVE buffer to at most `maxSeconds` by parsing `fmt ` and `data` chunks.
 * Keeps headers valid even when extra metadata chunks (`LIST`, `JUNK`, etc.) appear before `data`.
 */
export function trimWavToMaxSeconds(
  wavBytes: Uint8Array,
  maxSeconds = 12
): Uint8Array {
  if (wavBytes.byteLength < 44) return wavBytes;
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);

  const readTag = (offset: number) =>
    String.fromCharCode(
      wavBytes[offset],
      wavBytes[offset + 1],
      wavBytes[offset + 2],
      wavBytes[offset + 3]
    );

  if (readTag(0) !== "RIFF" || readTag(8) !== "WAVE") {
    return wavBytes;
  }

  let offset = 12;
  let fmtStart = -1;
  let fmtLength = 0;
  let byteRate = 0;
  let blockAlign = 2;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= wavBytes.byteLength) {
    const id = readTag(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    if (id === "fmt " && offset + 8 + chunkSize <= wavBytes.byteLength) {
      fmtStart = offset;
      fmtLength = 8 + chunkSize;
      if (chunkSize >= 16) {
        byteRate = view.getUint32(offset + 16, true);
        blockAlign = Math.max(1, view.getUint16(offset + 20, true));
      }
    } else if (id === "data") {
      dataStart = offset + 8;
      dataSize = Math.min(chunkSize, wavBytes.byteLength - dataStart);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (fmtStart === -1 || dataStart === -1 || byteRate <= 0) {
    return wavBytes;
  }

  const maxRawBytes = Math.floor((byteRate * maxSeconds) / blockAlign) * blockAlign;
  const keepBytes = Math.min(dataSize, maxRawBytes);
  if (keepBytes === dataSize && fmtStart === 12 && dataStart === 12 + fmtLength + 8) {
    return wavBytes;
  }

  const totalSize = 12 + fmtLength + 8 + keepBytes;
  const out = new Uint8Array(totalSize);
  const outView = new DataView(out.buffer);

  out.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  outView.setUint32(4, totalSize - 8, true);
  out.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  out.set(wavBytes.subarray(fmtStart, fmtStart + fmtLength), 12);

  const dataHeaderOffset = 12 + fmtLength;
  out.set([0x64, 0x61, 0x74, 0x61], dataHeaderOffset); // data
  outView.setUint32(dataHeaderOffset + 4, keepBytes, true);
  out.set(wavBytes.subarray(dataStart, dataStart + keepBytes), dataHeaderOffset + 8);

  return out;
}
