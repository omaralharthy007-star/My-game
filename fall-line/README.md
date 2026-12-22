# Fall Line 3 — Downhill Series

Run `npm ci`, `npm run build`, then serve `dist/` over HTTP. `npm test` runs 60 autopilot races (4 courses × 3 events × 5 bikes) through the real physics, plus checks for the Porto split lines, brake lock and load transfer, the world builder on every course and the save-file migration. Three.js is bundled locally. Devices without WebGL2 get the Canvas 2D fallback (also reachable with `?canvas`).

## What changed in Fall Line 3 (Phase 1)

**Steering modes.** *Arcade* (default) uses Fall Line 2's handling: the bike follows the road, ← → move it across the street, bends push you to the outside, and touch uses ❮ ❯ BRAKE JUMP. *Realistic* (Settings → Steering) uses the lean-and-grip model below, with analog drag steering and separate FRONT and REAR brakes. Both modes share the suspension, brakes, jumps, landings and crashes. Records and gold times are kept separately per mode (arcade gold: Porto Alto 44s, Cedar Rush 32s, Frost Pass 39s, Neon Ward 36s).

**Bike physics (`physics.js`).** The bike is no longer pinned to the course line. Each tyre has its own spring-damper (per-bike travel and damping), and grip comes from the load on each tyre. That gives front/rear brakes that lock and skid when the load is low, stoppies under hard front braking, manuals, nose-dives, and a friction circle that limits cornering while braking. Steering sets a yaw rate that shrinks with speed, the rider leans into turns, and tight bends need braking. Kickers are real transitions, so the bike leaves the lip on its own. Bad landings, over-the-bars, washouts, lost traction and barrier hits all cause crashes and a respawn (+2 s).

**Porto Alto rebuild (`world.js`).** Terraced Ribeira houses with plaster or azulejo façades, granite frames, shutters, iron balconies, doors and shop awnings. Also race barriers with banners, animated crowds, overhead cables, laundry, Portuguese flags and bunting, a distant city, and the Douro with an iron arch bridge past the finish. Two **split sections**: the left line is a raised terrace that ends in a granite staircase (ride the steps or gap them), and the right line stays on the street.

**Rendering.** PBR materials with procedurally generated albedo, normal and roughness maps (`materials.js`): granite setts, plaster, azulejo tiles, roof tiles, granite, asphalt, dirt, snow, wood and metal. Physical sky with image-based lighting, ACES tone mapping, soft shadows, distance fog, tyre marks and dust.

**First-person bike (`bikeModel.js`).** Dual-crown fork whose lowers slide with compression, a knobbly front tyre that spins, rotor, caliper, stem, 780 mm bars, lock-on grips, master cylinders, hoses and a race number plate. Gloved hands: the brake fingers pull the levers. A full bike and rider model for the chase camera and crash cam.

**Cameras.** Helmet camera (head stabilised against the bike, terrain vibration, landing impacts, speed-based FOV) and chase camera. Press `C` or tap CAM. Camera shake can be set to Full, Reduced or Off.

**Audio (`audio.js`).** All synthesised: freehub buzz when coasting, rolling noise per surface, cobble rumble, wind that rises with speed, hydraulic brake hiss and squeal, skids, suspension and landing thumps, chain slap, gear clicks, breathing, crowd swells, and crashes.

**Controls.**
- Keyboard: A/D steer, W pedal, S both brakes, Q front, E rear, Shift manual, Space hop or trick, C camera, P pause, R restart. In the air, W/S pitch the bike.
- Touch: drag anywhere on the left side to steer (analog), with FRONT, REAR and JUMP pads. In the air, FRONT pitches the nose down and REAR pitches it up. Optional gyroscope steering, a sensitivity slider and a swap-sides layout.
- Gamepad: left stick steers, LT/RT rear and front brake, A pedal, X jump, Y camera.

**Quality and performance.** Low, Medium, High, Ultra and Auto presets (Medium on phones, High on desktops), dynamic resolution aimed at 16.7 ms frames, and an optional performance overlay (FPS, ms, draw calls, triangles). In Chrome the course costs 196–226 draw calls and 170k–387k triangles depending on the preset. **60 FPS on an iPhone has not been measured yet.** Turn on Settings → Performance overlay on the phone to check.

**Saves.** The same `localStorage` key as Fall Line 2. Credits, bikes and finishes carry over. Records set with the old arcade physics are kept and shown as "Fall Line 2" times, but new records are tracked separately because the new physics isn't comparable.

## Not in this phase

- Rapier was evaluated and isn't used yet. The bike rides a parametric course surface, and the spring-damper model on it is stable, deterministic and testable in Node. Rapier is a better fit for the planned ragdoll and destructible-obstacle work.
- Poly Haven assets couldn't be downloaded from the build environment (network blocked), so all textures are procedural.

## Debug flags

- `?auto`: the autopilot rides the race. Used for benchmarks and screenshots.
- `?canvas`: forces the 2D fallback.
