"""Rebuild the original planet sprites (Python, NumPy and Pillow)."""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 680
rng = np.random.default_rng(202608)
grid = rng.random((64, 64, 64)).astype('float32')


def noise(x, y, z, frequency, offset=0):
    coords = np.stack((x, y, z)) * frequency + 30.17 + offset
    base = np.floor(coords).astype('int32')
    frac = coords - base
    smooth = frac * frac * (3 - 2 * frac)
    out = np.zeros_like(x)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                a, b, c = smooth
                out += (a if i else 1-a) * (b if j else 1-b) * (c if k else 1-c) * grid[
                    (base[0]+i) % 64, (base[1]+j) % 64, (base[2]+k) % 64
                ]
    return out


def fbm(x, y, z, f, seed, layers=6):
    return sum(noise(x, y, z, f * 2**i, seed + i) * .5**(i+1) for i in range(layers))


def render(moon=False):
    y, x = np.mgrid[-1.035:1.035:SIZE*1j, -1.035:1.035:SIZE*1j]
    rr = np.hypot(x, y)
    z = np.sqrt(np.maximum(0, 1 - rr**2))
    altitude = fbm(x, y, z, 3.8, 5)
    sharp = fbm(x * 1.7, y, z, 24, 9, 4)
    if moon:
        color = np.stack([70 + altitude*135, 53 + altitude*95, 66 + altitude*95], axis=-1)
        for _ in range(94):
            center = rng.normal(size=3)
            center /= np.linalg.norm(center)
            distance = np.sqrt((x-center[0])**2 + (y-center[1])**2 + (z-center[2])**2)
            radius = rng.uniform(.018, .18)
            ring = np.exp(-((distance - radius) / (radius*.11)) ** 2)
            basin = np.exp(-(distance / (radius*.83)) ** 4)
            color += (ring*25 - basin*35)[..., None]
    else:
        fold = fbm(x, y, z, 2, 12)
        land = fbm(x + .52*fold, y + .3*fold, z, 2.7, 19)
        elevation = np.clip((land - .47) * 34, 0, 1)
        mountains = np.clip((altitude - .39)*2.8, 0, .7)
        water = np.stack([16 + 38*altitude, 24 + 76*altitude, 61 + 135*altitude], axis=-1)
        rock = np.stack([57 + 110*mountains, 51 + 85*mountains, 102 + 102*mountains], axis=-1)
        color = water + (rock - water) * elevation[..., None]
        bend = fbm(x*1.35, y, z, 3.2, 11)
        cloud = fbm(x*1.15 + bend*.6, y*2.2 + bend*.5, z + bend*.5, 3.5, 18, 7)
        cloud = np.clip((cloud - .465)*2.8, 0, .85) ** 1.35
        color += (np.array([210, 199, 237]) - color) * cloud[..., None]
    color += (sharp - .5)[..., None] * 36
    light = np.maximum(0, -.54*x - .47*y + .57*z)
    color = color * (.125 + .88 * light**.83)[..., None]
    if not moon:
        haze = (1-z)**3.8 * (.16 + .84 * light) * .85
        color += np.array([89, 112, 245]) * haze[..., None]
    color = np.clip(color, 0, 255)
    alpha = np.clip((1-rr)*SIZE/2 + .5, 0, 1)
    image = np.dstack((color, alpha*255)).astype('uint8')
    name = 'selene' if moon else 'astra'
    Image.fromarray(image).save(Path(__file__).resolve().parents[1] / 'public' / (name + '.webp'), quality=89, method=6)


render()
render(moon=True)
