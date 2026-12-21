# Flow Park

Freestyle cycling with four settings and three events. Install with npm ci, then run npm test and npm run build. Serve dist over HTTP. The park uses a shared 3D scene for WebGL and the canvas fallback.

## Riding
- Push the left stick up to pedal, down to brake, or sideways to steer. Keyboard uses WASD or the arrow keys.
- Use the right stick or I/K to shift weight for nose manuals and wheelies. J/L rolls the bike sideways.
- Ride up a kicker or hop with Space. A hop alone earns nothing.
- In the air the left stick steers the spin. Right stick pitch and roll control flips and tabletops. Let go to stop rotating, or reverse to unwind. The landing indicator turns green at a safe angle.
- Pull the left stick down to extend the legs, push up again to tuck, or draw a full circle for a barspin.
- Escape or P pauses. R resets. In Playground, pause and choose Bank run to save the session.

## Events
Playground is untimed. The four settings share one ramp layout. Circuit Race has two timed laps, with two seconds added per bail. Trick Lap scores a single lap. Each circuit has sixteen ordered gates. The garage carries over existing Fall Line bikes and credits from the same browser. Flow Park keeps a separate set of local records.
