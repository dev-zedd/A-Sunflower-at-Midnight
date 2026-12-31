# A sunflower at midnight

Open the static gift with `npm start` and visit http://localhost:3000. Node 20 or newer is enough to build and serve the site. The browser uses only local files.

- Edit the letter, postscript, and captions in `src/story.html`.
- Edit the year and optional recording path in `build.mjs`. Use an empty path for a silent cassette without controls. Keep the recording in `assets/`.
- Run `npm run build` to produce `dist/`. The build inserts the clock with its original view box and styles. All of the new illustrations are inline SVGs apart from the separately illustrated night meadow.
- The two PNGs are the finished frames of the supplied silent clips. The garden is already 1080 × 1920, ready to save without resizing or a caption. The MP3 contains the original audio stream without the embedded cover art or tags.

## Browser checks

With the local server running, run `npm test` in another terminal. The tests need Playwright and Chromium. If they are absent, run `npm install --no-save playwright` and `npx playwright install chromium`. The test runner also accepts `BROWSER_PATH` for a Chromium executable and `BASE_URL` for a hosted copy.

The suite covers touch and keyboard operation, reduced motion, data saving, blocked playback, both drawings, the joke, cassette controls, download dimensions, and replay.

## Deployment

Publish only the contents of `dist/` as static files. The letter is accessible to anyone who knows the website address. Search engines are asked to leave the site unindexed.
