export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export const fmt = (s: number) => {
  if (!isFinite(s)) return '--:--';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2,'0');
  return `${m}:${sec}`;
};


