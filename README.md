# 🥞 Pancake Flipper

Pancake Flipper is a mobile-friendly pancake flipping game built with Phaser 3, Vite, and TypeScript.

The project was developed around a soft-body pancake and a tiltable pan, where the core gameplay mechanic is keeping the pancake in the air and scoring points with clean flips.

---

## 🚀 Features

### 🎮 Gameplay
- Physics-based pancake flipping gameplay
- Soft-body pancake made from connected Matter.js bodies
- Tiltable pan controlled by holding touch, mouse, or keyboard input
- Pancake spawning from the game screen
- 180-degree flip scoring system
- Out-of-bounds pancake despawn
- Fast replay loop after each pancake falls away
- Score display with pop animation
- Point popup effects after successful flips
- Final score submission hook for embedded platforms

---

### 🥞 Pancake & Pan Physics
- Matter.js physics simulation through Phaser
- Multi-node pancake body with constraints
- Neighbor, skip, and end-to-end constraints for shape stability
- Custom penetration correction against the pan
- Subtle guide force to improve play feel
- Pan angle interpolation for smooth flipping
- Velocity-aware pan movement
- Collision category separation between pan and pancake

---

### ✨ Audio, Feedback & Effects
- Background music
- Point sound effect
- Music toggle
- FX toggle
- Haptics toggle
- Browser vibration fallback for haptic feedback
- Animated falling pancakes in the main menu
- Lightweight visual effects for score feedback

---

### 🧭 UI & Controls
- Main menu
- Play mode
- Tutorial mode
- Settings modal
- Back-to-menu action
- Score HUD
- DOM-based tutorial popup for crisp responsive text
- Responsive full-screen canvas layout
- Touch, mouse, and keyboard controls

---

### ⚙️ Settings
- Music toggle
- Sound effects toggle
- Haptics toggle
- Settings saved in local storage
- Settings modal available from the main interface

---

## 🧰 Tech Stack

- Phaser 3
- Matter.js physics
- Vite
- TypeScript
- HTML / CSS
- JavaScript
- Web Audio
- Browser local storage
- Static image and audio assets

---

## 📱 Mobile Optimization

The game is designed for mobile web browsers while still supporting desktop keyboard and mouse play.

Rendering is handled through a responsive full-screen Phaser canvas, with capped device pixel ratio, rounded pixels, reusable game objects, and lightweight DOM UI layered above the canvas.

Touch controls are simple and mobile-friendly:

- Tap the screen to spawn a pancake
- Hold the screen to raise and tilt the pan
- Release to let the pan return

---

## 🎯 Project Purpose

This project was developed to build a lightweight physics-based pancake flipping prototype.

Main goals:

- Creating a simple replayable arcade game loop
- Building a browser game with Phaser 3 and TypeScript
- Implementing a soft-body pancake with Matter.js constraints
- Designing custom pan movement and collision correction
- Supporting mobile touch input and desktop keyboard input
- Building clean gameplay, physics, input, UI, audio, and settings boundaries
- Practicing performance-conscious mobile web rendering

---

## 🕹️ Controls

### Keyboard
- `Space`: Hold to tilt the pan
- `Arrow Up`: Hold to tilt the pan

### Touch / Mouse
- Tap or click anywhere: Spawn a pancake
- Hold anywhere: Raise and tilt the pan
- Release: Return the pan

---

## 🛠️ Installation & Setup

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

---

## 📸 Screenshots
<img width="377" height="818" alt="image" src="https://github.com/user-attachments/assets/f7f2007f-230d-45ee-b6b1-da762aa1491d" />
<img width="377" height="817" alt="image" src="https://github.com/user-attachments/assets/4ed78522-f649-461a-a848-cac170255d96" />


---

## 👤 Developer

Muhammet Emir Yılmaz  
Full Stack Developer  

LinkedIn: https://www.linkedin.com/in/emir-y/  
GitHub: https://github.com/Emiryz-162
