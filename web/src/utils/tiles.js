// Pick one of four soft tile colours (see .tile-1 … .tile-4 in index.css) from a stable key,
// so a group or person keeps the same colour everywhere.
export function tileClass(key) {
  const text = String(key ?? '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return `tile-${(hash % 4) + 1}`;
}
