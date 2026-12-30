# Prepara dos láminas de texturas fotográficas (Poly Haven, CC0): color y normal+rugosidad
import urllib.request as u, os, sys, numpy as np, concurrent.futures as cf
from PIL import Image
from scipy.ndimage import gaussian_filter
OUT = sys.argv[1]; N = 512
B = 'https://huggingface.co/datasets/felsager/polyhaven_1k/resolve/main/textures/polyhaven_1k/'
# capa: (textura, fuerza del relieve)
L = ['clean_asphalt', 'worn_asphalt', 'square_brick_paving', 'stone_pavers', 'concrete_floor_worn_001', 'gravel_floor_02', 'dirt', 'farm_soil',
     'sparse_grass', 'white_stucco', 'worn_plaster_wall', 'red_brick', 'concrete_wall_006', 'clay_roof_tiles', 'terracotta_floor_tiles', 'corrugated_iron_02',
     'dark_wood', 'painted_metal_shutter', 'large_sandstone_blocks_01', 'granite_tile', 'plastered_wall_04', 'asphalt_05', 'brick_wall_10', 'bark_platanus']
os.makedirs('dl/tx', exist_ok=True)
def get(n):
    for s in ('diff', 'rough'):
        f = f'dl/tx/{n}_{s}.jpg'
        if not os.path.exists(f):
            open(f, 'wb').write(u.urlopen(B + f'{n}_{s}_1k.jpg', timeout=40).read())
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(get, L))
C = Image.new('RGB', (N * 6, N * 4)); R = Image.new('RGB', (N * 6, N * 4)); P = Image.new('RGB', (256 * 6, 256 * 4))
for i, n in enumerate(L):
    d = Image.open(f'dl/tx/{n}_diff.jpg').convert('RGB').resize((N, N), Image.LANCZOS)
    r = np.asarray(Image.open(f'dl/tx/{n}_rough.jpg').convert('L').resize((N, N), Image.LANCZOS))
    a = np.asarray(d).astype(float); g = a.mean(2) / 255
    h = gaussian_filter(g, .8, mode='wrap') - gaussian_filter(g, 24, mode='wrap')
    s = 5.5; dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    l = np.sqrt(dx * dx + dy * dy + 1)
    nr = np.stack([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, r], 2).clip(0, 255).astype('uint8')
    # se quita la variación grande de color para que no se note la repetición
    m = a.mean((0, 1)); lo = np.stack([gaussian_filter(a[..., k], 60, mode='wrap') for k in range(3)], 2)
    a = (a - (lo - m) * .8).clip(0, 255).astype('uint8')
    x, y = (i % 6) * N, (i // 6) * N
    C.paste(Image.fromarray(a), (x, y)); R.paste(Image.fromarray(nr), (x, y)); P.paste(Image.fromarray(a).resize((256, 256)), ((i % 6) * 256, (i // 6) * 256))
    print(i, n, m.round(), a.std().round(1))
C.save(OUT + '/materiales.jpg', quality=86); R.save(OUT + '/relieve.jpg', quality=88, subsampling=0); P.save('shots/tex.jpg')
print(os.path.getsize(OUT + '/materiales.jpg'), os.path.getsize(OUT + '/relieve.jpg'))
