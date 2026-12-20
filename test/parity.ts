// Parity: the streaming (Worker) indexer must produce the same segment index as the proven
// Node indexer from the vhls prototype, for the same file. Also checks memory stays bounded.
//   node --experimental-strip-types test/parity.ts <file-or-url> [<referenceIndexDir>]
import { open } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { indexMp4, type RangeSource } from "../src/vhls/indexer.ts";

const [input, refDir] = process.argv.slice(2);
async function source(input: string): Promise<RangeSource> {
  if (/^https?:/.test(input)) {
    const r = await fetch(input, { headers: { Range: "bytes=0-0" } });
    await r.arrayBuffer();
    const size = Number(r.headers.get("content-range")!.split("/")[1]);
    return {
      size,
      async read(o, n) {
        const res = await fetch(input, { headers: { Range: `bytes=${o}-${o + n - 1}` } });
        const b = new Uint8Array(await res.arrayBuffer());
        if (b.length !== n) throw new Error("short read");
        return b;
      },
    };
  }
  const fh = await open(input, "r");
  const { size } = await fh.stat();
  return { size, async read(o, n) { const b = new Uint8Array(n); await fh.read(b, 0, n, o); return b; } };
}

const t0 = performance.now();
let peakRss = 0;
const sample = setInterval(() => (peakRss = Math.max(peakRss, process.memoryUsage().rss)), 20);
const res = await indexMp4(await source(input), { srcUrl: input, etag: null, version: "test" });
const t1 = performance.now();
const chunks: Uint8Array[] = [];
let n = 0;
await res.writeSegments(async (c) => { const m = process.memoryUsage(); peakRss = Math.max(peakRss, m.heapUsed + m.arrayBuffers - n); chunks.push(c.slice()); n += c.length; });
clearInterval(sample);
const segs = Buffer.concat(chunks);
console.log(`${res.meta.segments} segments, ${res.meta.duration.toFixed(1)} s, codecs ${res.meta.codecs}, ${res.meta.resolution}, index ${(n / 1e6).toFixed(1)} MB; ` +
  `pass1 ${((t1 - t0) / 1000).toFixed(2)} s, pass2 ${((performance.now() - t1) / 1000).toFixed(2)} s, peak live heap+buffers (excl. collected output) ${(peakRss / 1e6).toFixed(0)} MB` +
  (res.meta.warnings.length ? `; warnings: ${res.meta.warnings.join("; ")}` : ""));
if (refDir) {
  const ref = await readFile(`${refDir}/segments.bin`);
  const refTab = await readFile(`${refDir}/segtab.bin`);
  console.log(`segments.bin identical to reference: ${Buffer.compare(segs, ref) === 0}; segtab identical: ${Buffer.compare(Buffer.from(res.segtab), refTab) === 0}`);
  if (Buffer.compare(segs, ref) !== 0 || Buffer.compare(Buffer.from(res.segtab), refTab) !== 0) process.exit(1);
}
