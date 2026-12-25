"""GLB를 공개 링크에서도 열리는 파일로 나눈다: 모양과 뼈대는 JSON, 그림은 webp.
사용: python3 split.py ../../monsters   (monsters/*.glb와 monsters/s/*.glb를 읽고 같은 폴더에 쓴다)"""
import json, struct, sys, glob, os
import numpy as np
T = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
KEYS = {'POSITION': 'position', 'NORMAL': 'normal', 'TEXCOORD_0': 'uv', 'JOINTS_0': 'skinIndex', 'WEIGHTS_0': 'skinWeight', '_FUR': 'fur'}

def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); base = 28 + n
    raw = lambda v: b[base + v.get('byteOffset', 0):base + v.get('byteOffset', 0) + v['byteLength']]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = 4 if v.get('byteStride') else N[a['type']]
        if v.get('byteStride') and a['componentType'] == 5126: k = v['byteStride'] // 4
        return np.frombuffer(raw(v), T[a['componentType']]).reshape(-1, k), a
    prim = g['meshes'][0]['primitives'][0]; attrs = {}
    for name, i in prim['attributes'].items():
        d, a = acc(i); f = a['componentType'] == 5126
        attrs[KEYS[name]] = {'size': int(d.shape[1]), 'type': {5120: 'i8', 5121: 'u8', 5126: 'f32'}[a['componentType']], 'norm': bool(a.get('normalized')), 'scale': 1e-5 if f else 1, 'data': (np.rint(d * 1e5).astype(int) if f else d.astype(int)).ravel().tolist()}
    skin = g['skins'][0]; inv = acc(skin['inverseBindMatrices'])[0].reshape(-1, 16); nodes = g['nodes']
    bones = [{'name': nodes[j]['name'], 'parent': next((k for k, q in enumerate(nodes) if j in q.get('children', [])), -1), 'at': [round(float(-inv[j][12 + k]), 5) for k in range(3)]} for j in skin['joints']]
    return {'name': g['meshes'][0]['name'], 'bones': bones, 'attrs': attrs, 'index': acc(prim['indices'])[0].ravel().astype(int).tolist()}, [raw(g['bufferViews'][i['bufferView']]) for i in g['images']]

root = sys.argv[1]
for p in sorted(glob.glob(root + '/*.glb')):
    id = os.path.basename(p)[:-4]; m, im = read(p); m2, im2 = read(f'{root}/s/{id}.glb'); same = m == m2
    json.dump(m, open(f'{root}/{id}.json', 'w'), separators=(',', ':'))
    for d, imgs in ((root, im), (root + '/s', im2)):
        for k, b in zip(('color', 'bump', 'rough'), imgs): open(f'{d}/{id}_{k}.webp', 'wb').write(b)
    print(id, 'same geometry' if same else 'DIFFERENT geometry', os.path.getsize(f'{root}/{id}.json'), im[0][8:12])
