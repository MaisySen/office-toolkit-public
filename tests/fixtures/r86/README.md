# R86 media fixtures

`photo.heic` is a synthetic, single-frame HEVC image in a HEIC container. Its 240 × 180 pixels combine a red and green gradient with a blue checkerboard. The image was generated for these tests from raw RGB values with no external input image or camera metadata. It is covered by the project's Apache 2.0 license.

To regenerate it, run this snippet in this directory using Python 3.12.13 and `pillow-heif==1.9.0`. The original encoder used libheif 1.23.7 and x265 4.3+1. Encoded bytes can vary by platform and encoder.

```python
from pillow_heif import from_bytes

width, height = 240, 180
pixels = bytes(c for y in range(height) for x in range(width)
               for c in (x, y, 200 if (x // 30 + y // 30) % 2 else 40))
from_bytes("RGB", (width, height), pixels).save("photo.heic", quality=85)
```

The three `clip` files show a generated video test pattern with a steady tone. Both `tone` files contain a 440 Hz tone. These files exercise format detection and conversion.

From the project root, run `python -m pytest tests/test_r86.py -k heic` on Linux with GNU `timeout`, FFmpeg and ffprobe to check HEIC detection, rejection of mislabeled data, and conversion to JPEG and PNG.
