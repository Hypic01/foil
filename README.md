# Foil

Tilt a trading card in the light, flip it over, and try different foil patterns on your own artwork. Foil runs locally in a WebGL 2 browser. It has no build step, external assets, or runtime dependencies.

![Orbit with the eight foil patterns](preview.jpg)

## Try it

Download and unzip the [source](https://github.com/Hypic01/foil/archive/refs/heads/main.zip), then open **index.html**. Keep the JavaScript and CSS files beside it.

Hover or drag a finger to tilt. Click or tap the card to flip. Use the left and right arrow keys to compare patterns and **F** for focus mode.

Choose **Add image** to set either side, or drop a picture onto the visible side. A 63:88 portrait crop works best. Images and settings live in the current tab and disappear on reload. The viewer never sends them to a server.

## Share a card

Choose **Share → Download interactive card** beside Add image. Send the HTML file as an attachment. Open it in a WebGL 2 browser to tilt and flip offline. The file opens on the side you were viewing. No hosting or account is required.

Anyone with the file can extract the full images, including areas outside the crop, and the active masks. Crop or redact private content before importing. Share only artwork you have permission to distribute. Only open HTML from people you trust.

## Make a two-layer finish

1. Open the pattern menu. Choose Rainbow, Etched, Cosmos, Starfoil, Prism, Glitter, Vertical or Oil slick.
2. Open the sliders and use **Foil** to control the reflection. Choose **Load mask** to keep a character matte while the background shines.
3. Under **Etch**, raise **Etch shine** to add a separate layer of simulated ridges. Choose Outlines, Border or Full card, or load a second mask for precise details like a signature. **Ridge size** controls the spacing. At zero shine this layer is off.
4. Under **Color**, choose one rank color or sweep from Bronze to Challenger. Adjust hue, saturation and brightness for the current face. Selecting the active rank again restores the underlying palette.

Use grayscale PNG masks with the same dimensions as the artwork. White reveals the effect, black hides it, and gray blends it. The shader reads the red channel multiplied by alpha. The two masks work independently. For example, paint the sky white in the foil mask and only the constellations white in the etch mask.

## Source

- **index.html** contains the controls and the GLSL fragment shader. The shader calculates a reflection from card coordinates and tilt, applies the etch pass, then adjusts color.
- **viewer.js** handles pointer input, textures, per-side settings and drawing.
- **prints.js** draws the two sample prints, Orbit and Solstice, with Canvas 2D.
- **style.css** controls the layout and card perspective.

The optional checks use Node.js and Playwright. From the project directory run

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium webkit
node test.cjs chromium
node test.cjs webkit
```

The tests compare rendered pixels for mask coverage, resets, patterns and rank presets. Set BROWSER_PATH to use an existing compatible browser executable.

## License

[MIT](LICENSE) covers the source and included demo artwork. You retain your rights to images you load.
