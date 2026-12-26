import { useEffect, useState } from 'react';
import type { Pano } from '../ui/panoHtml';

export interface Article {
  title: string;
  url: string;
  /** Plain text, one paragraph per line; "== Heading ==" lines start sections. */
  text: string;
}

export interface FortInfo {
  mr?: Article;
  en?: Article;
  panos?: Pano[];
}

// Kept out of the main bundle: on the website it is its own file, loaded when a fort page
// first opens (and kept by the offline cache); in the Android app it is part of the app.
let all: Promise<Record<string, FortInfo>> | null = null;
export function loadFortInfo(): Promise<Record<string, FortInfo>> {
  all ??= import('./fort-info.json').then((m) => ((m as { default?: unknown }).default ?? m) as Record<string, FortInfo>);
  return all;
}

/** The fort's history and 360° photos; undefined while loading. */
export function useFortInfo(id: string): FortInfo | undefined {
  const [info, setInfo] = useState<FortInfo | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadFortInfo()
      .then((x) => live && setInfo(x[id] ?? {}))
      .catch(() => live && setInfo({}));
    return () => {
      live = false;
    };
  }, [id]);
  return info;
}

export interface Block {
  heading?: string;
  paras: string[];
}

/** Splits article text into sections. */
export function toBlocks(text: string): Block[] {
  const out: Block[] = [{ paras: [] }];
  for (const line of text.split('\n')) {
    const h = line.match(/^==\s*(.*?)\s*==$/);
    if (h) out.push({ heading: h[1], paras: [] });
    else if (line.trim()) out[out.length - 1].paras.push(line.trim());
  }
  return out.filter((b) => b.paras.length);
}
