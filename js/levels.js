/**
 * G0821: Magnet Fighter — Level Definitions
 * pole: 1 = NORTH (blue/cyan), -1 = SOUTH (red/rose)
 */
const LEVELS = [
  {
    id: 1,
    name: "Magnetic Training",
    objective: "Hold SPACE to pull metallic objects • Collect all cores (no time pressure)",
    playerSpawn: { x: 140, y: 270, pole: 1 },
    cores: [
      { x: 420, y: 170, pole: -1 },
      { x: 760, y: 270, pole: -1 }
    ],
    drones: [
      { x: 600, y: 160, pole: 1, speed: 12 },
      { x: 600, y: 380, pole: -1, speed: 0 }
    ],
    pillars: [
      { x: 300, y: 270, radius: 28, pole: 0 }
    ],
    objects: [
      { type: "steelBall", x: 350, y: 190, radius: 14, metallic: true },
      { type: "metalCrate", x: 480, y: 270, radius: 18, metallic: true },
      { type: "woodCrate", x: 690, y: 270, radius: 18, metallic: false }
    ]
  },
  {
    id: 2,
    name: "Magnetic Showdown",
    objective: "Collect all cores before the countdown expires!",
    timeLimit: 75,
    playerSpawn: { x: 110, y: 270, pole: 1 },
    cores: [
      { x: 340, y: 105, pole: -1 },
      { x: 500, y: 270, pole: 1 },
      { x: 660, y: 435, pole: -1 },
      { x: 840, y: 140, pole: 1 }
    ],
    drones: [
      { x: 480, y: 120, pole: -1, speed: 92 },
      { x: 480, y: 420, pole: 1, speed: 92 },
      { x: 760, y: 310, pole: -1, speed: 98 }
    ],
    pillars: [
      { x: 260, y: 200, radius: 28, pole: 1 },
      { x: 260, y: 340, radius: 28, pole: -1 },
      { x: 690, y: 220, radius: 28, pole: 0 }
    ],
    objects: [
      { type: "steelBall", x: 380, y: 270, radius: 14, metallic: true },
      { type: "metalCrate", x: 580, y: 200, radius: 18, metallic: true },
      { type: "woodCrate", x: 580, y: 340, radius: 18, metallic: false }
    ],
    barriers: [
      { x: 410, y: 270, w: 22, h: 120, axis: "y", range: 120, speed: 1.75, phase: 0 },
      { x: 630, y: 170, w: 120, h: 20, axis: "x", range: 95, speed: 1.55, phase: 1.5 },
      { x: 760, y: 270, w: 20, h: 95, axis: "y", range: 105, speed: 1.9, phase: 2.2 }
    ]
  },
  {
    id: 3,
    name: "Polarity Storm",
    playerSpawn: { x: 480, y: 270, pole: 1 },
    cores: [
      { x: 140, y: 110, pole: -1 },
      { x: 820, y: 110, pole: 1 },
      { x: 140, y: 430, pole: 1 },
      { x: 820, y: 430, pole: -1 },
      { x: 480, y: 95, pole: -1 }
    ],
    drones: [
      { x: 220, y: 270, pole: 1, speed: 95 },
      { x: 740, y: 270, pole: -1, speed: 95 },
      { x: 480, y: 440, pole: 1, speed: 100 }
    ],
    pillars: [
      { x: 320, y: 180, radius: 26, pole: -1 },
      { x: 640, y: 180, radius: 26, pole: 1 },
      { x: 320, y: 360, radius: 26, pole: 1 },
      { x: 640, y: 360, radius: 26, pole: -1 }
    ],
    objects: [
      { type: "steelBall", x: 480, y: 170, radius: 14, metallic: true },
      { type: "steelBall", x: 480, y: 370, radius: 14, metallic: true },
      { type: "metalCrate", x: 240, y: 140, radius: 18, metallic: true },
      { type: "woodCrate", x: 720, y: 400, radius: 18, metallic: false }
    ],
    barriers: [
      { x: 320, y: 270, w: 20, h: 100, axis: "y", range: 130, speed: 1.8, phase: 0 },
      { x: 640, y: 270, w: 20, h: 100, axis: "y", range: 130, speed: 1.8, phase: Math.PI },
      { x: 480, y: 200, w: 120, h: 18, axis: "x", range: 140, speed: 1.5, phase: 0.8 }
    ]
  }
];
