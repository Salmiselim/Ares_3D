# Partner logos

Turns partner logo photos (even blurry ones or phone screenshots) into the
clean, transparent logo files used by the sliding "Our partners" banner.
Each logo keeps its own colours. Only the parts that would disappear into the
page get a second colour for that theme: white lettering turns dark on the
light page, dark lettering turns light on the dark page.

1. Put the photos in `src/` as `<id>.jpg` (for example `src/velora.jpg`).
2. Decode them (Windows PowerShell):
   `./dump.ps1 -Dir (Get-Location)`
3. Add the logo to `LOGOS` in `process.js`:
   - where it is in the photo: `crop`, plus `disc` for a round profile picture;
   - `bg`, the background colour, which is taken out;
   - `refs`, the logo's colours: `keep` parts stay as they are, `ink1` / `ink2`
     parts get the light and dark colours given in `inks`;
   - `inside` when patches of the background colour belong to the logo (letters
     cut out of a shape, a white belly); `close` if it leaks through a thin outline;
   - a `bg` ref for other colours to take out (a white frame, gold swirls);
     `paint` to cover small decorations first (a lantern over the logo);
   - `outline` for a sticker-style border too close to the background to tell
     apart (white on cream): it is drawn again as an even band around the logo.
   Areas are rectangles `[x0, y0, x1, y1]` in photo pixels, or tests `(x, y) => …`.
4. Run `node process.js ../../public/partners <id>`. It writes `<id>.png` and
   `<id>-ink1.png`…, prints the logo's `aspect`, `fill` and `inks`, and saves
   previews in `out/`: `preview-<id>.png` (light and dark page) and `strip.png`
   (the banner as a screen shows it). Set `ZOOM=3` to enlarge the previews, and
   `DEBUG_INSIDE=1` to see what counts as outside the logo (`out/z-outside.png`).
5. Add the partner to `src/app/partners.ts` with those numbers.
