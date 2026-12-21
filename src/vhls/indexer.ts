// Streaming indexer: turns a progressive MP4's moov into the virtual-HLS index.
//
// Built to run inside a Worker (128 MB). It holds the moov once and walks the sample tables
// with cursors instead of expanding them into per-sample arrays, so memory is the moov plus
// one segment's worth of samples. segments.bin is produced in two passes: the first measures
// it (so it can be streamed to R2 with a known length), the second writes it.

import { box, fullbox, u32, concat, SYNC_BIT, SAMPLE_BYTES, RECORD_HEADER, TRACK_HEADER } from "./boxes.ts";

// 2: segment cuts allow CUT_TOLERANCE; segment length is part of the version token.
export const INDEX_FORMAT = 3; // 3: adds the faststart head
/**
 * A segment is cut at the first keyframe at least CUT_TOLERANCE x target after its start.
 * Keyframes in the archive are ~1.9 s apart, so a 2 s target gives one GOP per segment
 * (a strict >= 2 s rule would cut every second keyframe and double segment length).
 */
export const CUT_TOLERANCE = 0.8;

export interface RangeSource {
  size: number;
  /** Reads [offset, offset + length). Must return exactly `length` bytes. */
  read(offset: number, length: number): Promise<Uint8Array>;
}

export interface IndexMeta {
  format: number;
  version: string; // segment/init URL path component; changes whenever the source or segmenting changes
  segmentSeconds: number;
  src: string;
  etag: string | null;
  size: number;
  duration: number;
  segments: number;
  targetDuration: number;
  tracks: { id: number; type: string; timescale: number; codec: string | null }[];
  codecs: string | null;
  resolution: string | null;
  bandwidth: number;
  averageBandwidth: number;
  indexBytes: number;
  warnings: string[];
  indexedAt: string;
  /** Present when the file can also be served as a faststart MP4 (see writeFaststart). */
  faststart?: Faststart | null;
}

/**
 * Layout of the virtual faststart MP4: [bytes before mdat][moov with chunk offsets shifted][mdat].
 * The first headLen bytes come from head.bin in R2; the rest is the origin's mdat, unchanged.
 */
export interface Faststart {
  headLen: number;
  mdatStart: number; // origin offset of the mdat box (its header included)
  mdatSize: number;
  size: number; // total size of the virtual file
}

export interface TopBox {
  type: string;
  off: number;
  size: number;
}

export interface IndexResult {
  meta: IndexMeta;
  init: Uint8Array;
  segtab: Uint8Array;
  playlist: string;
  segmentsLength: number;
  /** Second pass: emits segments.bin in chunks (exactly segmentsLength bytes). */
  writeSegments(sink: (chunk: Uint8Array) => Promise<void>): Promise<void>;
  /**
   * Emits head.bin (exactly meta.faststart.headLen bytes). Patches the moov in place, so call it
   * only after writeSegments has finished, and only when meta.faststart is set.
   */
  writeFaststart(sink: (chunk: Uint8Array) => Promise<void>): Promise<void>;
}

export class UnsupportedFile extends Error {}

// ---------------------------------------------------------------- box walking

interface Box {
  type: string;
  start: number;
  body: number;
  end: number;
}

function boxesIn(buf: Uint8Array, start: number, end: number): Box[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const out: Box[] = [];
  let o = start;
  while (o + 8 <= end) {
    let size = dv.getUint32(o);
    const type = String.fromCharCode(buf[o + 4], buf[o + 5], buf[o + 6], buf[o + 7]);
    let hdr = 8;
    if (size === 1) {
      size = Number(dv.getBigUint64(o + 8));
      hdr = 16;
    } else if (size === 0) size = end - o;
    if (size < hdr || o + size > end) throw new UnsupportedFile(`malformed ${type} box at ${o}`);
    out.push({ type, start: o, body: o + hdr, end: o + size });
    o += size;
  }
  return out;
}

function child(buf: Uint8Array, parent: Box, ...path: string[]): Box | undefined {
  let cur: Box | undefined = parent;
  for (const t of path) cur = cur && boxesIn(buf, cur.body, cur.end).find((b) => b.type === t);
  return cur;
}

/** Finds the moov with a few small range reads, then loads it in one read. */
export async function loadMoov(src: RangeSource, layout: TopBox[] = []): Promise<Uint8Array> {
  let o = 0;
  while (o + 8 <= src.size) {
    const h = await src.read(o, Math.min(16, src.size - o));
    const dv = new DataView(h.buffer, h.byteOffset, h.byteLength);
    let size = dv.getUint32(0);
    const type = String.fromCharCode(h[4], h[5], h[6], h[7]);
    if (size === 1) size = Number(dv.getBigUint64(8));
    else if (size === 0) size = src.size - o;
    if (size < 8) throw new UnsupportedFile(`bad top-level box ${type} at ${o}`);
    layout.push({ type, off: o, size });
    if (type === "moof") throw new UnsupportedFile("already fragmented (has moof); serve as-is");
    if (type === "moov") {
      if (size > 200e6) throw new UnsupportedFile(`moov is ${size} bytes`);
      // A moov followed by moof boxes describes only the first part of the media; the rest
      // lives in fragments. Peek at the next few top-level boxes to tell.
      let p = o + size;
      for (let k = 0; k < 4 && p + 8 <= src.size; k++) {
        const nh = await src.read(p, Math.min(16, src.size - p));
        const nd = new DataView(nh.buffer, nh.byteOffset, nh.byteLength);
        let ns = nd.getUint32(0);
        const nt = String.fromCharCode(nh[4], nh[5], nh[6], nh[7]);
        if (nt === "moof") throw new UnsupportedFile("fragmented MP4 (moof fragments follow the moov); served as-is");
        if (ns === 1) ns = Number(nd.getBigUint64(8));
        else if (ns === 0) break;
        if (ns < 8) break;
        layout.push({ type: nt, off: p, size: ns });
        p += ns;
      }
      return src.read(o, size);
    }
    o += size;
  }
  throw new UnsupportedFile("no moov box (file may be incomplete)");
}

// ---------------------------------------------------------------- track tables

interface Track {
  id: number;
  type: string;
  timescale: number;
  n: number;
  shift: number; // added to every decode time (empty edit at the start of the track)
  endDts: number;
  raw: { tkhd: Uint8Array; mdhd: Uint8Array; hdlr: Uint8Array; mediaHeader: Uint8Array; dinf: Uint8Array; stsd: Uint8Array };
  edts: Uint8Array | null;
  codec: string | null;
  width?: number;
  height?: number;
  t: { stsz: Box; stts: Box; ctts?: Box; stss?: Box; stsc: Box; stco: Box; wide: boolean };
}

function zeroDuration(raw: Uint8Array, kind: "tkhd" | "mdhd"): Uint8Array {
  const b = raw.slice();
  const dv = new DataView(b.buffer);
  const v = b[8];
  if (kind === "tkhd") v === 1 ? dv.setBigUint64(36, 0n) : dv.setUint32(28, 0);
  else v === 1 ? dv.setBigUint64(32, 0n) : dv.setUint32(24, 0);
  return b;
}

function codecString(stsd: Uint8Array): { codec: string | null; width?: number; height?: number } {
  const b = stsd;
  const entry = 16;
  const fourcc = String.fromCharCode(...b.subarray(entry + 4, entry + 8));
  const scan = (from: number, want: string) => {
    for (let o = from; o + 8 <= b.length; o++) if (String.fromCharCode(...b.subarray(o + 4, o + 8)) === want) return o + 8;
    return -1;
  };
  if (fourcc === "avc1" || fourcc === "avc3") {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const width = dv.getUint16(entry + 8 + 24);
    const height = dv.getUint16(entry + 8 + 26);
    const c = scan(entry + 8 + 78, "avcC");
    const hex = (x: number) => x.toString(16).padStart(2, "0").toUpperCase();
    return { codec: c < 0 ? null : `${fourcc}.${hex(b[c + 1])}${hex(b[c + 2])}${hex(b[c + 3])}`, width, height };
  }
  if (fourcc === "mp4a") {
    const e = scan(entry + 8 + 28, "esds");
    if (e < 0) return { codec: "mp4a.40.2" };
    let o = e + 4;
    const desc = () => {
      const tag = b[o++];
      for (let i = 0; i < 4; i++) if (!(b[o++] & 0x80)) break;
      return tag;
    };
    if (desc() !== 3) return { codec: "mp4a.40.2" };
    const flags = b[o + 2];
    o += 3;
    if (flags & 0x80) o += 2;
    if (flags & 0x40) o += 1 + b[o];
    if (flags & 0x20) o += 2;
    if (desc() !== 4) return { codec: "mp4a.40.2" };
    const oti = b[o];
    o += 13;
    if (desc() !== 5) return { codec: `mp4a.${oti.toString(16)}` };
    let aot = b[o] >> 3;
    if (aot === 31) aot = 32 + (((b[o] & 7) << 3) | (b[o + 1] >> 5));
    return { codec: `mp4a.${oti.toString(16)}.${aot}` };
  }
  return { codec: null };
}

function parseTrack(buf: Uint8Array, trak: Box, movieTimescale: number, warnings: string[]): Track | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tkhd = child(buf, trak, "tkhd");
  const mdia = child(buf, trak, "mdia");
  const mdhd = mdia && child(buf, mdia, "mdhd");
  const hdlr = mdia && child(buf, mdia, "hdlr");
  const minf = mdia && child(buf, mdia, "minf");
  const stbl = minf && child(buf, minf, "stbl");
  if (!tkhd || !mdhd || !hdlr || !minf || !stbl) throw new UnsupportedFile("incomplete trak");
  const type = String.fromCharCode(...buf.subarray(hdlr.body + 8, hdlr.body + 12));
  if (type !== "vide" && type !== "soun") {
    warnings.push(`skipped ${type} track`);
    return null;
  }
  const id = dv.getUint32(tkhd.body + (buf[tkhd.body] === 1 ? 20 : 12));
  const timescale = dv.getUint32(mdhd.body + (buf[mdhd.body] === 1 ? 20 : 12));

  // Edit lists: a leading empty edit becomes a decode-time shift; a single media edit
  // (B-frame delay, AAC priming) is carried into the init segment.
  let shift = 0;
  let edts: Uint8Array | null = null;
  const elst = child(buf, trak, "edts", "elst");
  if (elst) {
    const v = buf[elst.body];
    const count = dv.getUint32(elst.body + 4);
    const entry = (i: number) => {
      const p = elst.body + 8 + i * (v === 1 ? 20 : 12);
      return v === 1
        ? { dur: Number(dv.getBigUint64(p)), time: Number(dv.getBigInt64(p + 8)) }
        : { dur: dv.getUint32(p), time: dv.getInt32(p + 4) };
    };
    let first = 0;
    if (count >= 1 && entry(0).time === -1) {
      shift = Math.round((entry(0).dur * timescale) / movieTimescale);
      first = 1;
    }
    if (count - first === 1 && entry(first).time >= 0) {
      const mediaTime = entry(first).time;
      if (mediaTime > 0) {
        const e = new Uint8Array(12);
        const edv = new DataView(e.buffer);
        edv.setInt32(4, mediaTime);
        edv.setUint32(8, 0x00010000);
        edts = box("edts", fullbox("elst", 0, 0, u32(1), e));
      }
    } else if (count - first > 1) {
      warnings.push(`track ${id}: edit list with ${count} entries is not supported; ignored`);
    }
  }

  const kids = boxesIn(buf, stbl.body, stbl.end);
  const get = (t: string) => kids.find((k) => k.type === t);
  const stsd = get("stsd");
  const stsz = get("stsz");
  const stts = get("stts");
  const stsc = get("stsc");
  const stco = get("stco") ?? get("co64");
  if (!stsd || !stts || !stsc || !stco) throw new UnsupportedFile(`track ${id}: missing sample tables`);
  if (!stsz) throw new UnsupportedFile(`track ${id}: stz2 sample sizes are not supported`);
  if (dv.getUint32(stsd.body + 4) !== 1) throw new UnsupportedFile(`track ${id}: multiple sample descriptions`);

  let endDts = 0;
  for (let e = 0, ec = dv.getUint32(stts.body + 4); e < ec; e++) endDts += dv.getUint32(stts.body + 8 + e * 8) * dv.getUint32(stts.body + 12 + e * 8);

  const mediaHeader = boxesIn(buf, minf.body, minf.end).find((b) => b.type === "vmhd" || b.type === "smhd");
  const dinf = child(buf, minf, "dinf");
  if (!mediaHeader || !dinf) throw new UnsupportedFile(`track ${id}: missing media header`);
  const slice = (b: Box) => buf.slice(b.start, b.end);
  const stsdRaw = slice(stsd);
  const { codec, width, height } = codecString(stsdRaw);
  return {
    id,
    type,
    timescale,
    n: dv.getUint32(stsz.body + 8),
    shift,
    endDts: endDts + shift,
    raw: { tkhd: zeroDuration(slice(tkhd), "tkhd"), mdhd: zeroDuration(slice(mdhd), "mdhd"), hdlr: slice(hdlr), mediaHeader: slice(mediaHeader), dinf: slice(dinf), stsd: stsdRaw },
    edts,
    codec,
    width,
    height,
    t: { stsz, stts, ctts: get("ctts"), stss: get("stss"), stsc, stco, wide: stco.type === "co64" },
  };
}

// ---------------------------------------------------------------- sample cursor

/** Walks one track's samples in order without materialising the tables. */
class SampleCursor {
  // current sample
  offset = 0;
  size = 0;
  dts = 0;
  dur = 0;
  cto = 0;
  sync = false;
  done = false;

  private i = -1;
  private readonly dv: DataView;
  private readonly fixedSize: number;
  // stts
  private sttsE = -1;
  private sttsLeft = 0;
  private sttsDelta = 0;
  private nextDts: number;
  // ctts
  private cttsE = -1;
  private cttsLeft = 0;
  private cttsVal = 0;
  private readonly cttsSigned: boolean;
  // stss
  private stssI = 0;
  private readonly stssN: number;
  // chunks
  private stscE = -1;
  private chunk = -1;
  private perChunk = 0;
  private leftInChunk = 0;
  private nextOffset = 0;
  private readonly stscN: number;
  private readonly chunkN: number;

  private readonly tr: Track;

  constructor(buf: Uint8Array, tr: Track) {
    this.tr = tr;
    this.dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    this.fixedSize = this.dv.getUint32(tr.t.stsz.body + 4);
    this.nextDts = tr.shift;
    this.cttsSigned = !!tr.t.ctts && buf[tr.t.ctts.body] === 1;
    this.stssN = tr.t.stss ? this.dv.getUint32(tr.t.stss.body + 4) : 0;
    this.stscN = this.dv.getUint32(tr.t.stsc.body + 4);
    this.chunkN = this.dv.getUint32(tr.t.stco.body + 4);
  }

  private chunkOffset(c: number): number {
    const b = this.tr.t.stco.body + 8;
    return this.tr.t.wide ? Number(this.dv.getBigUint64(b + c * 8)) : this.dv.getUint32(b + c * 4);
  }

  next(): boolean {
    const { dv, tr } = this;
    if (++this.i >= tr.n) {
      this.done = true;
      return false;
    }
    // size
    this.size = this.fixedSize || dv.getUint32(tr.t.stsz.body + 12 + this.i * 4);
    // decode time
    while (this.sttsLeft === 0) {
      if (++this.sttsE >= dv.getUint32(tr.t.stts.body + 4)) throw new UnsupportedFile(`track ${tr.id}: stts shorter than sample count`);
      this.sttsLeft = dv.getUint32(tr.t.stts.body + 8 + this.sttsE * 8);
      this.sttsDelta = dv.getUint32(tr.t.stts.body + 12 + this.sttsE * 8);
    }
    this.sttsLeft--;
    this.dts = this.nextDts;
    this.dur = this.sttsDelta;
    this.nextDts += this.sttsDelta;
    // composition offset
    if (tr.t.ctts) {
      const c = tr.t.ctts;
      while (this.cttsLeft === 0 && this.cttsE + 1 < dv.getUint32(c.body + 4)) {
        this.cttsE++;
        this.cttsLeft = dv.getUint32(c.body + 8 + this.cttsE * 8);
        this.cttsVal = this.cttsSigned ? dv.getInt32(c.body + 12 + this.cttsE * 8) : dv.getUint32(c.body + 12 + this.cttsE * 8);
        if (this.cttsVal > 0x7fffffff) throw new UnsupportedFile(`track ${tr.id}: composition offset too large`);
      }
      if (this.cttsLeft > 0) this.cttsLeft--;
      this.cto = this.cttsVal;
    }
    // sync
    if (!tr.t.stss) this.sync = true;
    else {
      const num = this.i + 1;
      const s = tr.t.stss.body + 8;
      while (this.stssI < this.stssN && dv.getUint32(s + this.stssI * 4) < num) this.stssI++;
      this.sync = this.stssI < this.stssN && dv.getUint32(s + this.stssI * 4) === num;
    }
    // byte offset
    while (this.leftInChunk === 0) {
      if (++this.chunk >= this.chunkN) throw new UnsupportedFile(`track ${tr.id}: chunk tables shorter than sample count`);
      const sc = tr.t.stsc.body + 8;
      while (this.stscE + 1 < this.stscN && dv.getUint32(sc + (this.stscE + 1) * 12) - 1 <= this.chunk) {
        this.stscE++;
        this.perChunk = dv.getUint32(sc + this.stscE * 12 + 4);
      }
      this.leftInChunk = this.perChunk;
      this.nextOffset = this.chunkOffset(this.chunk);
    }
    this.leftInChunk--;
    this.offset = this.nextOffset;
    this.nextOffset += this.size;
    return true;
  }
}

/** One segment's samples for one track (grows as needed, reused across segments). */
class SampleBuffer {
  count = 0;
  base = 0;
  offset = new Float64Array(1024);
  size = new Uint32Array(1024);
  dur = new Uint32Array(1024);
  cto = new Int32Array(1024);
  sync = new Uint8Array(1024);

  push(c: SampleCursor) {
    if (this.count === this.size.length) {
      const grow = <T extends Float64Array | Uint32Array | Int32Array | Uint8Array>(a: T): T => {
        const b = new (a.constructor as new (n: number) => T)(a.length * 2);
        b.set(a);
        return b;
      };
      this.offset = grow(this.offset);
      this.size = grow(this.size);
      this.dur = grow(this.dur);
      this.cto = grow(this.cto);
      this.sync = grow(this.sync);
    }
    if (this.count === 0) this.base = c.dts;
    const i = this.count++;
    this.offset[i] = c.offset;
    this.size[i] = c.size;
    this.dur[i] = c.dur;
    this.cto[i] = c.cto;
    this.sync[i] = c.sync ? 1 : 0;
  }
}

interface Segment {
  index: number;
  bufs: SampleBuffer[];
  seconds: number;
  srcStart: number;
  srcLength: number;
  recordLength: number;
}

/** Runs the segmentation over all tracks, calling `onSegment` for each segment in order. */
async function segment(buf: Uint8Array, tracks: Track[], targetSeconds: number, onSegment: (s: Segment) => Promise<void> | void) {
  const vi = tracks.findIndex((t) => t.type === "vide");
  const video = tracks[vi];
  const cursors = tracks.map((t) => new SampleCursor(buf, t));
  const bufs = tracks.map(() => new SampleBuffer());
  cursors.forEach((c) => c.next());
  const vc = cursors[vi];
  if (!vc.done && !vc.sync) throw new UnsupportedFile("first video sample is not a keyframe");

  let index = 0;
  let segStart = 0;
  let nextCut = 0;
  const close = async (boundary: number, last: boolean) => {
    // other tracks: every sample whose decode time falls before the boundary
    tracks.forEach((tr, ti) => {
      if (ti === vi) return;
      const c = cursors[ti];
      while (!c.done && (last || c.dts * video.timescale < boundary * tr.timescale)) {
        bufs[ti].push(c);
        c.next();
      }
    });
    let lo = Infinity;
    let hi = 0;
    let samples = 0;
    for (const b of bufs) {
      samples += b.count;
      for (let i = 0; i < b.count; i++) {
        if (b.offset[i] < lo) lo = b.offset[i];
        const e = b.offset[i] + b.size[i];
        if (e > hi) hi = e;
      }
    }
    if (hi - lo > 0x7fffffff) throw new UnsupportedFile(`segment ${index} spans ${hi - lo} bytes; tracks are not interleaved`);
    await onSegment({
      index,
      bufs,
      seconds: (boundary - segStart) / video.timescale,
      srcStart: lo,
      srcLength: hi - lo,
      recordLength: RECORD_HEADER + tracks.length * TRACK_HEADER + samples * SAMPLE_BYTES,
    });
    index++;
    for (const b of bufs) b.count = 0;
  };

  while (!vc.done) {
    const vb = bufs[vi];
    if (vc.sync && vc.dts >= nextCut && vb.count > 0) await close(vc.dts, false);
    if (vb.count === 0) {
      segStart = vc.dts;
      nextCut = vc.dts + CUT_TOLERANCE * targetSeconds * video.timescale;
    }
    vb.push(vc);
    vc.next();
  }
  if (bufs[vi].count > 0) await close(video.endDts, true);
}

function writeRecord(s: Segment, out: Uint8Array, at: number) {
  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
  dv.setBigUint64(at, BigInt(s.srcStart));
  dv.setUint32(at + 8, s.srcLength);
  let o = at + RECORD_HEADER;
  for (const b of s.bufs) {
    dv.setBigUint64(o, BigInt(b.count ? b.base : 0));
    dv.setUint32(o + 8, b.count);
    o += TRACK_HEADER;
    for (let i = 0; i < b.count; i++, o += SAMPLE_BYTES) {
      dv.setUint32(o, b.offset[i] - s.srcStart);
      dv.setUint32(o + 4, (b.size[i] | (b.sync[i] ? SYNC_BIT : 0)) >>> 0);
      dv.setUint32(o + 8, b.dur[i]);
      dv.setInt32(o + 12, b.cto[i]);
    }
  }
}

// ---------------------------------------------------------------- main entry

export async function indexMp4(
  src: RangeSource,
  opts: { srcUrl: string; etag: string | null; version: string; targetSeconds?: number },
): Promise<IndexResult> {
  const target = opts.targetSeconds ?? 6;
  const warnings: string[] = [];
  const layout: TopBox[] = [];
  const moov = await loadMoov(src, layout);
  const mdv = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
  const root: Box = { type: "moov", start: 0, body: 8, end: moov.length };
  const mvhd = child(moov, root, "mvhd");
  if (!mvhd) throw new UnsupportedFile("no mvhd");
  // OBS "Hybrid MP4" recordings finish as a regular MP4 (complete sample tables, one mdat) but
  // keep a leftover mvex. Only a file whose sample tables are empty is genuinely fragmented.
  const hasMvex = !!child(moov, root, "mvex");
  const movieTimescale = mdv.getUint32(mvhd.body + (moov[mvhd.body] === 1 ? 20 : 12));

  const tracks = boxesIn(moov, root.body, root.end)
    .filter((b) => b.type === "trak")
    .map((b) => parseTrack(moov, b, movieTimescale, warnings))
    .filter((t): t is Track => !!t);
  if (tracks.some((t) => t.n === 0)) {
    throw new UnsupportedFile(hasMvex ? "fragmented MP4 (empty sample tables; media lives in moof fragments); served as-is" : "a track has no samples");
  }
  const videos = tracks.filter((t) => t.type === "vide");
  if (videos.length !== 1) throw new UnsupportedFile(videos.length ? "multiple video tracks" : "no video track");
  const video = videos[0];

  // ---- pass 1: measure
  const segtabEntries: [number, number][] = [];
  const durations: number[] = [];
  let total = 0;
  let peakBps = 0;
  let spanBytes = 0;
  await segment(moov, tracks, target, (s) => {
    if (s.srcStart + s.srcLength > src.size) throw new UnsupportedFile(`segment ${s.index} points past end of file`);
    segtabEntries.push([total, s.recordLength]);
    total += s.recordLength;
    durations.push(s.seconds);
    if (s.seconds > 0) peakBps = Math.max(peakBps, (s.srcLength * 8) / s.seconds);
    spanBytes += s.srcLength;
  });
  if (!durations.length) throw new UnsupportedFile("no video samples");

  const segtab = new Uint8Array(4 + segtabEntries.length * 12);
  const stv = new DataView(segtab.buffer);
  stv.setUint32(0, segtabEntries.length);
  segtabEntries.forEach(([off, len], k) => {
    stv.setBigUint64(4 + k * 12, BigInt(off));
    stv.setUint32(4 + k * 12 + 8, len);
  });

  // ---- init segment
  const nextId = Math.max(...tracks.map((t) => t.id)) + 1;
  const mvhdBody = new Uint8Array(96);
  const mv = new DataView(mvhdBody.buffer);
  mv.setUint32(8, movieTimescale);
  mv.setUint32(16, 0x00010000);
  mv.setUint16(20, 0x0100);
  [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].forEach((v, i) => mv.setUint32(32 + i * 4, v));
  mv.setUint32(92, nextId);
  const empty = (t: string) => fullbox(t, 0, 0, u32(0));
  const te = new TextEncoder();
  const init = concat([
    box("ftyp", te.encode("iso6"), u32(0), te.encode("iso6mp41")),
    box(
      "moov",
      fullbox("mvhd", 0, 0, mvhdBody),
      ...tracks.map((tr) =>
        box(
          "trak",
          tr.raw.tkhd,
          ...(tr.edts ? [tr.edts] : []),
          box(
            "mdia",
            tr.raw.mdhd,
            tr.raw.hdlr,
            box("minf", tr.raw.mediaHeader, tr.raw.dinf, box("stbl", tr.raw.stsd, empty("stts"), empty("stsc"), fullbox("stsz", 0, 0, u32(0, 0)), empty("stco"))),
          ),
        ),
      ),
      box("mvex", ...tracks.map((tr) => fullbox("trex", 0, 0, u32(tr.id, 1, 0, 0, 0)))),
    ),
  ]);

  // ---- playlist + meta
  const totalSeconds = durations.reduce((a, b) => a + b, 0);
  const targetDuration = Math.ceil(Math.max(...durations));
  const playlist = [
    "#EXTM3U",
    "#EXT-X-VERSION:7",
    `#EXT-X-TARGETDURATION:${targetDuration}`,
    "#EXT-X-MEDIA-SEQUENCE:0",
    "#EXT-X-PLAYLIST-TYPE:VOD",
    "#EXT-X-INDEPENDENT-SEGMENTS",
    `#EXT-X-MAP:URI="${opts.version}/init.mp4"`,
    ...durations.flatMap((d, k) => [`#EXTINF:${d.toFixed(5)},`, `${opts.version}/f/${k}.m4s`]),
    "#EXT-X-ENDLIST",
    "",
  ].join("\n");
  const codecs = tracks.map((t) => t.codec);
  if (!codecs.every(Boolean)) warnings.push("could not derive every codec string; CODECS omitted");

  const meta: IndexMeta = {
    format: INDEX_FORMAT,
    version: opts.version,
    segmentSeconds: target,
    src: opts.srcUrl,
    etag: opts.etag,
    size: src.size,
    duration: totalSeconds,
    segments: durations.length,
    targetDuration,
    tracks: tracks.map((t) => ({ id: t.id, type: t.type, timescale: t.timescale, codec: t.codec })),
    codecs: codecs.every(Boolean) ? codecs.join(",") : null,
    resolution: video.width && video.height ? `${video.width}x${video.height}` : null,
    bandwidth: Math.ceil(peakBps),
    averageBandwidth: Math.ceil((spanBytes * 8) / totalSeconds),
    indexBytes: total + segtab.length + init.length + playlist.length,
    warnings,
    indexedAt: new Date().toISOString(),
    faststart: null,
  };
  const fs = planFaststart(moov, layout, src.size);
  if ("why" in fs) warnings.push(`no faststart MP4: ${fs.why}`);
  else meta.faststart = fs;

  return {
    meta,
    init,
    segtab,
    playlist,
    segmentsLength: total,
    // ---- pass 2: write
    async writeSegments(sink) {
      const CHUNK = 1 << 20;
      let out = new Uint8Array(CHUNK);
      let used = 0;
      let written = 0;
      let k = 0;
      await segment(moov, tracks, target, async (s) => {
        if (s.recordLength !== segtabEntries[k][1]) throw new Error(`pass mismatch at segment ${k}`);
        k++;
        if (used + s.recordLength > out.length) {
          if (used) {
            await sink(out.subarray(0, used));
            written += used;
            out = new Uint8Array(Math.max(CHUNK, s.recordLength));
            used = 0;
          } else out = new Uint8Array(s.recordLength);
        }
        writeRecord(s, out, used);
        used += s.recordLength;
      });
      if (used) {
        await sink(out.subarray(0, used));
        written += used;
      }
      if (written !== total) throw new Error(`wrote ${written} of ${total} index bytes`);
    },
    async writeFaststart(sink) {
      const f = meta.faststart;
      if (!f) throw new Error("file has no faststart layout");
      shiftChunkOffsets(moov, moov.length, false);
      if (f.mdatStart) await sink(await src.read(0, f.mdatStart));
      for (let o = 0; o < moov.length; o += 1 << 20) await sink(moov.subarray(o, Math.min(moov.length, o + (1 << 20))));
    },
  };
}

// ---------------------------------------------------------------- faststart MP4

const MAX_FASTSTART_PREFIX = 1 << 20; // bytes allowed before mdat (normally just ftyp)

/** Decides whether the file can be served with its moov moved in front of the mdat. */
function planFaststart(moov: Uint8Array, layout: TopBox[], fileSize: number): Faststart | { why: string } {
  const mdats = layout.filter((b) => b.type === "mdat");
  const mv = layout.find((b) => b.type === "moov");
  if (!mv) return { why: "no moov" };
  if (mdats.length !== 1) return { why: `${mdats.length} mdat boxes` };
  const mdat = mdats[0];
  if (mv.off < mdat.off) return { why: "already faststart" };
  if (mdat.off > MAX_FASTSTART_PREFIX) return { why: "too much data before mdat" };
  if (mdat.off + mdat.size > fileSize) return { why: "mdat runs past the end of the file" };
  // Every chunk must lie inside the mdat (nothing else moves with it), and the shifted offsets
  // must still fit their tables (a 32-bit stco near 4 GB could overflow).
  const bad = shiftChunkOffsets(moov, moov.length, true, mdat.off, mdat.off + mdat.size);
  if (bad) return { why: bad };
  return { headLen: mdat.off + moov.length, mdatStart: mdat.off, mdatSize: mdat.size, size: mdat.off + moov.length + mdat.size };
}

const STBL_PATH = new Set(["moov", "trak", "mdia", "minf", "stbl"]);

/**
 * Adds `shift` to every stco/co64 entry. With dryRun, changes nothing and returns why the shift
 * can't be applied (or null if it can), also checking each offset lies in [lo, hi).
 */
function shiftChunkOffsets(moov: Uint8Array, shift: number, dryRun: boolean, lo = 0, hi = Infinity): string | null {
  const dv = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
  let why: string | null = null;
  const walk = (from: number, to: number) => {
    let o = from;
    while (o + 8 <= to && !why) {
      let size = dv.getUint32(o);
      const type = String.fromCharCode(moov[o + 4], moov[o + 5], moov[o + 6], moov[o + 7]);
      let hdr = 8;
      if (size === 1) { size = Number(dv.getBigUint64(o + 8)); hdr = 16; }
      else if (size === 0) size = to - o;
      if (size < hdr || o + size > to) { why = `bad ${type} box in moov`; return; }
      if (STBL_PATH.has(type)) walk(o + hdr, o + size);
      else if (type === "stco" || type === "co64") {
        const wide = type === "co64";
        const n = dv.getUint32(o + hdr + 4);
        let p = o + hdr + 8;
        if (p + n * (wide ? 8 : 4) > o + size) { why = `${type} table runs past its box`; return; }
        for (let i = 0; i < n; i++, p += wide ? 8 : 4) {
          const v = wide ? Number(dv.getBigUint64(p)) : dv.getUint32(p);
          if (dryRun) {
            if (v < lo || v >= hi) { why = "a chunk lies outside the mdat"; return; }
            if (!wide && v + shift > 0xffffffff) { why = "32-bit chunk offsets would overflow"; return; }
          } else if (wide) dv.setBigUint64(p, BigInt(v + shift));
          else dv.setUint32(p, v + shift);
        }
      }
      o += size;
    }
  };
  walk(0, moov.length);
  return why;
}

/** Short, URL-safe token identifying one indexed state of a source file. */
export async function versionToken(etag: string | null, size: number, segmentSeconds: number): Promise<string> {
  const data = new TextEncoder().encode(`${INDEX_FORMAT}|${etag ?? ""}|${size}|${segmentSeconds}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...digest.subarray(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
