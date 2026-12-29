"""조각(sculpt) → 게임용 모델: 격자 → 줄이기 → UV 펼치기 → 텍스처 굽기 → GLB
    python3 build.py <출력 폴더> [이름 ...]
필요한 것: g++(make), numpy, pillow, xatlas, fast-simplification"""
import json, os, struct, subprocess, sys, time, io
import numpy as np, xatlas, fast_simplification
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; NAMES = sys.argv[2:] or ['rabbit', 'rabbit_w', 'star', 'star_w', 'bear', 'bear_w', 'clown', 'clown_w', 'sheep', 'doll']; TMP = '/tmp/sculpt' + os.environ.get('SIZE', ''); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
TRIS = dict(rabbit=46000, rabbit_w=62000, star=44000, star_w=64000, bear=44000, bear_w=78000, clown=50000, clown_w=74000, sheep=46000, doll=56000); CELL = dict(rabbit=.0065, rabbit_w=.0055, star=.006, star_w=.0055, bear=.011, bear_w=.0095, clown=.0055, clown_w=.0055, sheep=.006, doll=.0055); SIZE = int(os.environ.get('SIZE', 2048))
CUT = dict(rabbit=[['eyeL'], ['eyeR']], rabbit_w=[['eyeL'], ['eyeR']], doll=[['headA'], ['headC'], ['cage'], ['armP', 'foreP', 'handP']])
run = lambda *a: subprocess.run([os.path.join(HERE, 'sculpt'), *map(str, a)], check=True)
def get(f, t): n = struct.unpack('I', f.read(4))[0]; return np.frombuffer(f.read(n * np.dtype(t).itemsize), t)
def put(f, a): f.write(struct.pack('I', a.size)); f.write(a.tobytes())
def put3(f, a): f.write(struct.pack('I', len(a))); f.write(a.astype('<f4').tobytes())
def get3(f): n = struct.unpack('I', f.read(4))[0]; return np.frombuffer(f.read(n * 12), '<f4').reshape(-1, 3)
def build(n):
    t0 = time.time(); a, b, c, d = [f'{TMP}/{n}.{k}' for k in 'abcd']; run('mesh', n, CELL[n], a)
    with open(a, 'rb') as f: P = get3(f); T = get(f, '<i4').reshape(-1, 3)
    # 떠 있는 작은 조각 제거
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    k, lab = connected_components(coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), shape=(len(P),) * 2)); cnt = np.bincount(lab); T = T[cnt[lab[T[:, 0]]] > 60]
    P, T = fast_simplification.simplify(P.astype(np.float32), T.astype(np.int32), target_count=TRIS[n], agg=4); u = np.unique(T); m = np.zeros(len(P), int); m[u] = np.arange(len(u)); P = P[u]; T = m[T].astype(np.int32)
    with open(b, 'wb') as f: put3(f, P); put(f, T.ravel())
    run('attrs', n, b, c)
    with open(c, 'rb') as f: P = get3(f); N = get3(f); F = get(f, '<f4'); J = get(f, 'u1').reshape(-1, 4); W = get(f, '<f4').reshape(-1, 4)
    A = xatlas.Atlas(); A.add_mesh(P, T.astype(np.uint32), N); co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_iterations = 1; co.normal_deviation_weight = 1.2; co.max_cost = 4; po.resolution = 2048; po.padding = 5; po.bilinear = True; po.bruteForce = False; A.generate(co, po); vm, T, UV = A[0]; P, N, F, J, W = P[vm], N[vm], F[vm], J[vm], W[vm]
    # 기준 자세에서 스치기만 한 부품끼리 붙은 삼각형은 끊는다 (움직일 때 길게 늘어나지 않게)
    names = [b_['name'] for b_ in json.loads(subprocess.run([os.path.join(HERE, 'sculpt'), 'bones', n], capture_output=True, text=True).stdout)]; grp = np.array([next((i + 1 for i, g in enumerate(CUT.get(n, [])) if x in g), 0) for x in names])[J[:, 0]]; g3 = grp[T.astype(int)]; T = T[(g3[:, 0] == g3[:, 1]) & (g3[:, 1] == g3[:, 2])]
    t1 = time.time(); 
    with open(b, 'wb') as f: put3(f, P); put3(f, N); put(f, UV.astype('<f4')); put(f, T.astype('<i4').ravel())
    run('bake', n, b, SIZE, d); raw = np.fromfile(d, 'u1'); S = SIZE * SIZE; col = raw[:S * 4].reshape(SIZE, SIZE, 4); nor = raw[S * 4:S * 7].reshape(SIZE, SIZE, 3).copy(); nor[..., 1] = 255 - nor[..., 1]; orm = raw[S * 7:].reshape(SIZE, SIZE, 3)
    hole = col[..., 3] == 0; mean = col[~hole][:, :3].mean(0); col = col[..., :3].copy(); col[hole] = mean; orm = orm.copy(); orm[hole] = (200, 220, 0)
    def enc(x, q): s = io.BytesIO(); Image.fromarray(x).save(s, 'WEBP', quality=q, method=4); return s.getvalue()
    imgs = [enc(col, 86), enc(nor, 88), enc(orm, 82)]
    # GLB
    bones = json.loads(subprocess.run([os.path.join(HERE, 'sculpt'), 'bones', n], capture_output=True, text=True).stdout); ix = {b['name']: i for i, b in enumerate(bones)}; blob = bytearray(); views, acc = [], []
    def view(x, target=None): 
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(x), **({'target': target} if target else {})}); blob.extend(x); return len(views) - 1
    def accessor(x, ct, ty, norm=False, target=34962, **k): acc.append({'bufferView': view(x.tobytes(), target), 'componentType': ct, 'count': len(x) if ty != 'SCALAR' else x.size, 'type': ty, **({'normalized': True} if norm else {}), **k}); return len(acc) - 1
    w8 = np.floor(W * 255 + .5).astype(int); w8[:, 0] += 255 - w8.sum(1); n16 = np.zeros((len(N), 4), '<i1'); n16[:, :3] = np.round(N / np.linalg.norm(N, axis=1, keepdims=True) * 127); fur = np.zeros((len(F), 4), 'u1'); fur[:, 0] = np.clip(F / .05 * 255, 0, 255)
    at = {'POSITION': accessor(P.astype('<f4'), 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), 'TEXCOORD_0': accessor(UV.astype('<f4'), 5126, 'VEC2'), 'JOINTS_0': accessor(J.astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': accessor(w8.astype('u1'), 5121, 'VEC4', True), '_FUR': accessor(fur, 5121, 'VEC4', True)}
    acc.append({'bufferView': len(views), 'componentType': 5120, 'count': len(N), 'type': 'VEC3', 'normalized': True}); view(n16.tobytes(), 34962); views[-1]['byteStride'] = 4; at['NORMAL'] = len(acc) - 1
    idx = accessor(T.astype('<u2' if len(P) < 65536 else '<u4').ravel(), 5123 if len(P) < 65536 else 5125, 'SCALAR', target=34963)
    ibm = np.tile(np.eye(4, dtype='<f4'), (len(bones), 1, 1)); 
    for i, b_ in enumerate(bones): ibm[i, 3, :3] = [-v for v in b_['at']]
    ib = accessor(ibm.reshape(-1, 16), 5126, 'MAT4', target=None); nodes = []
    for b_ in bones: p = bones[ix[b_['parent']]]['at'] if b_['parent'] else [0, 0, 0]; kids = [i for i, q in enumerate(bones) if q['parent'] == b_['name']]; nodes.append({'name': b_['name'], 'translation': [x - y for x, y in zip(b_['at'], p)], **({'children': kids} if kids else {})})
    nodes.append({'name': n, 'mesh': 0, 'skin': 0}); iv = [view(x) for x in imgs]
    g = {'asset': {'version': '2.0', 'generator': 'starlight sculpt'}, 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': [0, len(nodes) - 1]}], 'nodes': nodes, 'skins': [{'joints': list(range(len(bones))), 'inverseBindMatrices': ib, 'skeleton': 0}],
         'meshes': [{'name': n, 'primitives': [{'attributes': at, 'indices': idx, 'material': 0}]}], 'materials': [{'name': n, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}],
         'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'images': [{'bufferView': v, 'mimeType': 'image/webp'} for v in iv], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    while len(blob) % 4: blob.append(0)
    g['buffers'][0]['byteLength'] = len(blob); js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(f'{OUT}/{n}.glb', 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print(n, 'verts', len(P), 'tris', len(T), 'charts', A.chart_count, 'fill %.2f' % (1 - hole.mean()), 'KB', [len(x) >> 10 for x in imgs], os.path.getsize(f'{OUT}/{n}.glb') >> 10, 'sec %.0f+%.0f' % (t1 - t0, time.time() - t1), flush=True)
for n in NAMES: build(n)
