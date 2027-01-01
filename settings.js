// PROJECT PEARROT - every number worth tuning lives here.
// Distances are metres, times are seconds.
export const SETTINGS = {
  move: {
    gravity: 9.8,
    handRadius: 0.055,
    maxArmLength: 1.0,      // how far a hand may be from its shoulder
    slip: 0.03,             // 0 = hands stick to surfaces, 1 = ice
    jumpMultiplier: 1.15,   // launch speed compared with your hand speed
    maxJumpSpeed: 6.5,
    launchThreshold: 0.4,   // slower than this and letting go does not launch you
    velocitySamples: 8,
    bodyFriction: 7,        // how quickly your belly stops sliding
    headRadius: 0.19,
    // Your eyes rest (bodyDrop + bodyRadius) above the floor. Lower bodyDrop to make
    // the player shorter still, so even shorter arms can reach the ground.
    bodyRadius: 0.22,
    bodyDrop: 0.3,
    snapTurnDegrees: 45,
  },
  hands: {
    // Roll of the wing when holding a controller. If your wings look
    // twisted in the headset, change this one number.
    controllerRollDegrees: 40,
    grabDistance: 0.17,
    throwBoost: 1.25,
  },
  spawn: { x: 0, z: 6, yaw: 0 },
  graphics: {
    worldCell: 0.18,        // smaller = smoother world, slower loading
    shadowMapSize: 1024,
    shadowRange: 4,
    foveation: 0.7,         // 0 = sharp edges, 1 = fastest
    targetFrameRate: 72,
    fogDensity: 0.042,
  },
};
