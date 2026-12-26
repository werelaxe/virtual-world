/**
 * The rig of the carriage horse: heights, joints and anchors that the form (horseform.js), the mesh (horse.js), the
 * gait (gait.js), the pose on the CPU (pose.js) and the vertex shader (render.js) share. Frame: horse.js.
 */
/** Height at the withers of the model, metres. */
export const WITHERS = 1.65;

/**
 * Rest joints in the sagittal plane `[z, y]`, metres, and the lateral offset of each leg.
 * Fore: A point of shoulder, E elbow, K knee, F fetlock, H hoof centre on the ground; S the pivot of the
 * shoulder blade (inside the body). Hind: P hip, S stifle, T hock, F fetlock, H hoof centre.
 */
export const RIG = Object.freeze({
  fore: { S: [0.4, 1.5], A: [0.8, 1.16], E: [0.53, 0.96], K: [0.54, 0.5], F: [0.54, 0.175], H: [0.62, 0], x: 0.165 },
  hind: { P: [-0.62, 1.28], S: [-0.4, 0.95], T: [-0.7, 0.57], F: [-0.69, 0.175], H: [-0.61, 0], x: 0.17 },
  /** Pivot of the neck rotation, and the poll (pivot of the head). */
  neck: [0.62, 1.4],
  poll: [1.04, 2.06],
  /** Head axis from the poll to the muzzle, unit `[z, y]`, and its length. */
  headDir: [0.5, -0.866],
  headLen: 0.62,
  /** Root of the tail. */
  tail: [-0.9, 1.5],
  /** Pivot of the body's pitch and roll. */
  torso: [0, 1.2],
  /** Ear bases `[x, y, z]` (left; the right one mirrors x). */
  ear: [0.05, 2.105, 1.045],
  /** Bit rings `[x, y, z]` (left), where the reins attach. */
  bit: [0.068, 1.586, 1.279],
  /** The hames' trace hooks `[x, y, z]` (left), where the traces attach. */
  hook: [0.173, 1.377, 0.859],
});
