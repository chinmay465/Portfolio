import { PANNELLUM_CSS, PANNELLUM_JS } from './pannellumSource';

export interface Pano {
  file: string;
  width: number;
  height: number;
  page: string;
  original: string;
  artist: string;
  license: string;
  licenseUrl: string | null;
}

/** Commons serves a scaled copy at …/thumb/x/xy/Name.jpg/3840px-Name.jpg; sharp enough, and small enough to load on a phone. */
// Wikimedia serves thumbnails only at its standard widths; 3840 is the largest, and phones can
// draw it as one WebGL texture.
export const PANO_WIDTH = 3840;

export function panoImageUrl(p: Pano, width = PANO_WIDTH): string {
  const original = p.original.split(/[?#]/)[0];
  if (p.width <= width) return original;
  const m = original.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(.+)\/([^/]+)$/);
  if (!m) return original;
  return `${m[1]}/thumb/${m[2]}/${m[3]}/${width}px-${m[3]}`;
}

/** A small page that shows one equirectangular photo in Pannellum, for a web view or an iframe. */
export function panoHtml(p: Pano, loading: string, failed: string): string {
  const cfg = {
    type: 'equirectangular',
    panorama: panoImageUrl(p),
    autoLoad: true,
    showControls: true,
    showFullscreenCtrl: false,
    compass: false,
    hfov: 100,
    crossOrigin: 'anonymous',
    strings: { loadingLabel: loading, genericWebGLError: failed, unknownError: failed },
  };
  const json = JSON.stringify(cfg).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>${PANNELLUM_CSS}html,body,#pano{margin:0;width:100%;height:100%;background:#111}</style>
<script>${PANNELLUM_JS.replace(/<\/script/gi, '<\\/script')}</script></head>
<body><div id="pano"></div><script>pannellum.viewer('pano', ${json});</script></body></html>`;
}
