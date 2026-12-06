# LIMASSOL HEAT — an open-world crime game on the coast of Cyprus

An original open-world action game that runs in the browser, set in **Limassol**. You start on the Molos
promenade with a fistful of euros and no car. Steal the cars, the boats, the planes and the tanks, rob the
shops on the seafront, and keep the police busy.

**Play:** open [`/limassol/`](index.html) on the site (for example `http://localhost:3000/limassol/`).
It is plain HTML, CSS and ES modules: no build step and no install. Serve the repository root and open
`/limassol/` — the game loads three.js from the repository's vendored copy in `goldtide/vendor/three`.

Everything in it is invented: the shops, the people, the story and the brands. It is a game, not a guide.

## Controls

| Key | Action |
| --- | --- |
| `W A S D` / arrows | Walk · drive · fly |
| Mouse | Look around (click the game to lock the pointer) |
| `Shift` | Sprint · turbo |
| `Space` | Jump · handbrake |
| `F` | Enter / steal a vehicle (yanks the driver out) |
| `X` | Kick the driver — onto the road, or off a ship into the sea |
| Click | Shoot |
| `1` `2` `3` | Pistol · rifle · rockets |
| `R` | Reload the rockets |
| `E` | Rob a shop · interact |
| `N` | Sunset / day / night |
| `M` | The big map |
| `C` | Near or far chase camera |
| `Esc` | Pause |

In a plane: `W/S` throttle, `A/D` turn, `↑/↓` climb and dive. In a tank: `W/S` drive, `A/D` steer, click
to fire the cannon. On phones and tablets there is a joystick, a drag-to-look area and buttons.

## The city

The map follows the real shape of Limassol: the medieval **castle** and the old town, the **Molos**
promenade with its palms, the **marina** with its glass towers and docks, the **old port** with its cranes,
the **new container port**, **Germasogeia**'s hotel strip, the **Amathus** ruins, **Kourion** on its cliff
above the salt lake at **Akrotiri**, and the hills behind the city. Roughly 5 × 2.5 km, with the sea to
the south, lit windows at night and a moving water surface.

## What you can do

- **Steal anything with wheels, a hull or wings.** Walk up and press `F`. If someone is inside, they get
  pulled out and stand there — press `X` to kick them onto the road. On the cargo ship, a kick sends them
  over the side and into the sea.
- **Shops inside buildings.** The shopfronts on the seafront have signs, awnings and a door. Press `E` to
  go in: shelves, a counter, a clerk and a till. Press `E` at the counter to rob it, then get out before
  the police arrive. The **GUNS & AMMO** shop restocks your rockets instead.
- **Ships:** a speedboat, a fast RIB, two yachts with captains, and a **cargo ship** with a **plane parked
  on its deck**. Swim out, climb aboard, and fly it away.
- **Tanks and jets:** parked in the container port, and they show up in the war challenges.
- **Wanted level.** Stealing, robbing, shooting and kicking bring the police. The stars cool down if you
  keep out of trouble for a while.
- **Eight challenges** from the title screen (or the pause menu): Molos Sprint, Five-Finger Discount,
  Periptero Panic, Harbour Hop, Sky Pirate, Tank Trouble, Amathus Air Raid and Kickabout. The two war
  challenges put planes in the sky strafing the coast and tanks on the roads.
- **Money** comes from robberies and challenges. It is saved in the browser, together with your settings
  and the challenges you have finished.

## Graphics

Golden-hour lighting with ACES tone mapping, real-time shadows, a gradient sky with clouds, a shimmering
sea, emissive windows and shop signs that glow at night. **Settings → Graphics** switches between Low,
High and Ultra (resolution, shadows and draw distance). `N` cycles sunset, day and night.

## The models

Everything in the browser build is made in code (`src/models.js`): the cars (sedan, hatch, taxi, supercar,
police, van, bus), the people, the boats, the yacht, the plane, the jet, the tank, the cargo ship, the guns,
the palms and the shop signs. That keeps the game a single download with no asset loading.

The same shapes are generated for Blender by [`tools/make_assets.py`](tools/make_assets.py), which builds
low-poly meshes with materials and exports them as GLB:

```bash
blender -b --factory-startup --python tools/make_assets.py -- --out ../assets
```

Blender is not available in the sandbox where this was built, so the script has not been run here — the
browser build uses the procedural models, which need no assets at all. The script is there for renders,
turntables, or for swapping in higher-detail models later.

## Notes

- There is no gore: people are knocked out with little stars above their heads, exactly as in the other
  games in this repository.
- Progress, money and settings live in `localStorage`.
- The game uses the repository's vendored three.js (`goldtide/vendor/three`), so it also works without a
  CDN.
