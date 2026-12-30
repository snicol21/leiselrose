#!/usr/bin/env python3
"""Trace the About portrait and render a quick pen-style draw-on animation."""

from __future__ import annotations

import math
import os
import shutil
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "public/about/leisel-portrait.png"
OUT_DIR = ROOT / "public/about"
FRAME_DIR = Path("/tmp/about-portrait-frames")
PEACH = np.array([244, 178, 161], dtype=np.float32)
BG = np.array([11, 10, 12], dtype=np.uint8)
FPS = 30
DURATION_S = 2.6
WIDTH = 864
HEIGHT = 1152


def load_portrait() -> np.ndarray:
    image = np.array(Image.open(SRC).convert("RGB"))
    if image.shape[1] != WIDTH or image.shape[0] != HEIGHT:
        raise SystemExit(f"Unexpected portrait size {image.shape}")
    return image


def line_masks(image: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    blur = cv2.GaussianBlur(gray, (3, 3), 0)
    _, binary = cv2.threshold(blur, 50, 255, cv2.THRESH_BINARY)
    binary = cv2.morphologyEx(
        binary,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)),
    )
    skeleton = cv2.ximgproc.thinning(binary, thinningType=cv2.ximgproc.THINNING_ZHANGSUEN) > 0
    ink = gray > 22
    return gray, ink, skeleton


def rose_region_mask() -> np.ndarray:
    mask = np.zeros((HEIGHT, WIDTH), np.uint8)
    poly = np.array(
        [
            [648, 642],
            [812, 642],
            [812, 860],
            [790, 930],
            [760, 1000],
            [720, 1118],
            [340, 1118],
            [340, 1010],
            [430, 980],
            [500, 940],
            [545, 900],
            [575, 860],
            [600, 820],
            [618, 780],
            [630, 730],
            [640, 680],
        ],
        np.int32,
    )
    cv2.fillPoly(mask, [poly], 255)
    cv2.ellipse(mask, (720, 710), (95, 80), 0, 0, 360, 255, -1)
    return mask > 0


def neighbors(y: int, x: int, mask: np.ndarray) -> list[tuple[int, int]]:
    height, width = mask.shape
    found: list[tuple[int, int]] = []
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            ny, nx = y + dy, x + dx
            if 0 <= ny < height and 0 <= nx < width and mask[ny, nx]:
                found.append((ny, nx))
    return found


def lookahead_dir(path: list[tuple[int, int]]) -> tuple[float, float]:
    if len(path) < 2:
        return (0.0, 1.0)
    y0, x0 = path[max(0, len(path) - 6)]
    y1, x1 = path[-1]
    vy, vx = y1 - y0, x1 - x0
    norm = math.hypot(vy, vx) or 1.0
    return (vy / norm, vx / norm)


def trace_strokes(skeleton: np.ndarray) -> list[list[tuple[int, int]]]:
    kernel = np.array([[1, 1, 1], [1, 0, 1], [1, 1, 1]], np.uint8)
    degree = cv2.filter2D(skeleton.astype(np.uint8), -1, kernel)
    visited = np.zeros_like(skeleton, dtype=bool)
    strokes: list[list[tuple[int, int]]] = []

    def follow(start: tuple[int, int], first: tuple[int, int]) -> list[tuple[int, int]]:
        path = [start]
        visited[start] = True
        prev = start
        current = first
        while True:
            if visited[current]:
                break
            visited[current] = True
            path.append(current)
            candidates = [p for p in neighbors(*current, skeleton) if p != prev and not visited[p]]
            if not candidates:
                break
            if len(candidates) == 1:
                prev, current = current, candidates[0]
                continue
            vy, vx = lookahead_dir(path)
            scored = []
            for point in candidates:
                uy, ux = point[0] - current[0], point[1] - current[1]
                norm = math.hypot(uy, ux) or 1.0
                scored.append((vy * uy / norm + vx * ux / norm, point))
            scored.sort(reverse=True)
            if scored[0][0] >= 0.15:
                prev, current = current, scored[0][1]
            else:
                break
        return path

    endpoints = list(zip(*np.where(skeleton & (degree == 1))))
    for y, x in endpoints:
        if visited[y, x]:
            continue
        cand = neighbors(y, x, skeleton)
        if not cand:
            visited[y, x] = True
            continue
        path = follow((y, x), cand[0])
        if len(path) >= 8:
            strokes.append(path)

    leftover_y, leftover_x = np.where(skeleton & ~visited)
    for y, x in zip(leftover_y.tolist(), leftover_x.tolist()):
        if visited[y, x]:
            continue
        cand = [p for p in neighbors(y, x, skeleton) if not visited[p]]
        if not cand:
            visited[y, x] = True
            continue
        path = follow((y, x), cand[0])
        if len(path) >= 8:
            strokes.append(path)
    return strokes


def stroke_stats(path: list[tuple[int, int]]) -> dict[str, float]:
    ys = np.array([p[0] for p in path], dtype=np.float32)
    xs = np.array([p[1] for p in path], dtype=np.float32)
    return {
        "cx": float(xs.mean()),
        "cy": float(ys.mean()),
        "minx": float(xs.min()),
        "maxx": float(xs.max()),
        "miny": float(ys.min()),
        "maxy": float(ys.max()),
        "spanx": float(xs.max() - xs.min()),
        "spany": float(ys.max() - ys.min()),
        "length": float(len(path)),
    }


def classify_stroke(path: list[tuple[int, int]], rose_mask: np.ndarray) -> str:
    stats = stroke_stats(path)
    rose_hits = sum(1 for y, x in path if rose_mask[y, x])
    rose_ratio = rose_hits / max(len(path), 1)
    vertical_hair = stats["spany"] > 80 and stats["spanx"] < 90 and stats["cx"] < 650
    if rose_ratio >= 0.55 and not vertical_hair:
        return "rose"
    if 250 <= stats["cx"] <= 620 and 200 <= stats["cy"] <= 530 and stats["miny"] > 180:
        return "face"
    if vertical_hair or stats["spany"] > 120:
        return "hair"
    if stats["cy"] >= 530 and stats["cx"] < 640 and stats["maxy"] < 980:
        return "body"
    return "hair"


def order_strokes(
    strokes: list[list[tuple[int, int]]], rose_mask: np.ndarray
) -> list[tuple[str, list[tuple[int, int]]]]:
    grouped: dict[str, list[list[tuple[int, int]]]] = {"face": [], "hair": [], "body": [], "rose": []}
    for path in strokes:
        grouped[classify_stroke(path, rose_mask)].append(path)

    def face_key(path: list[tuple[int, int]]) -> tuple[float, float, float]:
        stats = stroke_stats(path)
        # Face outline first, then brows, eyes, nose, and smile.
        outline = 0.0 if stats["length"] > 80 or stats["spany"] > 90 else 1.0
        return (outline, stats["miny"], -stats["length"])

    def hair_key(path: list[tuple[int, int]]) -> tuple[float, float]:
        stats = stroke_stats(path)
        return (stats["miny"], stats["cx"])

    def body_key(path: list[tuple[int, int]]) -> tuple[float, float]:
        stats = stroke_stats(path)
        return (stats["miny"], stats["cx"])

    def rose_key(path: list[tuple[int, int]]) -> tuple[float, float]:
        stats = stroke_stats(path)
        # Vine first from the lower swirl, then stem, then bloom.
        return (-stats["maxy"], stats["cx"])

    ordered: list[tuple[str, list[tuple[int, int]]]] = []
    for path in sorted(grouped["face"], key=face_key):
        ordered.append(("face", path))
    for path in sorted(grouped["hair"], key=hair_key):
        # Draw hair from the crown downward, alternating sides a little.
        if path[0][0] > path[-1][0]:
            path = list(reversed(path))
        ordered.append(("hair", path))
    for path in sorted(grouped["body"], key=body_key):
        ordered.append(("body", path))
    for path in sorted(grouped["rose"], key=rose_key):
        ordered.append(("rose", path))
    return ordered


def stroke_maps(
    skeleton: np.ndarray, ordered: list[tuple[str, list[tuple[int, int]]]]
) -> tuple[np.ndarray, np.ndarray]:
    labels = np.full(skeleton.shape, -1, np.int32)
    progress = np.zeros(skeleton.shape, np.float32)
    for index, (_group, path) in enumerate(ordered):
        last = max(len(path) - 1, 1)
        for step, (y, x) in enumerate(path):
            labels[y, x] = index
            progress[y, x] = step / last
    return labels, progress


def schedule(ordered: list[tuple[str, list[tuple[int, int]]]]) -> list[tuple[float, float]]:
    windows = {
        "face": (0.02, 0.58),
        "hair": (0.38, 1.72),
        "body": (1.48, 1.98),
        "rose": (1.86, 2.38),
    }
    counts = {key: 0 for key in windows}
    for group, _path in ordered:
        counts[group] += 1
    seen = {key: 0 for key in windows}
    times: list[tuple[float, float]] = []
    for group, path in ordered:
        start_w, end_w = windows[group]
        index = seen[group]
        seen[group] += 1
        count = max(counts[group], 1)
        slot = (end_w - start_w) / count
        start = start_w + index * slot * 0.72
        duration = max(0.10, min(0.34, 0.08 + len(path) / 900))
        end = min(end_w, start + duration)
        times.append((start, end))
    return times


def peachify_rose(image: np.ndarray, gray: np.ndarray, rose_mask: np.ndarray) -> np.ndarray:
    out = image.astype(np.float32).copy()
    rose_ink = (gray > 18) & rose_mask
    lum = gray.astype(np.float32) / 255.0
    for channel in range(3):
        tinted = BG[channel] + (PEACH[channel] - BG[channel]) * np.clip(lum * 1.08, 0, 1)
        out[:, :, channel] = np.where(rose_ink, tinted, out[:, :, channel])
    return np.clip(out, 0, 255).astype(np.uint8)


def thicken_rose(image: np.ndarray, gray: np.ndarray, rose_mask: np.ndarray) -> np.ndarray:
    rose_bin = ((gray > 40) & rose_mask).astype(np.uint8) * 255
    thick = cv2.dilate(rose_bin, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    extra = (thick > 0) & (rose_bin == 0) & rose_mask
    out = image.copy()
    out[extra] = np.maximum(out[extra], np.array([168, 112, 102], dtype=np.uint8))
    # Stronger peach core on the bloom and vine.
    core = (gray > 90) & rose_mask
    out[core] = np.array([244, 178, 161], dtype=np.uint8)
    return out


def add_flourish(image: np.ndarray) -> np.ndarray:
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    # Soft peach flourish curling behind the rose, matching the site vine language.
    draw.arc((642, 648, 828, 842), start=210, end=28, fill=(244, 178, 161, 78), width=3)
    draw.arc((618, 900, 790, 1110), start=200, end=18, fill=(244, 178, 161, 58), width=2)
    blurred = overlay.filter(ImageFilter.GaussianBlur(radius=1.8))
    base = Image.fromarray(image).convert("RGBA")
    composed = Image.alpha_composite(base, blurred).convert("RGB")
    return np.array(composed)


def thicken_outline(image: np.ndarray, gray: np.ndarray, rose_mask: np.ndarray) -> np.ndarray:
    # A few thicker peach outline accents on the outer hair, away from the face.
    outline = np.zeros((HEIGHT, WIDTH), np.uint8)
    ink = (gray > 48).astype(np.uint8) * 255
    contours, _ = cv2.findContours(ink, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if contours:
        longest = max(contours, key=lambda item: cv2.arcLength(item, True))
        cv2.drawContours(outline, [longest], -1, 255, 2)
    accent = (outline > 0) & ~rose_mask & (gray > 28)
    # Keep the face, neck, and necklace clean.
    accent[200:560, 270:610] = False
    accent[540:820, 330:560] = False
    out = image.copy()
    mix = out.astype(np.float32)
    peach = PEACH.reshape(1, 1, 3)
    mix[accent] = mix[accent] * 0.55 + peach * 0.45
    return np.clip(mix, 0, 255).astype(np.uint8)


def build_final(image: np.ndarray, gray: np.ndarray, rose_mask: np.ndarray) -> np.ndarray:
    final = peachify_rose(image, gray, rose_mask)
    final = thicken_rose(final, gray, rose_mask)
    final = thicken_outline(final, gray, rose_mask)
    final = add_flourish(final)
    return final


def reveal_frame(
    image: np.ndarray,
    peach_image: np.ndarray,
    ink: np.ndarray,
    labels: np.ndarray,
    progress: np.ndarray,
    times: list[tuple[float, float]],
    t: float,
    ordered: list[tuple[str, list[tuple[int, int]]]],
) -> np.ndarray:
    frame = np.zeros_like(image)
    frame[:, :] = BG
    revealed = np.zeros(ink.shape, np.uint8)
    rose_revealed = np.zeros(ink.shape, np.uint8)
    heads: list[tuple[int, int, str]] = []
    brush = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    for index, (start, end) in enumerate(times):
        if t < start:
            continue
        local = 1.0 if t >= end else (t - start) / max(end - start, 1e-4)
        eased = local * local * (3 - 2 * local)
        stroke = (labels == index) & (progress <= eased + 0.02)
        if not np.any(stroke):
            continue
        stamp = np.zeros(ink.shape, np.uint8)
        stamp[stroke] = 255
        stamp = cv2.dilate(stamp, brush)
        if ordered[index][0] == "rose":
            rose_revealed = np.maximum(rose_revealed, stamp)
        else:
            revealed = np.maximum(revealed, stamp)
        if t < end:
            path = ordered[index][1]
            step = min(len(path) - 1, max(0, int(round(eased * (len(path) - 1)))))
            heads.append((path[step][0], path[step][1], ordered[index][0]))
    cream = ink & (revealed > 0) & (rose_revealed == 0)
    rose = ink & (rose_revealed > 0)
    frame[cream] = image[cream]
    frame[rose] = peach_image[rose]
    for y, x, group in heads:
        color = (244, 178, 161) if group == "rose" else (236, 226, 220)
        cv2.circle(frame, (x, y), 1, color, -1, lineType=cv2.LINE_AA)
    return frame


def write_png(path: Path, array: np.ndarray) -> None:
    Image.fromarray(array).save(path, optimize=True)


def encode_video(frame_dir: Path) -> None:
    mp4 = OUT_DIR / "leisel-portrait-draw.mp4"
    webm = OUT_DIR / "leisel-portrait-draw.webm"
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-framerate",
            str(FPS),
            "-i",
            str(frame_dir / "frame-%04d.png"),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-profile:v",
            "high",
            "-crf",
            "26",
            "-preset",
            "slow",
            "-movflags",
            "+faststart",
            "-an",
            str(mp4),
        ]
    )
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-framerate",
            str(FPS),
            "-i",
            str(frame_dir / "frame-%04d.png"),
            "-c:v",
            "libvpx-vp9",
            "-b:v",
            "0",
            "-crf",
            "34",
            "-row-mt",
            "1",
            "-an",
            str(webm),
        ]
    )


def main() -> None:
    image = load_portrait()
    gray, ink, skeleton = line_masks(image)
    rose_mask = rose_region_mask()
    strokes = trace_strokes(skeleton)
    ordered = order_strokes(strokes, rose_mask)
    print(
        "strokes",
        len(ordered),
        {group: sum(1 for item in ordered if item[0] == group) for group in ("face", "hair", "body", "rose")},
    )
    labels, progress = stroke_maps(skeleton, ordered)
    times = schedule(ordered)
    peach_image = thicken_rose(peachify_rose(image, gray, rose_mask), gray, rose_mask)
    final = build_final(image, gray, rose_mask)

    if FRAME_DIR.exists():
        shutil.rmtree(FRAME_DIR)
    FRAME_DIR.mkdir(parents=True)

    frame_count = int(round(DURATION_S * FPS))
    settle_start = 2.38
    for index in range(frame_count):
        t = index / FPS
        if t < settle_start:
            frame = reveal_frame(image, peach_image, ink, labels, progress, times, t, ordered)
        else:
            # Settle onto the approved portrait, then the peach final.
            drawn = reveal_frame(image, peach_image, ink, labels, progress, times, settle_start, ordered)
            remain = ink & np.all(drawn == BG, axis=2)
            drawn[remain] = image[remain]
            blend = min(1.0, (t - settle_start) / 0.16)
            frame = (
                drawn.astype(np.float32) * (1.0 - blend) + final.astype(np.float32) * blend
            ).astype(np.uint8)
        if index == frame_count - 1:
            frame = final
        write_png(FRAME_DIR / f"frame-{index:04d}.png", frame)

    Image.fromarray(final).save(OUT_DIR / "leisel-portrait-poster.png", optimize=True)
    encode_video(FRAME_DIR)
    print("wrote", OUT_DIR / "leisel-portrait-draw.mp4")


if __name__ == "__main__":
    main()
