// The sprites made from PNG files by the `sprites` plugin in pixelvid/vite, or by pixelvid/register in Node.
declare module '*?sprite' {
  const sprite: import('./png.js').SpriteArt;
  export default sprite;
}
// With options, `sprite` goes last: './walk.png?frame=16x16&sprite'.
declare module '*&sprite' {
  const sprite: import('./png.js').SpriteArt;
  export default sprite;
}
