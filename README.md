# NIGHT SHIFT — Vesper Gas & Grocery

An explorable, rain-soaked roadside gas station at 2:47 AM, rendered in **three.js** through the lens of a police **bodycam**. You carry a phone with an LED flashlight. The night clerk stopped answering two hours ago.

When you arrive, everything is lit: the warm store windows, the caged wall lamps and the canopy tubes. Walk up to the store and the wall lamp by the ICE chest stutters and pops, then the sales floor lights cut out bank by bank. From then on it's you and the phone light.

Everything here is generated at runtime: geometry, PBR textures, signage, lighting and audio. The production build is about **880 KB**, with roughly 210 KB of gzipped JS and no image, model or audio files.

![Screenshots](docs/screenshots.jpg)

*These captures come from a CPU software renderer at reduced resolution and minimal bake quality, so expect a sharper, softer-shadowed result on a real GPU.*

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # static site in dist/
```

Click **BEGIN RECORDING**. The browser locks the mouse and starts the audio.

| Key | Action |
| --- | --- |
| `W A S D` / arrows | move |
| mouse | look |
| `Shift` | run |
| `C` / `Ctrl` | crouch |
| `F` | toggle the phone flashlight |
| `Q` | raise / lower the phone |
| `E` | interact (doors, notes, phones, breaker, van) |
| `Esc` | pause |
| `F3` | performance overlay |

On touch screens, the left half of the screen is a move stick and dragging on the right half looks around. A quick tap interacts. If the browser or an embedding frame refuses mouse capture, it falls back to left-drag to look.

The quality setting is on the title screen (AUTO / LOW / MEDIUM / HIGH / ULTRA / 4K UHD+) and is saved to localStorage. AUTO picks a preset from the GPU. You can also pass `?q=high` (or `?q=uhd`).

**4K UHD+** is the showcase tier for fast desktop GPUs:

- Every frame is rendered at **3840×2160 or more**. On a smaller display it is supersampled and area-filtered down. On a larger one it renders natively, up to 8K. Dynamic resolution never drops below 4K.
- The asphalt, concrete, block wall and floor tiles are generated at **4096²**, and the other surfaces at 2048². Normal strength is rescaled so slopes match the tuned look while finer detail resolves.
- Signage, posters and product labels are drawn at **2× resolution**, with 16× anisotropic filtering.
- The lightmap is denser (4096×2048 atlas at 1.8× the texel density of HIGH), with 48 bake samples and 96 sky directions. The flashlight shadow map is 4096 and reflections are full resolution.
- **Screen-space ambient occlusion** adds contact shadows in creases, under shelves and along wall seams. ULTRA has it too.
- The lens is cleaner, with less chromatic aberration and grain. Framing, bloom spread and the wet-asphalt reflection streaks match HIGH: the sharp mirror reflection renders at full resolution, while the blurred streak levels are built at HIGH's size through a downsample chain.

Expect about 3 GB of VRAM and a longer load while the textures generate and the lightmap bakes.

On every preset the canvas back buffer now matches the display's physical pixels (capped per preset), so HiDPI and 4K monitors are no longer upscaled by the browser.

## What's in it

- **Exterior**: an olive-grey stained concrete store with a dark projecting cornice, chimney and TV aerial. Caged wall lamps and weathered tin signs. An ICE merchandiser, a bench, oil-drum bins, a payphone and a propane cage. A canopy with a damp, mottled concrete soffit, single bare fluorescent tubes, heavily peeled pillars with steel Y-brackets, and slim two-section pumps on plain concrete islands. An old full-size cargo van with a radio-station stripe. Shepherd's-crook street lights receding into the fog, a weathered arrow sign at the lot entrance, a fence line and a dense acacia tree line.
- **Interior**: a checkered VCT floor and a water-stained drop ceiling with two missing tiles. Warm-lit wooden shelving stacked with coloured glass bottles beside a glass-door cooler bank, wooden gondola aisles with about 1,500 instanced products (procedural label atlas) and shelf-edge price tags, a window counter with an old register under an orange pendant, and an L counter with register, lottery, candy rack and cigarette wall. Pendant lamps, a coffee station, a hot-dog roller, an ATM, an EXIT sign and a wet-floor sign. In the back: a stockroom with the breaker panel, an office with live **CCTV monitors**, and a restroom with a flickering vanity light.
- **Story**: the approach blackout (the lamp by the door pops, then the store goes dark; the coolers and one faulty troffer on its own circuit keep going). The clerk's rules note and the shift logbook. A breaker in the back that brings the sales floor back with a fluorescent start-up stutter, followed by a phone call you shouldn't answer. A payphone, the van's radio, a knock on the side door, and a figure across the road that is only there while you're watching. Something waits by pump 2 when the lightning flashes, and the CCTV shows a figure that isn't in the aisle. Answer the store phone and the night ends with the bodycam losing signal. You can keep exploring after the end card.
- **Life on the highway**: every couple of minutes a car hisses past in the rain. Its headlights bloom in the fog and streak across the wet asphalt, and the tire noise is positional with doppler.

## Rendering

The pipeline is custom, built on `WebGLRenderer`.

1. **Progressive GPU light baking at load.** About 45 static lights (tubes, bulbs, panels and street lights) are baked with soft area shadows from jittered cube distance maps. Results go into:
   - a packed **lightmap atlas**, with per-face charts generated by the geometry builder and rasterised in UV space with dilation,
   - a **planar ground lightmap** covering the lot, road and store floors,
   - **per-vertex and per-instance** irradiance for curved props, products and trees (read in the vertex shader through `gl_VertexID` / `gl_InstanceID`),
   - **sky visibility** for ambient light, rain wetness and lightning, which therefore get shadows for free,
   - four **switchable light groups**: the sales floor, the wall lamp by the door, a faulty canopy tube and a faulty troffer/restroom light. Sky visibility rides in the spare alpha channels, so all four groups cost one texture fetch.

   The bake is direct-only, so broad cosine emitters stand in for the first bounce: lit concrete onto the canopy ceiling, the shop floor onto the drop ceiling, and the warm sales floor spilling out through each window section onto the walkway (on the store circuit, so it goes dark with it).

   A preview is ready in well under a second on a real GPU. Refinement continues in the background over the first few seconds of play. At runtime each surface does a lightmap lookup plus a single dynamic shadowed spot light (the flashlight).
2. **Directional lightmaps**, so normal maps react to the baked lights.
3. **Planar reflections** (half resolution, mirrored camera) with a vertically biased blur chain. They give the long streaky reflections on wet asphalt, mirror-like puddles with **procedural rain ripples**, and a polished shop floor.
4. **Wet materials** driven by baked sky exposure (plus analytic GGX highlights of the nearby street lamps on the wet asphalt, which stretch into long streaks at low angles): darkening, gloss, puddles, run-off stains under the roof line and iridescent oil films on the wet lot near the pumps. Under the canopy and indoors stays dry.
   **Specular anti-aliasing** widens the highlight lobe where the shading normal varies within a pixel, so wet, rippled and normal-mapped surfaces don't sparkle in motion.
5. **Atmosphere pass**: exponential height fog that only builds up past ~26 m, so the near field stays crisp while the street lights fade down the highway. An analytic in-scatter integral for about 30 lamps with a tight forward lobe (halos hug the lamps instead of veiling the frame; exterior lamps are ranked by linear distance so the whole receding line of street lights keeps its halos), soft **light cones** under every street lamp (one instanced additive draw), and a ray-marched, **shadowed volumetric flashlight beam** with drifting mist.
6. **GPU rain**: about 12k camera-wrapped streaks, masked under the roof and canopy, lit by nearby lamps and the flashlight cone, blown by slowly varying wind gusts (the wind and rain audio follow them). Also ground splashes and drip lines off the canopy edges. Indoors, **dust motes** drift through the phone light, and a blown bulb throws a shower of sparks.
7. **Bodycam post**: energy-conserving HDR mip-chain bloom, auto-exposure (which drives the HUD's ISO readout), AgX tone mapping with a contrast look, split-tone grade, contrast-adaptive sharpening (in log luminance, HDR safe), restrained barrel distortion and chromatic aberration, vignette and a light sensor grain. Camera motion blur is available but off by default.
8. **Box-projected reflection probes** (PMREM), captured after the bake.
9. **Procedural WebAudio**: rain that muffles indoors, drumming on the metal canopy, HRTF-positioned fluorescent buzz that follows the flicker, and cooler hum. Also surface-aware footsteps, the door chime, thunder, the phone bell and radio static. The HUD's L/R meters are driven by the real mix.
10. **Screen-space ambient occlusion** (ULTRA and 4K UHD+): half-res, 12-tap spiral estimator on the main depth buffer with depth-aware 4×4 upsampling, applied before fog so distant geometry isn't darkened through the haze.

### Performance design

- The static world is merged by material, region and lighting mode into roughly 110 meshes. Bake casters merge into one draw.
- Static lighting costs only texture fetches. The flashlight is the only real-time light and the only per-frame shadow map.
- Reflections render at half resolution and volumetrics at quarter or half resolution. Bloom uses a mip chain.
- **Native resolution** up to a per-preset pixel budget (HIGH renders a 1440p window 1:1; a 5K retina window renders at ~1440p and is sharpened). MSAA drops to 2x at high pixel densities.
- **Dynamic resolution** follows the display: it measures the vsync interval (60 to 144 Hz) and scales the render resolution to fit it, never below the preset's floor (72% on HIGH). The quality presets scale MSAA, the lightmap, bake samples, shadow-map size and effect resolution.
- **Fast loading**: all procedural-texture generators and all scene programs compile in parallel (`KHR_parallel_shader_compile` via `compileAsync`) before anything renders, which matters most on Windows/ANGLE. A single preview bake round is enough to start; refinement continues in the background.
- Material features (wetness, paint, grime, streaks, box projection) are uniform-driven rather than `#define` variants, which keeps the scene to about 80 programs instead of 160.
- The flashlight shadow map isn't rendered at all while the phone light is off.
- CCTV feeds render at 10 Hz and only when you are nearby. Light glows are re-ranked every frame so the 32 most relevant ones go to the atmosphere pass.
- The phone light softens when a surface is within arm's reach (a cheap 2D raycast against the colliders), so close objects don't blow out.

## Code map

```
src/
  main.js               bootstrap, loop, title screen
  config.js             quality presets
  game/                 Game (update loop, interaction, flicker), Events (story/scares), CCTV
  render/               Pipeline + post shaders
  bake/                 LightBaker (GPU light baking), Atlas (chart packing)
  gfx/                  TextureGen + surfaces (procedural PBR), Materials (shader patches), CanvasTextures (signage)
  world/                World assembly, GeoBuilder, materials, Rain, content/* (store, canopy, props, van, roadside, interior, sky, doors)
  player/               Player controller (bodycam motion, collisions), Flashlight (phone + spot light)
  audio/                procedural sound engine
  ui/                   HUD + styles
```

Debug URL parameters: `?cam=x,y,z,yawDeg,pitchDeg` (start pose), `&flash` (flashlight on), `&blackout` (start with the store already dark), `&stats`, `&q=low|medium|high|ultra|uhd`, `&set=key:value,…` (override numeric preset fields, e.g. `&set=ao:1,minPixels:2000000`). The quality can also be set with a hash: `#low`, `#medium`, `#high`, `#ultra` or `#uhd`.
