# The share card (2026-12-17)

`assets/social-card-fall.jpg` stacks two layers:

1. **The tunnel.** A real frame of the hub's opening fall. `srv3.py` serves
   `index.html` patched so query parameters pin the fall (`s=.25` here) and
   hide the page text; `cap3.mjs` (with `cdp3.mjs`) photographs it in
   headless Chrome at 2400x1260.
2. **The body.** `wire.py bare` draws the wireframe object (globe, ring, jets)
   in matplotlib on a clear background; the composite dims the tunnel, pools
   dark around the hole, sets the body's shadow over the tunnel's hole, and
   adds the name bottom left.

Paths inside point at a scratch folder from the session that made them; set
them before a rerun.
