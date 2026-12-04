// Serves one of the three share cards at random, for link previews.
// Every page names https://daatdata.net/og/card as its og:image; a preview
// that fetches it afresh gets whichever card the dice choose. Platforms that
// cache a preview keep showing the card they first drew.
const CARDS = [
  "/assets/social-card-eleventh.jpg",
  "/assets/social-card-abyssence.jpg",
  "/assets/social-card-unsaid.jpg",
];

export async function onRequest({ request, env }) {
  const pick = CARDS[Math.floor(Math.random() * CARDS.length)];
  const res = await env.ASSETS.fetch(new URL(pick, request.url));
  const out = new Response(res.body, res);
  out.headers.set("Content-Type", "image/jpeg");
  out.headers.set("Cache-Control", "no-store");
  return out;
}
