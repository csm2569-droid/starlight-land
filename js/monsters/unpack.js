// 몬스터 모양 파일을 게임 화면과 따로(워커에서) 읽고 푼다. 몇 MB의 글자를 숫자로 바꾸는 동안 게임이 멈추지 않는다
const ARRAY = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, f32: Float32Array };
export async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const g = await r.json(), attrs = {}, move = [];
  for (const [name, a] of Object.entries(g.attrs)) { const d = new ARRAY[a.type](a.data.length); for (let i = 0; i < d.length; i++) d[i] = a.data[i] * a.scale; attrs[name] = { data: d, size: a.size, norm: a.norm }; move.push(d.buffer); }
  const n = attrs.position.data.length / 3, index = g.index.length && n > 65535 ? new Uint32Array(g.index) : new Uint16Array(g.index), F = attrs.fur, keep = []; move.push(index.buffer);
  if (F) for (let i = 0; i < index.length; i += 3) if (F.data[index[i] * F.size] + F.data[index[i + 1] * F.size] + F.data[index[i + 2] * F.size] > .15 * (F.norm ? 255 : 1)) keep.push(index[i], index[i + 1], index[i + 2]);
  const hair = new index.constructor(keep); move.push(hair.buffer); return [{ name: g.name, bones: g.bones, attrs, index, hair }, move];
}
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = async ({ data: { id, url } }) => { try { const [g, move] = await unpack(url); self.postMessage({ id, g }, move); } catch (e) { self.postMessage({ id, error: String(e?.message ?? e) }); } };
