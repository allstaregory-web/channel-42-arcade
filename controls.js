// The controls are edition-specific. Only list a phone edition when the game
// implements gameplay input (a canvas or a touch-capable menu isn't enough).
const arcadeControls = (() => {
  const touch = new Set([
    'plush', 'parkour', 'circuit', 'bounce', 'breakaway', 'rolling', 'gates',
    'shake', 'marbledrift', 'pop', 'tilt', 'classic', 'breakfast', 'spinner',
    'free', 'pocket-recess', 'swarm-shift', 'last-strip-touch', 'touch', 'overrun', 'slab', 'deck16'
  ]);
  const pad = new Set([
    'overrun', 'strip', 'slab', 'deck16', 'deck15', 'last', 'last-original',
    'quiet', 'uprising', 'robotron', 'arena', 'neural', 'siege', 'pilot', 'aaa',
    'rush', 'meridian', 'pursuit', 'reclaimer'
  ]);
  const phoneEdition = new Map([['last','last-strip-touch'], ['last-original','touch']]);
  const phoneId = id => phoneEdition.get(id) || id;
  const phoneGame = id => touch.has(phoneId(id));
  const padGame = id => pad.has(id);
  const playable = (id, device) => id === 'strip' ? device.canPlayStrip :
    !device.handheld || touch.has(id);
  return { phoneGame, padGame, phoneId, playable };
})();
