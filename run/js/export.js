// In-browser video export, one deterministic frame at a time.
//  1. WebCodecs VideoEncoder (H.264) + mp4-muxer → MP4 with exact 1/30 s timestamps.
//     Chrome, Edge, Safari 16.4+ (incl. iPhone), recent Firefox where H.264 encoding exists.
//  2. Fallback: MediaRecorder on canvas.captureStream(0). The recorder is paused while each frame
//     renders and resumed for exactly one frame interval, so slow frames don't speed the video up.
//     MP4 where the browser records it (Safari), otherwise WebM.

const MUXER = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs';

export async function pickMethod(width, height, fps) {
  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a', 'avc1.640028', 'avc1.42e028']) {
      const config = { codec, width, height, bitrate: bitrate(width, height), framerate: fps, avc: { format: 'avc' } };
      try {
        const r = await VideoEncoder.isConfigSupported(config);
        if (r.supported) return { kind: 'webcodecs', config: r.config || config, mime: 'video/mp4', ext: 'mp4' };
      } catch {}
    }
  }
  if (typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream) {
    const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((m) => MediaRecorder.isTypeSupported(m));
    if (mime) return { kind: 'mediarecorder', mime, ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' };
  }
  return null;
}

const bitrate = (w, h) => Math.round(w * h * 30 * 0.14); // ≈ 8.7 Mbps at 1080×1920

/**
 * @param o { canvas, width, height, fps, frames, method, draw: async (i) => void, onProgress, isCancelled }
 */
export async function encode(o) {
  return o.method.kind === 'webcodecs' ? viaWebCodecs(o) : viaRecorder(o);
}

async function viaWebCodecs({ canvas, width, height, fps, frames, method, draw, onProgress, isCancelled }) {
  const { Muxer, ArrayBufferTarget } = await import(MUXER);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width, height, frameRate: fps }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let failure = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failure = e; } });
  encoder.configure(method.config);
  const dur = Math.round(1e6 / fps);
  for (let i = 0; i < frames; i++) {
    if (isCancelled()) { try { encoder.close(); } catch {} return null; }
    if (failure) throw failure;
    await draw(i);
    const vf = new VideoFrame(canvas, { timestamp: i * dur, duration: dur });
    encoder.encode(vf, { keyFrame: i % (fps * 2) === 0 });
    vf.close();
    while (encoder.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 4));
    onProgress((i + 1) / frames);
  }
  await encoder.flush();
  if (failure) throw failure;
  encoder.close();
  muxer.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}

async function viaRecorder({ canvas, fps, frames, method, draw, onProgress, isCancelled }) {
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: method.mime, videoBitsPerSecond: bitrate(canvas.width, canvas.height) });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise((r) => { rec.onstop = r; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await draw(0);
  rec.start(1000);
  for (let i = 0; i < frames; i++) {
    if (isCancelled()) { rec.stop(); await stopped; return null; }
    if (i > 0) { await draw(i); rec.resume(); }
    track.requestFrame ? track.requestFrame() : stream.requestFrame?.();
    await wait(1000 / fps);
    if (i < frames - 1) rec.pause();
    onProgress((i + 1) / frames);
  }
  rec.stop();
  await stopped;
  track.stop();
  return new Blob(chunks, { type: method.mime.split(';')[0] });
}
