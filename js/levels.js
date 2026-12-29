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
    name: "Flux Corridor",
    playerSpawn: { x: 120, y: 270, pole: 1 },
    cores: [
      { x: 320, y: 110, pole: -1 },
      { x: 480, y: 270, pole: 1 },
      { x: 640, y: 430, pole: -1 },
      { x: 820, y: 150, pole: 1 }
    ],
    drones: [
      { x: 480, y: 140, pole: -1, speed: 78 },
      { x: 480, y: 400, pole: 1, speed: 78 },
      { x: 740, y: 320, pole: -1, speed: 85 }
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
    ]
  }
];
