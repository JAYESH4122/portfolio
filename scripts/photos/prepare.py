"""Makes the hero's photos from the two video clips.

  python3 scripts/photos/prepare.py <work folder> <portrait-cutout.png> public/images

The work folder holds, per clip, the video frames (`turn`, `front`) and the masks a
background-removal model made of them (`turn-mask`, `front-mask`; a 720 px square
from x = 440), all named 001.png and so on. The masks here came from ISNet.

Both clips have a flat grey background. It is taken out of every edge pixel exactly,
so no light rim is left around hair, fingers or sleeves on the red field.
Needs Pillow, numpy, scipy and opencv.
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd

work, portrait, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
GREY = 215.0
LEFT = 440
# Pictures are kept at the size of the video: more pixels would only cost memory.
CLIPS = {
    "desktop": dict(
        clip="turn",
        frames=[22, 24, 26, 29, 32, 34, 36, 38, 40, 42, 44, 46, 48, 51, 54, 57, 60, 63, 66, 70, 74]
        + [78, 81, 84, 86, 88, 90, 92, 94, 96, 98, 101, 105, 110, 118]
        + [153, 155, 157, 159, 160, 161, 162, 163, 164, 165, 166, 168],
        area=dict(left=-140, right=716, top=-50, bottom=1060),
        steady=False,
    ),
    "phone": dict(
        clip="front",
        # Every frame from the hand leaving the pocket until the snap has settled. From 60 on the other hand moves.
        frames=list(range(24, 60)),
        # Light skin is as bright as the background here: only gaps the model saw too are opened.
        certain=0.8,
        # Spots checked by eye: frames, box in the video (left, top, right, bottom), and what it is.
        spots=[
            ((43, 53), (612, 286, 642, 310), "his"),  # the nail of the little finger
            ((57, 59), (955, 622, 1002, 668), "his"),  # light on the other cuff
            ((24, 24), (674, 518, 690, 540), "cloth"),  # a fleck where the arm is about to leave the body
            ((35, 35), (583, 438, 600, 480), "background"),  # between the moving hand and the sleeve
        ],
        area=dict(left=-124, right=716, top=-24, bottom=974),
        steady=True,
    ),
}
sift = cv2.SIFT_create(5000)


def align(a, b, mask=None, slack=3.0):
    """The move, turn and scale that lays picture `a` on `b`."""
    (k1, d1), (k2, d2) = sift.detectAndCompute(a, mask), sift.detectAndCompute(b, None)
    pairs = [m for m, n in cv2.BFMatcher().knnMatch(d1, d2, k=2) if m.distance < 0.75 * n.distance]
    matrix, _ = cv2.estimateAffinePartial2D(
        np.float32([k1[m.queryIdx].pt for m in pairs]), np.float32([k2[m.trainIdx].pt for m in pairs]), ransacReprojThreshold=slack
    )
    return matrix


still = np.array(Image.open(portrait).convert("LA")).astype(float)
page = (still[..., 0] * still[..., 1] / 255 + GREY * (1 - still[..., 1] / 255)).astype(np.uint8)


def cut(frame, mask, certain=0.9, marks=()):
    """Tone and alpha of one video frame."""
    tone = frame.astype(float)
    # Video compression leaves square blocks of pure black in dark cloth. Level them with what is around, and smooth only there.
    level = np.maximum(tone, 9).astype(np.float32)
    smooth = cv2.GaussianBlur(cv2.medianBlur(level, 5), (0, 0), 2.2)
    even = np.clip((30 - nd.maximum_filter(smooth, 5)) / 14, 0, 1)
    tone = level + (smooth - level) * cv2.GaussianBlur(even.astype(np.float32), (0, 0), 1)
    alpha = np.zeros_like(tone)
    alpha[:, LEFT : LEFT + 720] = mask.astype(float) / 255
    # Pure background the model was unsure about, or took for him: patches between arm and body, or between fingers.
    # What touches the outside and is not among dark cloth is the soft edge of a hand, and stays.
    calm = cv2.GaussianBlur(tone, (0, 0), 0.8)
    cloth = cv2.blur((tone < 70).astype(np.float32), (25, 25))
    spots, n = nd.label((np.abs(calm - GREY) < 11) & (alpha > 0.03))
    outside = nd.binary_dilation(alpha <= 0.03, iterations=2)
    gaps = np.zeros(tone.shape, bool)
    for i, where in enumerate(nd.find_objects(spots), 1):
        patch = spots[where] == i
        among = cloth[where][patch].mean()
        # In the middle of dark cloth even a speck of grey is a gap.
        if certain < 0.9 and among > 0.7:
            gaps[where] |= patch
            continue
        if patch.sum() < 7 or (np.abs(calm[where] - GREY) < 5)[patch].sum() < 5:
            continue
        sure = alpha[where][patch].mean()
        # A bright spot on him, such as the tip of the nose, is small and the model is certain of it.
        if sure > 0.96 and patch.sum() < 60:
            continue
        enclosed = not outside[where][patch].any()
        if among > 0.55 or (enclosed and sure < certain):
            gaps[where] |= patch
    alpha *= 1 - np.clip(cv2.GaussianBlur(nd.binary_dilation(gaps).astype(np.float32), (0, 0), 0.8) * 1.35, 0, 1)
    for (left, top, right, bottom), what in marks:
        box = np.s_[top:bottom, left:right]
        if what == "his":
            alpha[box] = np.where(mask[top:bottom, left - LEFT : right - LEFT] > 40, 1, alpha[box])
        elif what == "cloth":
            tone[box] = np.minimum(tone[box], 14)
            alpha[box] = 1
        else:
            alpha[box] *= np.clip((205 - calm[box]) / 25, 0, 1)
    # On the edge of dark cloth the grey itself tells how much of it is seen.
    dark = nd.minimum_filter(np.where(alpha > 0.97, calm, 255), 7)
    exact = np.clip((GREY - 3 - tone) / np.maximum(GREY - 3 - dark, 1), 0, 1)
    alpha = np.where((alpha > 0.03) & (alpha < 0.75) & (dark < 60), np.minimum(alpha, exact), alpha)
    alpha = np.clip((alpha - 0.08) / 0.86, 0, 1)
    # Take the grey out of what is left of it, and out of the last pixel inside dark cloth.
    tone = np.where(alpha > 0.04, np.clip((tone - (1 - alpha) * GREY) / np.maximum(alpha, 0.04), 0, 255), 0)
    rim = (alpha > 0) & (nd.minimum_filter(alpha, 5) < 0.5) & (dark < 60)
    tone = np.where(rim, np.minimum(tone, dark + 26), tone)
    return tone, alpha * 255


def extend(t, a, area, scale):
    """The clip ends above the portrait's lower edge. What is missing comes from the portrait, as wide as he is there."""
    row = lambda y: round((y - area["top"]) * scale)
    edges = lambda line: np.flatnonzero(line > 128)[[0, -1]]
    left, right = edges(a[row(962)])
    from_left, from_right = edges(still[962, :, 1])
    y, x = np.mgrid[0 : a.shape[0], 0 : a.shape[1]].astype(np.float32)
    x = from_left + (x - left) * (from_right - from_left) / (right - left)
    y = np.minimum(y / scale + area["top"], page.shape[0] - 3).astype(np.float32)
    more = [cv2.remap(still[..., c].astype(np.float32), x.astype(np.float32), y, cv2.INTER_LINEAR) for c in (0, 1)]
    mix = np.clip((y - 945) / 22, 0, 1)
    return t + (more[0] - t) * mix, a + (more[1] - a) * mix


for name, clip in CLIPS.items():
    folder = work / clip["clip"]
    read = lambda i: cv2.imread(str(folder / f"{i:03d}.png"), 0)
    first = read(1)
    base = align(first, page, slack=4)
    laid = cv2.warpAffine(first, base, (page.shape[1], page.shape[0]), borderValue=GREY)
    # The black and white of the portrait.
    same = (still[..., 1] > 250) & (np.abs(laid.astype(float) - still[..., 0]) < 45)
    gain, lift = np.polyfit(laid[same].astype(float), still[..., 0][same], 1)
    area = clip["area"]
    scale = 1 / np.hypot(*base[0, :2])
    size = (round((area["right"] - area["left"]) * scale), round((area["bottom"] - area["top"]) * scale))
    head = np.zeros_like(first)
    head[60:262, 716:904] = 255
    target = out / "snap" / name
    target.mkdir(parents=True, exist_ok=True)
    for old in target.glob("*.webp"):
        old.unlink()
    drift = np.zeros(2)
    if clip["steady"]:
        # Head and body stay where they are: the small sway of the clip is taken out.
        points = []
        for i in clip["frames"]:
            move = align(read(i), first, head, 2)
            c = np.array([810, 160, 1])
            points.append(move @ c - c[:2])
        points = nd.gaussian_filter1d(np.array(points), 1.2, axis=0, mode="nearest")
    for n, i in enumerate(clip["frames"]):
        marks = [(box, what) for (a, b), box, what in clip.get("spots", []) if a <= i <= b]
        tone, alpha = cut(read(i), cv2.imread(str(work / (clip["clip"] + "-mask") / f"{i:03d}.png"), 0), clip.get("certain", 0.9), marks)
        move = base.copy()
        if clip["steady"]:
            move[:, 2] += base[:, :2] @ points[n]
        move[:, 2] -= [area["left"], area["top"]]
        move *= scale
        lay = lambda c: cv2.warpAffine(c.astype(np.float32), move, size, flags=cv2.INTER_CUBIC)
        a = np.clip(lay(alpha), 0, 255)
        t = lay(tone * alpha / 255) / np.maximum(a / 255, 1e-3) * gain + lift
        # The black of the portrait.
        t = t - 7 * np.clip((60 - t) / 40, 0, 1)
        t = np.where(a > 0, np.clip(t, 0, 250), 0)
        if area["bottom"] > 1000:
            t, a = extend(t, a, area, scale)
        image = Image.merge("LA", [Image.fromarray(np.uint8(c + 0.5)) for c in (np.clip(t, 0, 254), np.clip(a, 0, 254))])
        image.convert("RGBA").save(target / f"{n + 1:02d}.webp", quality=66, alpha_quality=80, method=6)
    kb = sum(f.stat().st_size for f in target.glob("*.webp")) / 1024
    print(name, len(clip["frames"]), "photos", size, f"{kb:.0f} KB, tone x{gain:.2f} {lift:+.0f}, 1 px = {1 / scale:.3f} portrait px")
