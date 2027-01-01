export function printLayout(n: number) {
  const cols = n === 4 ? 2 : 1,
    w = n === 3 ? 660 : 1000,
    pad = 30,
    gap = 20,
    pw = (w - pad * 2 - gap * (cols - 1)) / cols,
    ph = n === 1 ? 1070 : n === 2 ? 645 : n === 3 ? 400 : 495
  const rows = n / cols,
    footer = n === 3 ? 158 : 205,
    h = pad + rows * ph + (rows - 1) * gap + footer
  return { cols, w, pad, gap, pw, ph, h, footer }
}
