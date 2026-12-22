"""The Blue Ridge round the farm, as it really is: draws public/blue-ridge.webp from the measured height of the land.

    pip install numpy scipy pillow
    python3 -I tools/ridge.py heights/ public/blue-ridge.webp      (about a minute, 6 GB of memory)

heights/ holds four files from the open Terrain Tiles on AWS (for Virginia they come from the US Geological Survey):
    https://s3.amazonaws.com/elevation-tiles-prod/skadi/N37/N37W079.hgt.gz   and N37W080, N38W079, N38W080

The picture goes all the way round, north at its left edge, then east. It reaches from the horizon up to TALL (Sky.tsx has the
same number). Two views in one: west and north from near Crozet, where the ridges stand one behind the other, and the
hills in the south as they are under Afton Mountain. Where both have land, the nearer is in front.
"""
import gzip, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

WIDE, HIGH = 16384, 520  # drawn at this size, then each four spots into one
TALL = HIGH * 2 * np.pi / WIDE
TURN = -25.0  # degrees: the range is turned a little, so its best part is behind the barn and the hens
SUN = np.radians(217 + TURN), np.radians(24)  # where the card's sun is: which way, and how high it lights the slopes from
SKADI, OUT = sys.argv[1], sys.argv[2]


def tile(name):
    with gzip.open(os.path.join(SKADI, name + ".hgt.gz")) as f:
        return np.frombuffer(f.read(), ">i2").reshape(3601, 3601).astype(np.float32)


land = np.vstack([np.hstack([tile("N38W080")[:-1, :-1], tile("N38W079")[:-1]]), np.hstack([tile("N37W080")[:, :-1], tile("N37W079")])])
land[land < -100] = 0
noise = np.random.default_rng(4)


def rough(size, shape=land.shape, seed=None, **more):
    n = gaussian_filter((seed or noise).standard_normal(shape).astype(np.float32), size, **more)
    return n / n.std()


fine, broad = rough(1.2), rough(7)


def view(lat, lon, up, soft, steep=2.0):
    """Looks out from there, `up` meters off the ground: how far each spot of the picture is, and its colors."""
    ky = 111000.0
    kx = ky * np.cos(np.radians(lat))
    ground = gaussian_filter(land, soft)
    at = lambda what, x, y: map_coordinates(what, [(39.0 - (lat + y / ky)) * 3600, ((lon + x / kx) + 80.0) * 3600], order=1, mode="nearest")
    sy, sx = np.gradient(ground, ky / 3600)
    sx = sx * ky / kx
    over = ground - gaussian_filter(ground, 14)  # ridges over the land round them, hollows under it
    way = (np.arange(WIDE) + 0.5) / WIDE * 2 * np.pi + np.radians(TURN)
    ups = (np.arange(HIGH) + 0.5) * TALL / HIGH
    steps = np.geomspace(1100, 85000, 2600)
    eye = float(at(ground, np.zeros(1), np.zeros(1))[0]) + up
    far = np.zeros((HIGH, WIDE), np.float32)
    for c in range(0, WIDE, 512):
        w = way[c : c + 512, None]
        seen = (at(ground, np.sin(w) * steps, np.cos(w) * steps) - eye - steps**2 / (2 * 7.4e6)) / steps * steep  # the earth is round
        highest = np.maximum.accumulate(seen, axis=1)
        for i, line in enumerate(highest):
            k = np.searchsorted(line, ups)
            far[:, c + i] = np.where(k < len(steps), steps[np.minimum(k, len(steps) - 1)], 0)
    hit = far > 0
    x, y = np.sin(way) * far, np.cos(way) * far
    pick = lambda what: np.where(hit, at(what, x, y), 0)
    gx, gy, high, n1, n2, crest = [pick(w) for w in (sx, sy, ground, fine, broad, over)]
    # The light on each slope.
    nx, ny = -gx * 2.6, -gy * 2.6
    size = np.sqrt(nx * nx + ny * ny + 1)
    sun = np.clip(((nx * np.sin(SUN[0]) + ny * np.cos(SUN[0])) * np.cos(SUN[1]) + np.sin(SUN[1])) / size, 0, 1)
    # Winter woods, with snow between the trunks: more of it high up and in the hollows. Firs in patches, and white fields low down.
    near = np.clip(1 - far / 30000, 0, 1)
    trunks = rough((3.0, 1.5), far.shape, np.random.default_rng(9), mode=("nearest", "wrap")) * np.clip(1.25 - far / 17000, 0.12, 1)
    tops = np.clip((high - 330) / 650, 0, 1)
    snow = np.clip(0.5 + 0.46 * tops + 0.15 * n1 * near + 0.14 * trunks + 0.08 * n2 - 0.12 * np.clip(crest / 50, -1, 1), 0, 1)
    field = np.clip((260 - high) / 60, 0, 1) * np.clip(n2 * 2 + 0.3, 0, 1)
    snow = np.maximum(snow, field * 0.95)[..., None]
    fir = (np.clip(n2 * 1.5 - 1.1, 0, 1) * (1 - field) * np.clip(1 - tops * 0.6, 0, 1))[..., None]
    hexed = lambda h: np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2
    c = hexed("#625b62") * (1 + 0.22 * np.clip(n1, -2, 2) * near)[..., None]
    c = c * (1 - fir) + hexed("#46555a") * fir
    c = c * (1 - snow) + hexed("#eef2f7") * snow
    c = c * (hexed("#ffe6cc") * 1.38 * sun[..., None] + hexed("#8db0dd") * (0.60 + 0.16 * np.clip(crest / 60, -1, 1))[..., None])
    # What makes the Blue Ridge blue: the air between here and there.
    air = 1 - np.exp(-far / 19000)[..., None]
    c = np.clip(c * (1 - air) + hexed("#a6c0e3") * air, 0, 1)
    # Each four spots into one.
    four = lambda v: (v[0::2, 0::2] + v[1::2, 0::2] + v[0::2, 1::2] + v[1::2, 1::2]) / 4
    much = four(hit.astype(np.float32))[..., None]
    return four(np.where(hit[..., None], c, 0)), much, four(np.where(hit, far, 0))[..., None] / np.maximum(much, 1e-6)


c1, m1, f1 = view(38.09, -78.62, 70, 1.7)
c2, m2, f2 = view(37.985, -78.80, 130, 1.9)
# The south only. Both cuts are where no land shows, so there is no seam.
at = np.arange(WIDE // 2)
south = ((at >= 1500) & (at < 4974))[None, :, None]
c2, m2 = c2 * south, m2 * south
front = np.where(m1 == 0, False, (m2 == 0) | (f1 <= f2))
c = np.where(front, c1 + c2 * (1 - m1), c2 + c1 * (1 - m2))  # the colors are already multiplied by how much is covered
much = np.where(front, m1 + m2 * (1 - m1), m2 + m1 * (1 - m2))
rgb = np.clip(c / np.maximum(much, 1e-6), 0, 1) ** (1 / 2.2)
# The empty part takes the color of the crest under it, so no edge shows when the picture is drawn small.
for x in range(rgb.shape[1]):
    k = int((much[:, x, 0] > 0).sum())
    rgb[k:, x] = rgb[max(0, k - 3) : k, x].mean(0) if k else (0.71, 0.78, 0.86)
picture = (np.clip(np.dstack([rgb, much])[::-1], 0, 1) * 255).astype(np.uint8)
Image.fromarray(picture, "RGBA").save(OUT, quality=90, method=6, exact=True, alpha_quality=85)
print(f"{WIDE // 2}x{HIGH // 2}, {os.path.getsize(OUT)} bytes, TALL = {TALL:.4f}")
