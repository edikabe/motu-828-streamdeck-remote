export function key(bg: string, body = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 100 100" font-family="Arial, Helvetica, sans-serif" font-weight="700">${bg}${body}</svg>`;
}
export function text(x: number, y: number, value: string, size: number, color: string, anchor = 'middle') {
  return `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${value}</text>`;
}
export function path(d: string, stroke: string, width: number) {
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}
export function db(value: number) {
  return value <= -100 ? '−∞' : String(Math.round(value * 10) / 10).replace('-', '−');
}

export function disc(x: number, y: number, r: number, fill: string) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
}
export function box(x: number, y: number, w: number, h: number, fill: string, r = 2) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
}
export function alpha(a: number, s: string) {
  return `<g opacity="${a}">${s}</g>`;
}
export function polygon(coords: string, color: string) {
  return `<path d="${coords}Z" fill="${color}"/>`;
}
export function digits(value: string, x: number, y: number, w: number, color: string) {
  const table = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg'];
  const bars = ['M4 2H16', 'M18 5V15', 'M18 21V31', 'M4 34H16', 'M2 21V31', 'M2 5V15', 'M4 18H16'];
  if (!/^[−0-9]+$/.test(value)) return text(x, y + 10, value, Math.min(30, w / (value.length * 0.65)), color);
  const s = Math.min(1.16, w / (value.length * 25 - 5));
  return (
    `<g transform="translate(${x} ${y})scale(${s}) skewX(-5) translate(${-(value.length * 25 - 5) / 2} -18)">` +
    [...value]
      .map(
        (n, j) =>
          `<g transform="translate(${j * 25})">` +
          bars
            .map((b, k) => alpha((table[Number(n)] || 'g').includes('abcdefg'[k]) ? 1 : 0.09, path(b, color, 3.8)))
            .join('') +
          '</g>',
      )
      .join('') +
    '</g>'
  );
}
export const typography = (
  x: number,
  y: number,
  s: string,
  size: number,
  col: string,
  weight = 500,
  anchor = 'middle',
  spacing = 0,
) =>
  `<text x="${x}" y="${y}" fill="${col}" font-family="Helvetica Neue,Arial,sans-serif" font-size="${size}" letter-spacing="${spacing}" font-weight="${weight}" text-anchor="${anchor}">${s}</text>`;
export const strokeBox = (x: number, y: number, w: number, h: number, r: number, color: string, width = 1.6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
