# Frame sequence

Drop your numbered frames here.

## Expected format

- **Filename pattern:** `0001.jpg`, `0002.jpg`, ... `0150.jpg` (4-digit zero-padded)
- **Count:** 150 frames (configurable in `src/components/ScrollSequence.tsx` via `TOTAL_FRAMES`)
- **Resolution:** 1280x720 (any size works, but match the canvas aspect ratio for best results)
- **Format:** `.jpg` (smallest), or change `FRAME_EXT` in `ScrollSequence.tsx` to `.webp` / `.png`

## Generating frames from a video (reference)

```bash
ffmpeg -i your-video.mp4 -vf "fps=30,scale=1280:720" public/frames/%04d.jpg
```

If your video produces more or fewer frames than 150, just update `TOTAL_FRAMES` in `src/components/ScrollSequence.tsx` to match.
