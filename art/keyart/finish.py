"""Color timing, practical lamp halation, and delivery crops.
Reads straight-alpha 16-bit Cycles plates. Coordinates are relative to the hero."""

import argparse
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SCRATCH = ROOT / ".local" / "keyart"
MEDIA = ROOT / "web" / "media"
F = np.float32


def rgb(r, g, b):
    return np.array([r, g, b], dtype=F)


def smooth(lo, hi, value):
    t = np.clip((value - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def blur(img, radius):
    if radius < 0.25:
        return img
    scale = max(1, int(radius / 6.5))
    if scale > 1:
        small = cv.resize(img, None, fx=1 / scale, fy=1 / scale, interpolation=cv.INTER_AREA)
        small = cv.GaussianBlur(small, (0, 0), radius / scale)
        return cv.resize(small, (img.shape[1], img.shape[0]), interpolation=cv.INTER_LINEAR)
    return cv.GaussianBlur(img, (0, 0), radius)


def value(img):
    return cv.transform(img, rgb(0.23, 0.68, 0.09)[None, :])


def read(path):
    pixels = cv.imread(str(path), cv.IMREAD_UNCHANGED)
    if pixels is None:
        raise FileNotFoundError(path)
    alpha = pixels[:, :, 3:].astype(F) / 65535.0 if pixels.shape[2] == 4 else None
    return pixels[:, :, 2::-1].astype(F) / 65535.0, alpha


def screen(base, layer):
    return 1.0 - (1.0 - np.clip(base, 0.0, 1.0)) * np.exp(-layer)


class Timing:
    def __init__(self, cast, back, overscan=1.0):
        self.actor, self.alpha = read(cast)
        self.bg, _ = read(back)
        assert self.actor.shape == self.bg.shape and self.alpha is not None
        self.h, self.w = self.bg.shape[:2]
        self.wide = round(self.w / overscan)
        self.high = round(self.wide * 0.48)
        self.x = (np.arange(self.w, dtype=F)[None, :] + 0.5) / self.wide
        self.y = (np.arange(self.h, dtype=F)[:, None] + 0.5 - self.h * 0.5) / self.high + 0.5
        self.unit = self.wide / 2000.0

    def pool(self, x, y, rw, rh):
        return np.exp(-(((self.x - x) / rw) ** 2) - ((self.y - y) / rh) ** 2)

    def set_grade(self):
        im = self.bg
        x, y, u = self.x, self.y, self.unit
        # Keep the key strong, while cooling and darkening the nearer rack rows.
        focus = self.pool(0.763, 0.37, 0.21, 0.66)
        sunlight = self.pool(0.802, 0.192, 0.108, 0.391)
        floor = self.pool(0.735, 0.927, 0.328, 0.149)
        cast_light = np.clip(focus * 0.97 + sunlight * 0.43 + floor * 0.8, 0.0, 1.0)[:, :, None]
        im = blur(im, 1.39 * u)
        raw = im.copy()
        luma = value(im)[:, :, None]
        cool = im * rgb(0.436, 0.666, 0.962) + rgb(0.019, 0.064, 0.127)
        cool = cool * 0.89 + luma * rgb(0.08, 0.081, 0.089)
        warm = im * rgb(0.953, 0.763, 0.646) + rgb(0.031, 0.046, 0.064)
        im = cool * (1.0 - cast_light) + warm * cast_light
        # Keep the alternating cool uprights and hot beam flanges legible in motion.
        side = 1.0 - smooth(0.057, 0.231, np.abs(x - 0.753))
        mix = (1.0 - side) * 0.43 * (1.0 - smooth(0.74, 0.926, y))
        tint = raw * rgb(0.817, 0.846, 0.98) + rgb(0.025, 0.021, 0.066)
        tint += (raw - luma) * rgb(0.236, 0.22, 0.24)
        im += mix[:, :, None] * (tint - im)
        # Scatter through the truss openings, decreasing with distance.
        beams = np.zeros((self.h, self.w), F)
        for source, dx, width, amount in [
            (0.498, -0.365, 0.005, 0.136),
            (0.526, -0.369, 0.013, 0.262),
            (0.562, -0.374, 0.023, 0.438),
            (0.594, -0.396, 0.003, 0.155),
            (0.612, -0.421, 0.017, 0.368),
            (0.647, -0.422, 0.006, 0.285),
            (0.704, -0.445, 0.024, 0.492),
            (0.746, -0.461, 0.009, 0.188),
            (0.859, -0.464, 0.032, 0.282),
            (0.938, -0.519, 0.06, 0.167),
        ]:
            center = source + dx * y
            penumbra = width + 0.019 * np.maximum(0.0, y)
            beams += amount * np.exp(-(((x - center) / penumbra) ** 2))
        beams *= smooth(-0.136, 0.019, y) * (1.0 - smooth(0.143, 0.718, y))
        beams *= 1.03 + 0.19 * np.cos(8.0 * x + 4.0 * y)
        glow = 0.376 * sunlight + 0.057 * focus + 0.177 * self.pool(0.594, 0.765, 0.128, 0.183)
        im = screen(im, (glow + beams)[:, :, None] * rgb(1.0, 0.634, 0.327))
        # Slightly cooler at the far corners, warm reflected fire on the floor.
        rim = smooth(0.04, 0.34, np.abs(x - 0.723)) * 0.33 + 0.166 * smooth(0.24, 0.61, np.abs(y - 0.54))
        im *= 1.0 - rim[:, :, None]
        im = screen(im, self.pool(0.89, 0.76, 0.119, 0.043)[:, :, None] * rgb(0.359, 0.14, 0.025))
        im *= 1.0 - 0.196 * self.pool(0.721, 0.115, 0.061, 0.113)[:, :, None]
        return im

    def actor_grade(self):
        im = self.actor.copy()
        light = value(im)[:, :, None]
        # Extra edge contrast on enamel and tyres, saturation protected on yellow.
        p = im * (1.0 + 0.091) - light * 0.091
        p = p * rgb(1.042, 1.013, 0.975) + rgb(0.014, 0.025, 0.049) * (1.0 - light) ** 1.14
        p *= 1.0 - self.pool(0.732, 0.155, 0.055, 0.149)[:, :, None] * rgb(0.008, 0.049, 0.17)
        p += (p - blur(p, 3.55 * self.unit)) * 0.105
        return np.clip(p, 0.0, 1.0)

    def flare(self, im):
        # Beacon and work-light lens blooms track their actual film-space positions.
        x, y, u = self.x, self.y, self.unit
        for fx, fy, base, colour in [
            (0.804, 0.264, 0.94, rgb(1.0, 0.261, 0.016)),
            (0.727, 0.335, 0.74, rgb(0.89, 0.897, 0.83)),
        ]:
            dx, dy = x - fx, (y - fy) * 0.48
            halo = np.exp(-((dx / 0.028) ** 2 + (dy / 0.024) ** 2)) * 0.344
            halo += np.exp(-((dx / 0.013) ** 2 + (dy / 0.012) ** 2)) * 0.66
            halo += np.exp(-((dx / 0.047) ** 2 + ((dy + 0.071 * dx) / 0.00105) ** 2)) * 0.305
            im = screen(im, halo[:, :, None] * base * colour)
        bright = smooth(0.83, 0.982, value(im))
        for radius, gain in ((3.3, 0.074), (12.0, 0.123), (39.0, 0.092)):
            glare = blur(bright, u * radius)[:, :, None] * gain
            im = screen(im, glare * rgb(1.0, 0.77, 0.52))
        return im

    def compose(self):
        self.back = self.set_grade()
        self.fore = self.actor_grade()
        # Composite the defocused edges in linear-light space.
        scaled = np.maximum(0.0, self.back) ** 2.2 * (1.0 - self.alpha)
        im = (scaled + self.fore**2.2 * self.alpha) ** (1 / 2.2)
        im = self.flare(im)
        return np.clip(im, 0.0, 1.0)

    def crop(self, img, x, y, w, h):
        x0 = round(x * self.wide)
        y0 = round(self.h * 0.5 + (y - 0.5) * self.high)
        x1 = x0 + round(w * self.wide)
        y1 = y0 + round(h * self.high)
        if x0 < 0 or y0 < 0 or x1 > self.w or y1 > self.h:
            raise ValueError("Render with --overscan 1.2 for alternate crops")
        return img[y0:y1, x0:x1].copy()

    def hero(self, img):
        im = self.crop(img, 0, 0, 1, 1)
        x = self.x[:, : self.wide]
        y = (np.arange(self.high, dtype=F)[:, None] + 0.5) / self.high
        fall = smooth(0.195, 0.585, x + 0.012 * (y - 0.42))
        edge = ((1.0 - fall) * 0.849 + 0.081 * (1.0 - smooth(0.04, 0.487, x))) * (
            0.947 + 0.041 * np.abs(y - 0.5)
        )
        # Hold the cast out of the left-hand wash. Tiny fragments are dropped
        # in the reserved copy area, leaving only the defocused shelving.
        mask = self.crop(self.alpha, 0, 0, 1, 1)
        bg = self.crop(self.back, 0, 0, 1, 1)
        im += (bg - im) * (1.0 - smooth(0.41, 0.443, x))[:, :, None]
        edge *= 1.0 - 0.87 * mask[:, :, 0] * smooth(0.426, 0.462, x)
        haze = (
            rgb(0.029, 0.056, 0.092)
            + rgb(0.005, 0.032, 0.069) * np.exp(-(((y - 0.345) / 0.47) ** 2))[:, :, None]
        )
        im = im * (1.0 - edge[:, :, None]) + haze * edge[:, :, None]
        return im

    def mobile(self, img):
        w = 0.556
        h = w / 0.48
        return self.crop(img, 0.694 - w * 0.5, 0.501 - h * 0.5, w, h)

    def cover(self, img):
        h = 0.947
        w = h * 0.48 * 16 / 9
        c = self.crop(img, 0.696 - w * 0.5, 0.478 - h * 0.5, w, h)
        return np.clip(c * rgb(1.024, 1.028, 1.033), 0.0, 1.0)


def save(im, path, dims=None, quality=89):
    if dims:
        im = cv.resize(im, dims, interpolation=cv.INTER_AREA)
    im += 0.16 * (im - blur(im, 0.92))
    rng = np.random.default_rng(194)
    im += rng.normal(0.0, 0.00263, size=im.shape[:2]).astype(F)[:, :, None]
    out = Image.fromarray(np.uint8(np.clip(im * 255.0 + 0.5, 0.0, 255.0)))
    path.parent.mkdir(parents=True, exist_ok=True)
    opts = {"quality": quality, "method": 6} if path.suffix == ".webp" else {}
    out.save(path, **opts)
    print(path.name, out.size, round(path.stat().st_size / 1024), "KiB")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("stem", help="Render pair stem, e.g. master for mastercast.png and masterset.png")
    p.add_argument("--input", type=Path, default=SCRATCH)
    p.add_argument("--overscan", type=float, default=1.0)
    p.add_argument("--deliver", action="store_true")
    p.add_argument("--name", default="proof")
    args = p.parse_args()
    timing = Timing(
        args.input / (args.stem + "cast.png"), args.input / (args.stem + "set.png"), args.overscan
    )
    img = timing.compose()
    if args.deliver:
        save(timing.hero(img), MEDIA / "hero.webp", (3000, 1440), 89)
        save(timing.mobile(img), MEDIA / "hero-mobile.webp", (1440, 1440), 89)
        save(timing.cover(img), MEDIA / "cover.webp", (1920, 1080), 91)
    else:
        save(timing.hero(img), args.input / (args.name + ".png"))
        if args.overscan >= 1.19:
            save(timing.mobile(img), args.input / (args.name + "-mobile.png"))
            save(timing.cover(img), args.input / (args.name + "-cover.png"))


if __name__ == "__main__":
    main()
