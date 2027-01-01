export interface Range {
  min: number;
  max: number;
  step: number;
}

export function snap(value: number, { min, max, step }: Range): number {
  const stepped = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, stepped));
}

/** The value under x, for a track whose thumb stays inside its width. */
export function valueAt(x: number, width: number, thumb: number, range: Range): number {
  const usable = width - thumb;
  if (usable <= 0) return range.min;
  return snap(range.min + ((x - thumb / 2) / usable) * (range.max - range.min), range);
}
