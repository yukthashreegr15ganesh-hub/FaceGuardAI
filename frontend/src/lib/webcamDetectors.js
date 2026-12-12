import * as ort from 'onnxruntime-web/wasm';

let yunetSessionPromise = null;
let haarCascadePromise = null;

function iou(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const interW = Math.max(0, x2 - x1);
  const interH = Math.max(0, y2 - y1);
  const inter = interW * interH;
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

function nms(boxes, nmsThreshold = 0.35) {
  const sorted = [...boxes].sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
  const kept = [];
  for (const cand of sorted) {
    let suppressed = false;
    for (const prev of kept) {
      if (iou(cand, prev) > nmsThreshold) {
        suppressed = true;
        break;
      }
    }
    if (!suppressed) kept.push(cand);
  }
  return kept;
}

export async function loadYuNetSession() {
  if (!yunetSessionPromise) {
    ort.env.wasm.wasmPaths = '/ort/';
    ort.env.wasm.numThreads = 1;
    yunetSessionPromise = ort.InferenceSession.create('/models/face_detection_yunet_2023mar.onnx', {
      executionProviders: ['wasm'],
    }).catch((err) => {
      yunetSessionPromise = null;
      throw err;
    });
  }
  return yunetSessionPromise;
}

/**
 * Genuine browser-local YuNet ONNX inference.
 * Pads dimensions to multiples of 32 and decodes anchor-free stride 8/16/32 heads.
 */
export async function detectWithYuNetLocal(imageData, scoreThreshold = 0.6, nmsThreshold = 0.35) {
  const session = await loadYuNetSession();
  const srcW = imageData.width;
  const srcH = imageData.height;
  const padW = Math.ceil(srcW / 32) * 32;
  const padH = Math.ceil(srcH / 32) * 32;
  const planeSize = padW * padH;

  // BGR planar float32 [0..255], matching OpenCV FaceDetectorYN input layout
  const inputData = new Float32Array(3 * planeSize);
  const pixels = imageData.data;
  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW * 4;
    const dstRow = y * padW;
    for (let x = 0; x < srcW; x++) {
      const sIdx = srcRow + x * 4;
      const dIdx = dstRow + x;
      inputData[dIdx] = pixels[sIdx + 2]; // B
      inputData[planeSize + dIdx] = pixels[sIdx + 1]; // G
      inputData[2 * planeSize + dIdx] = pixels[sIdx]; // R
    }
  }

  const tensor = new ort.Tensor('float32', inputData, [1, 3, padH, padW]);
  const outputs = await session.run({ input: tensor });

  const candidates = [];
  for (const stride of [8, 16, 32]) {
    const clsData = outputs[`cls_${stride}`].data;
    const objData = outputs[`obj_${stride}`].data;
    const boxData = outputs[`bbox_${stride}`].data;
    const cols = Math.floor(padW / stride);
    const count = clsData.length;

    for (let i = 0; i < count; i++) {
      const clsScore = Math.max(0, Math.min(1, clsData[i]));
      const objScore = Math.max(0, Math.min(1, objData[i]));
      const score = Math.sqrt(clsScore * objScore);
      if (score < scoreThreshold) continue;

      const row = Math.floor(i / cols);
      const col = i % cols;
      const bOffset = i * 4;
      const dx = boxData[bOffset];
      const dy = boxData[bOffset + 1];
      const dw = boxData[bOffset + 2];
      const dh = boxData[bOffset + 3];

      const cx = (col + dx) * stride;
      const cy = (row + dy) * stride;
      const w = Math.exp(dw) * stride;
      const h = Math.exp(dh) * stride;

      const x = Math.max(0, Math.round(cx - w / 2));
      const y = Math.max(0, Math.round(cy - h / 2));
      const bw = Math.max(1, Math.min(srcW - x, Math.round(w)));
      const bh = Math.max(1, Math.min(srcH - y, Math.round(h)));

      if (x < srcW && y < srcH) {
        candidates.push({
          x,
          y,
          width: bw,
          height: bh,
          confidence: Number(score.toFixed(4)),
          detector: 'yunet',
        });
      }
    }
  }

  return nms(candidates, nmsThreshold);
}

function parseHaarXml(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const cascade = doc.querySelector('cascade');
  if (!cascade) {
    throw new Error('Invalid OpenCV Haar Cascade XML file.');
  }

  const width = parseInt(cascade.querySelector(':scope > width')?.textContent || '24', 10);
  const height = parseInt(cascade.querySelector(':scope > height')?.textContent || '24', 10);

  const featureNodes = cascade.querySelectorAll(':scope > features > _');
  const features = Array.from(featureNodes).map((featNode) => {
    const rectNodes = featNode.querySelectorAll('rects > _');
    const rects = Array.from(rectNodes).map((r) => {
      const parts = r.textContent.trim().split(/\s+/).map(Number);
      return { x: parts[0], y: parts[1], w: parts[2], h: parts[3], weight: parts[4] };
    });
    return rects;
  });

  const stageNodes = cascade.querySelectorAll(':scope > stages > _');
  const stages = Array.from(stageNodes).map((stageNode) => {
    const threshold = parseFloat(stageNode.querySelector(':scope > stageThreshold')?.textContent || '0');
    const weakNodes = stageNode.querySelectorAll(':scope > weakClassifiers > _');
    const weakClassifiers = Array.from(weakNodes).map((weakNode) => {
      const internal = weakNode.querySelector('internalNodes')?.textContent.trim().split(/\s+/).map(Number) || [];
      const leaves = weakNode.querySelector('leafValues')?.textContent.trim().split(/\s+/).map(Number) || [];
      return {
        featureIdx: internal[2],
        threshold: internal[3],
        leftVal: leaves[0],
        rightVal: leaves[1],
      };
    });
    return { threshold, weakClassifiers };
  });

  return { width, height, features, stages };
}

export async function loadHaarCascade() {
  if (!haarCascadePromise) {
    haarCascadePromise = fetch('/models/haarcascade_frontalface_default.xml')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Haar Cascade XML.');
        return res.text();
      })
      .then(parseHaarXml)
      .catch((err) => {
        haarCascadePromise = null;
        throw err;
      });
  }
  return haarCascadePromise;
}

function groupRectangles(rects, minNeighbors = 3) {
  if (rects.length === 0) return [];
  const clusters = [];
  const used = new Array(rects.length).fill(false);

  for (let i = 0; i < rects.length; i++) {
    if (used[i]) continue;
    const group = [rects[i]];
    used[i] = true;
    for (let j = i + 1; j < rects.length; j++) {
      if (used[j]) continue;
      if (iou(rects[i], rects[j]) >= 0.4) {
        group.push(rects[j]);
        used[j] = true;
      }
    }
    if (group.length >= minNeighbors) {
      const n = group.length;
      const x = Math.round(group.reduce((s, r) => s + r.x, 0) / n);
      const y = Math.round(group.reduce((s, r) => s + r.y, 0) / n);
      const width = Math.round(group.reduce((s, r) => s + r.width, 0) / n);
      const height = Math.round(group.reduce((s, r) => s + r.height, 0) / n);
      clusters.push({ x, y, width, height, confidence: null, detector: 'haar' });
    }
  }
  return nms(clusters, 0.35);
}

/**
 * Genuine browser-local Viola-Jones Haar Cascade detector using OpenCV's XML model.
 */
export async function detectWithHaarLocal(imageData, scaleFactor = 1.15, minNeighbors = 3) {
  const cascade = await loadHaarCascade();
  const w = imageData.width;
  const h = imageData.height;
  const iw = w + 1;
  const integral = new Float64Array(iw * (h + 1));
  const sqIntegral = new Float64Array(iw * (h + 1));
  const pixels = imageData.data;

  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    let rowSq = 0;
    const pRow = (y - 1) * w * 4;
    const iRow = y * iw;
    const prevRow = (y - 1) * iw;
    for (let x = 1; x <= w; x++) {
      const pIdx = pRow + (x - 1) * 4;
      const gray = 0.299 * pixels[pIdx] + 0.587 * pixels[pIdx + 1] + 0.114 * pixels[pIdx + 2];
      rowSum += gray;
      rowSq += gray * gray;
      integral[iRow + x] = integral[prevRow + x] + rowSum;
      sqIntegral[iRow + x] = sqIntegral[prevRow + x] + rowSq;
    }
  }

  const rectSum = (buf, rx, ry, rw, rh) => {
    const x2 = rx + rw;
    const y2 = ry + rh;
    return buf[y2 * iw + x2] - buf[ry * iw + x2] - buf[y2 * iw + rx] + buf[ry * iw + rx];
  };

  const rawHits = [];
  const baseW = cascade.width;
  const baseH = cascade.height;
  const safeScaleFactor = Math.max(1.08, scaleFactor);

  for (let scale = 1.6; ; scale *= safeScaleFactor) {
    const winW = Math.round(baseW * scale);
    const winH = Math.round(baseH * scale);
    if (winW > w || winH > h) break;
    if (winW < 32 || winH < 32) continue;

    const invArea = 1.0 / (winW * winH);
    const step = Math.max(2, Math.round(scale * 2));

    for (let y = 0; y <= h - winH; y += step) {
      for (let x = 0; x <= w - winW; x += step) {
        const mean = rectSum(integral, x, y, winW, winH) * invArea;
        const variance = rectSum(sqIntegral, x, y, winW, winH) * invArea - mean * mean;
        const std = variance > 1.0 ? Math.sqrt(variance) : 1.0;

        let passed = true;
        for (let s = 0; s < cascade.stages.length; s++) {
          const stage = cascade.stages[s];
          let stageSum = 0;
          const weaks = stage.weakClassifiers;
          for (let k = 0; k < weaks.length; k++) {
            const wc = weaks[k];
            const rects = cascade.features[wc.featureIdx];
            let featSum = 0;
            for (let r = 0; r < rects.length; r++) {
              const rc = rects[r];
              const rx = x + Math.round(rc.x * scale);
              const ry = y + Math.round(rc.y * scale);
              const rw = Math.round(rc.w * scale);
              const rh = Math.round(rc.h * scale);
              featSum += rectSum(integral, rx, ry, rw, rh) * rc.weight;
            }
            stageSum += featSum * invArea < wc.threshold * std ? wc.leftVal : wc.rightVal;
          }
          if (stageSum < stage.threshold) {
            passed = false;
            break;
          }
        }
        if (passed) {
          rawHits.push({ x, y, width: winW, height: winH });
        }
      }
    }
  }

  return groupRectangles(rawHits, Math.max(1, minNeighbors));
}
