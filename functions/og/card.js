// Serves the share card for link previews. Every page names
// https://daatdata.net/og/card as its og:image, so swapping the card here
// changes every preview at once. Since 2026-12-17 one card stands: the fall
// down the hub's tunnel, the wireframe body waiting at its end
// (scripts/art/scenes/share-card says how it was made). The list still allows several,
// drawn at random; platforms that cache a preview keep the card they first drew.
const CARDS = [
  "/assets/social-card-fall.jpg",
];

export async function onRequest({ request, env }) {
  const pick = CARDS[Math.floor(Math.random() * CARDS.length)];
  const res = await env.ASSETS.fetch(new URL(pick, request.url));
  const out = new Response(res.body, res);
  out.headers.set("Content-Type", "image/jpeg");
  out.headers.set("Cache-Control", "no-store");
  return out;
}
