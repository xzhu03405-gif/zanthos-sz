const MIN_MODULES_PER_SIDE = 21;
const QUIET_ZONE_MODULES = 4;

function loadImage(data) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('二维码图片无法解码'));
    image.src = data;
  });
}

/** Preserve the source bytes. Decoding measures an external CSS quiet border. */
export async function prepareQrImageData(data, {platform = ''} = {}) {
  if (typeof data !== 'string' || !data.startsWith('data:image/')) {
    throw new Error('二维码图片格式无效');
  }
  const image = await loadImage(data);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!(width > 0 && height > 0)) throw new Error('二维码图片尺寸无效');
  // Conservative bound if an official bitmap cannot be decoded locally.
  let modulePitch = Math.max(width, height) / MIN_MODULES_PER_SIDE;
  const raw = globalThis.jsQR;
  const decode = typeof raw === 'function' ? raw : raw?.default;
  if (typeof decode === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    if (context) {
      context.drawImage(image, 0, 0); // Analysis copy at the exact source dimensions.
      const pixels = context.getImageData(0, 0, width, height);
      const hit = decode(pixels.data, width, height, {inversionAttempts: 'dontInvert'});
      if (Number.isInteger(hit?.version) && hit.version >= 1 && hit.version <= 40) {
        const c = hit.location;
        const sides = c && [
          [c.topLeftCorner, c.topRightCorner], [c.bottomLeftCorner, c.bottomRightCorner],
          [c.topLeftCorner, c.bottomLeftCorner], [c.topRightCorner, c.bottomRightCorner],
        ];
        const lengths = sides?.map(([a, b]) => Math.hypot(a?.x - b?.x, a?.y - b?.y));
        if (lengths?.every(n => Number.isFinite(n) && n > 0)) {
          modulePitch = Math.max(...lengths) / (17 + 4 * hit.version);
        }
      }
    }
  }
  return {dataUrl: data, width, height, quietZonePx: Math.ceil(QUIET_ZONE_MODULES * modulePitch),
    platform, sourcePreserved: true};
}

const nativeQrLayouts = new WeakMap();

function syncNativeQrCard(image) {
  const layout = nativeQrLayouts.get(image);
  const dialog = image.closest('[data-login-dialog="v2"]');
  const card = image.closest('.modal-card');
  if (!layout || !dialog || !card || !dialog.contains(card)) return;
  const view = image.ownerDocument.defaultView;
  // Include actual padding, borders and occupied vertical scrollbar gutters at
  // every ancestor. A nominal 660px card can still leave less than 540px inside.
  let required = layout.width + 2 * layout.quiet;
  for (let node = image.parentElement; node; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    const number = key => Number.parseFloat(style[key]) || 0;
    const borders = number('borderLeftWidth') + number('borderRightWidth');
    required += number('paddingLeft') + number('paddingRight') + borders;
    required += Math.max(0, node.offsetWidth - node.clientWidth - borders);
    if (node === card) break;
  }
  card.dataset.qrNativeLayout = 'true';
  card.style.setProperty('--qr-native-card-width', `${Math.ceil(Math.max(400, required))}px`);
}

/** Apply one source pixel per CSS pixel, with the quiet border outside it. */
export function applyQrImagePresentation(image, presentation) {
  const quiet = presentation?.quietZonePx;
  const width = presentation?.width, height = presentation?.height;
  if (!image || !Number.isFinite(quiet) || quiet < 0 ||
      !Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1) {
    throw new Error('二维码显示参数无效');
  }
  const border = Math.ceil(quiet);
  image.style.setProperty('--qr-quiet-zone', `${border}px`);
  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  image.style.maxWidth = 'none';
  image.style.maxHeight = 'none';
  image.dataset.qrNativeSource = 'true';
  const viewport = image.closest('.qr-code-box');
  if (viewport) {
    viewport.classList.add('qr-native-viewport');
    viewport.tabIndex = 0;
    viewport.setAttribute('aria-label', '登录二维码原图，可滚动查看');
  }
  const prior = nativeQrLayouts.get(image);
  nativeQrLayouts.set(image, {width, quiet: border});
  const view = image.ownerDocument.defaultView;
  const sync = () => syncNativeQrCard(image);
  if (!prior) view.addEventListener('resize', sync, {passive: true});
  sync();
  // Callers reveal/mount the image immediately after this function returns.
  // Re-measure real chrome once that layout exists, without resizing the bitmap.
  view.requestAnimationFrame(() => {sync(); view.requestAnimationFrame(sync);});
  image.src = presentation.dataUrl;
}

/** Compatibility entry point for older callers; the source URL is unchanged. */
export async function normalizeQrImageData(data, options = {}) {
  return (await prepareQrImageData(data, options)).dataUrl;
}

/** Retained export: cropping is disabled by the current T-088 specification. */
export function qrWhiteCrop() { return null; }

export const qrImageNormalizationContract = Object.freeze({
  minModulesPerSide: MIN_MODULES_PER_SIDE,
  quietZoneModules: QUIET_ZONE_MODULES,
  cropPlatforms: Object.freeze([]),
  platforms: Object.freeze(['bilibili','douyin','kuaishou','xiaohongshu','weibo','tiktok','youtube']),
  sourcePreserved: true,
  quietZoneOutsideBitmap: true,
  allowUpscale: false,
  cssPixelsPerSourcePixel: 1,
  narrowViewport: 'scroll-at-source-size',
});
