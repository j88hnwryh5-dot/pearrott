// PROJECT PEARROT - every number worth tuning lives here.
// Distances are metres, times are seconds.
export const SETTINGS = {
  speed: 1.3,               // multiplies all player movement: walking, climbing, jumping, flying
  move: {
    gravity: 9.8,
    handRadius: 0.055,
    maxArmLength: 1.0,      // how far a hand may be from its shoulder
    slip: 0.03,             // 0 = hands stick to surfaces, 1 = ice
    jumpMultiplier: 1.15,   // launch speed compared with your hand speed
    maxJumpSpeed: 6.5,
    launchThreshold: 0.12,     // slower than this and letting go does not launch you
    velocitySamples: 8,
    bodyFriction: 2.4,         // how quickly your belly stops sliding: low = smooth, high = stop-start
    headRadius: 0.19,
    // Your eyes rest (bodyDrop + bodyRadius) above the floor. Lower bodyDrop to make
    // the player shorter still, so even shorter arms can reach the ground.
    bodyRadius: 0.22,
    bodyDrop: 0.3,
    planting: 24,           // how firmly a landing hand grabs: lower = softer, smoother
    snapTurnDegrees: 45,
  },
  fly: {
    flapLift: 14,              // raise this if flapping still feels too tiring
    flapThreshold: 0.3,        // hands slower than this (m/s) do not count as a flap
    flapForward: 0.3,       // share of each flap that pushes you forwards
    flapSpan: [0.35, 0.55],    // distance between your hands where flapping starts / is at full power
    maxClimb: 3,          // fastest upward speed
    glideSpan: [0.42, 0.62],   // distance between your hands where gliding starts / is full
    wingSupport: 0.78,         // share of your weight open wings carry
    sinkSpeed: 0.5,            // how fast you drift down while gliding
    glideSpeed: 3.2,
    glideGrip: 1.1,         // how quickly you pick up speed and turn
    steer: 2.2,             // how strongly dipping a wing turns you
  },
  // Water. Swim by pulling your arms through it, as you would in a real pool.
  swim: {
    pull: 1,                // how much each stroke pushes you: raise this if swimming feels too slow
    slow: 0.35,             // hands slower than this (m/s) do nothing
    drag: 1.5,              // how quickly you coast to a stop
    topSpeed: 2.6,
    floatUp: 0.05,          // share of your weight that lifts you back to the surface
  },
  hunter: {
    enabled: true,          // false = explore in peace
    statue: 'stalk',        // it freezes while you look at it, until it loses patience
    firstWake: 25,          // seconds of calm at the start
    wakeAfterCatch: 14,
    stalkSpeed: 1.1, searchSpeed: 1.7, huntSpeed: 2.1,
    angerSpeed: 0.7,        // extra hunting speed once it is fully enraged
    rageTime: 240,          // seconds until then. Being caught calms it again
    sightRange: 10, sightCone: 0.45, // lower cone = wider eyesight
    hearingRange: 9,
    loseTime: 3, searchTime: 8,
    patience: 5,            // how long it lets you stare before it charges
    burrowAfter: 35,        // seconds without finding you before it goes underground
    hidesToCheck: 3,        // hiding places it searches after losing you
    leapSpeed: 5.2, leapRest: 2.6, // its lunge, and how long before it can lunge again
    stunTime: 2.2, stunRest: 5, // a pear to the face: how long it reels, then how long it is immune
    omenEvery: [14, 34],    // seconds between strange noises in the orchard
    standHeight: 1.08, growSpeed: 0.36, maxStretch: 6, turnSpeed: 2.6,
    jumpscare: true,        // false = a gentle fade instead of its face
    catchPause: 4.2,
  },
  mimic: {
    enabled: true,
    arriveAfter: 4,         // seconds before it joins you
    honestFor: [10, 24],    // how long it behaves perfectly normally before it may attack
    nerve: 3,               // higher = attacks sooner once it has stopped being patient
    unmask: 0.3,            // seconds it takes to change
    mistakeEvery: [8, 18], // seconds between small slips that give it away. Most of the time it is believable
    attackSpeed: 2.35, attackTime: 9, loseTime: 3,
    memory: 25,             // seconds it remembers where you were
    hideAgain: [8, 16],    // how long it stays gone before coming back looking like someone else
    stunTime: 1.6,
    attackRange: 7,
  },
  // Each level multiplies or replaces the numbers above.
  difficulty: {
    easy: { hunter: { huntSpeed: 1.75, searchSpeed: 1.4, angerSpeed: 0.35, sightRange: 7.5, hearingRange: 6.5, patience: 8, firstWake: 45, leapSpeed: 4.2, leapRest: 4, stunTime: 3.2, hidesToCheck: 1 }, mimic: { attackSpeed: 1.95, mistakeEvery: [6, 14], honestFor: [20, 40], attackRange: 5 } },
    normal: {},
    hard: { hunter: { huntSpeed: 2.35, angerSpeed: 0.85, sightRange: 12, hearingRange: 11, loseTime: 4.5, patience: 3.5, firstWake: 15, burrowAfter: 25, leapSpeed: 5.8, leapRest: 2, stunTime: 1.6, hidesToCheck: 4 }, mimic: { attackSpeed: 2.6, mistakeEvery: [14, 30], honestFor: [6, 16], attackRange: 8 } },
    nightmare: { hunter: { huntSpeed: 2.6, searchSpeed: 2, angerSpeed: 1, sightRange: 15, hearingRange: 14, loseTime: 6, patience: 2.5, firstWake: 6, burrowAfter: 18, leapSpeed: 6.4, leapRest: 1.5, stunTime: 1.2, hidesToCheck: 6 }, mimic: { attackSpeed: 2.8, mistakeEvery: [25, 60], honestFor: [3, 10], nerve: 5, attackRange: 9 } },
  },
  hands: {
    // Roll of the wing when holding a controller. If your wings look
    // twisted in the headset, change this one number.
    controllerRollDegrees: 40,
    grabDistance: 0.17,
    throwBoost: 1.25,
  },
  // The game server's address (see "Your own server" in README.md). If it is not running, players connect directly.
  server: 'pearrot-j88hnwryh5.onrender.com',
  window: { at: [0, -0.35, 4.6] },  // where the web page looks into the lobby from before you enter VR
  sound: { volume: 0.8 },     // 0 = silent
  comfort: {
    tunnel: 0.75,           // darkens the edges of your view when flying fast. 0 = off
    calmView: 0.6,          // how narrowed your view is while you are safe. It opens wide in a chase. 0 = always wide
  },
  // What the GRAPHICS page on the computer switches between. sharp = picture resolution compared with normal (it changes
  // the next time you enter VR); edges = how much the corners of your view are blurred to save work, 0 to 1.
  quality: {
    low: { sharp: 0.85, edges: 1, shadows: 0, range: 4, fine: false, glow: false, light: true }, // light = simpler models and surfaces: see lean.js
    medium: { sharp: 1, edges: 0.6, shadows: 1024, range: 4.5, fine: true, glow: true },
    high: { sharp: 1.2, edges: 0.35, shadows: 2048, range: 6.5, fine: true, glow: true },
    ultra: { sharp: 1.45, edges: 0, shadows: 3072, range: 9, fine: true, glow: true },
  },
  graphics: {
    worldCell: 0.18,        // smaller = smoother world, slower loading
    targetFrameRate: 72,
    autoQuality: true,      // trims detail by itself if the headset cannot keep up
  },
};
