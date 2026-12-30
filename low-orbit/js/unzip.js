// Fetches a file and unzips it. The copy of this page inside Claude (.github/low-orbit/pack.mjs) can't hold zipped files, so there they come plain
export async function unzip(file) {
  const res = await fetch(file); if (!res.ok) throw new Error('no ' + file); const raw = await res.arrayBuffer(), [a, b] = new Uint8Array(raw, 0, 2); if (a !== 0x1f || b !== 0x8b) return raw;
  if (!self.DecompressionStream) throw new Error('no ' + file); return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
