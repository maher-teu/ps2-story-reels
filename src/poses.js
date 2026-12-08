// Named poses. Pure data (degrees), so check.js can read it without a browser.
//
// Joints (all optional; anything left out comes from "stand"):
//   hipY            metres to lower the body (sitting uses this)
//   spine [x,y,z]   x + = lean forward, y + = twist to his left, z + = lean to his left
//   head  [x,y,z]   x + = look down, y + = turn to his left (screen right when he faces camera), z = tilt
//   rArm / lArm [fwd, twist, out]   fwd + = arm forward/up in front, out + = arm away from the body
//   rElbow / lElbow  bend in degrees (0 = straight, 140 = fully bent)
//   rLeg / lLeg [fwd, out]   fwd + = thigh forward (90 = sitting)
//   rKnee / lKnee    bend in degrees
// Flags:
//   holdArms: true   the walk cycle will not swing the arms (carrying something)
//
// To add a pose: copy the closest one, give it a new name, adjust a few joints, then render a
// preview still and LOOK at it. Keep names camelCase.
export const POSES = {
  stand:        { rArm: [0, 0, 6], lArm: [0, 0, 6], rElbow: 8, lElbow: 8 },
  standRelaxed: { spine: [0, 0, 2], head: [2, 0, -2], rArm: [2, 0, 7], lArm: [-2, 0, 5], rElbow: 12, lElbow: 6, lKnee: 7, rLeg: [0, 3] },
  handsInPockets: { rArm: [-12, 0, 13], lArm: [-12, 0, 13], rElbow: 32, lElbow: 32 },
  armsCrossed:  { rArm: [38, -40, 12], lArm: [42, -40, 10], rElbow: 112, lElbow: 108, holdArms: true },
  handsClasped: { rArm: [22, -25, 4], lArm: [22, -25, 4], rElbow: 60, lElbow: 60, holdArms: true },
  handsOnHips:  { rArm: [-10, 30, 38], lArm: [-10, 30, 38], rElbow: 95, lElbow: 95 },
  holdItem:     { rArm: [35, -10, 6], rElbow: 70 },
  holdItemBoth: { rArm: [38, -18, 6], lArm: [38, -18, 6], rElbow: 72, lElbow: 72, holdArms: true },
  raiseItem:    { rArm: [165, 0, 12], rElbow: 12, lArm: [0, 0, 8], lElbow: 10 },
  celebrate:    { rArm: [160, 0, 22], lArm: [160, 0, 22], rElbow: 18, lElbow: 18, head: [-12, 0, 0], holdArms: true },
  wave:         { rArm: [20, 0, 100], rElbow: 70 },
  point:        { rArm: [80, 0, 8], rElbow: 5 },
  phone:        { rArm: [30, -20, 6], rElbow: 115, head: [24, 0, 0], spine: [4, 0, 0] },
  phoneCall:    { rArm: [10, -30, 30], rElbow: 150, head: [0, 0, -8] },
  thinking:     { rArm: [30, -30, 8], rElbow: 140, lArm: [18, -30, 6], lElbow: 95, head: [8, 0, 6], holdArms: true },
  shrug:        { rArm: [8, 0, 28], lArm: [8, 0, 28], rElbow: 85, lElbow: 85, head: [0, 0, 8], spine: [0, 0, 0] },
  lookDown:     { head: [28, 0, 0], spine: [4, 0, 0] },
  lookUp:       { head: [-22, 0, 0], spine: [-3, 0, 0] },
  headDown:     { head: [38, 0, 0], spine: [12, 0, 0], rArm: [4, 0, 4], lArm: [4, 0, 4], rElbow: 4, lElbow: 4 },
  facepalm:     { rArm: [40, -25, 6], rElbow: 150, head: [24, 0, 0], spine: [10, 0, 0] },
  handOnShoulder: { lArm: [62, 0, 34], lElbow: 22 },
  handOnShoulderR: { rArm: [62, 0, 34], rElbow: 22 },
  hug:          { rArm: [72, -30, 24], lArm: [72, -30, 24], rElbow: 60, lElbow: 60, holdArms: true },
  toast:        { rArm: [70, -20, 10], rElbow: 95 },
  grill:        { rArm: [42, -10, 10], rElbow: 50, lArm: [10, 0, 10], lElbow: 30, spine: [8, 0, 0], head: [14, 0, 0] },
  carryBox:     { rArm: [48, -12, 8], lArm: [48, -12, 8], rElbow: 70, lElbow: 70, holdArms: true },
  leanBack:     { spine: [-8, 0, 0], head: [-6, 0, 0], rArm: [-18, 0, 14], lArm: [-18, 0, 14], rElbow: 10, lElbow: 10 },
  stretch:      { rArm: [175, 0, 8], lArm: [175, 0, 8], rElbow: 0, lElbow: 0, spine: [-6, 0, 0], head: [-14, 0, 0], holdArms: true },
  sit:          { hipY: -0.37, rLeg: [90, 4], lLeg: [90, 4], rKnee: 90, lKnee: 90, rArm: [22, 0, 6], lArm: [22, 0, 6], rElbow: 40, lElbow: 40, holdArms: true },
  sitTyping:    { hipY: -0.37, rLeg: [90, 4], lLeg: [90, 4], rKnee: 90, lKnee: 90, spine: [8, 0, 0], head: [12, 0, 0], rArm: [34, -8, 8], lArm: [34, -8, 8], rElbow: 70, lElbow: 70, holdArms: true },
  sitSlumped:   { hipY: -0.39, rLeg: [86, 6], lLeg: [86, 6], rKnee: 84, lKnee: 84, spine: [20, 0, 0], head: [22, 0, 0], rArm: [16, 0, 4], lArm: [16, 0, 4], rElbow: 30, lElbow: 30, holdArms: true },
  sitThinking:  { hipY: -0.37, rLeg: [90, 4], lLeg: [90, 4], rKnee: 90, lKnee: 90, spine: [12, 0, 0], rArm: [42, -25, 8], rElbow: 145, lArm: [28, -10, 6], lElbow: 70, head: [6, 0, 4], holdArms: true },
  sitLeanBack:  { hipY: -0.37, rLeg: [82, 6], lLeg: [82, 6], rKnee: 78, lKnee: 78, spine: [-10, 0, 0], rArm: [10, 0, 14], lArm: [10, 0, 14], rElbow: 30, lElbow: 30, holdArms: true },
  sitPhone:     { hipY: -0.37, rLeg: [90, 4], lLeg: [90, 4], rKnee: 90, lKnee: 90, spine: [10, 0, 0], head: [26, 0, 0], rArm: [30, -20, 6], rElbow: 110, lArm: [24, -15, 6], lElbow: 80, holdArms: true },
  sitGround:    { hipY: -0.82, rLeg: [80, 10], lLeg: [80, 10], rKnee: 70, lKnee: 70, rArm: [-20, 0, 16], lArm: [-20, 0, 16], rElbow: 6, lElbow: 6, spine: [-4, 0, 0], holdArms: true },
  kneel:        { hipY: -0.42, rLeg: [80, 3], rKnee: 90, lLeg: [-5, 3], lKnee: 95 },
};

export const POSE_NAMES = Object.keys(POSES);
