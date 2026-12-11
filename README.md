# AeroSim

AeroSim is a browser flight simulator that runs locally. Flight state, reports, and replay data stay in the browser; the simulator does not require an account or a hosted backend.

## Run locally in VS Code

1. Install Node.js 22.12 or newer (or Node.js 20.19.x), including npm.
2. Open this project folder in VS Code and open **Terminal > New Terminal**.
3. Run:

```sh
npm ci
npm run dev
```

4. Open the local URL printed by Vite in a WebGL-enabled browser. Keep the terminal running while you fly; press **Ctrl+C** to stop the server. Dependencies must be downloaded once; after installation, the local app does not require internet access.

For a production build and local preview:

```sh
npm run build
npm run preview
```

## Features

- **Flight controls:** keyboard, mouse/touch joystick, throttle, rudder, and standard gamepad input drive an approximate local flight model with ground handling, takeoff, and landing.
- **Cockpit and instruments:** live flight instruments, telemetry, engine and warning audio, clickable aircraft switches, and pause/reset controls.
- **Environment and navigation:** three selectable airports, local weather and wind settings, time of day, airport scenery, a moving map, and route waypoints.
- **Missions and analytics:** takeoff and landing challenges, scoring, fuel tracking, locally saved flight reports, JSON export, and recorded flight replay.
- **Advanced local simulation:** autopilot, scripted AI traffic and ATC, plus a WebXR entry point when the browser and device support it.

## Controls

- Start the engine with **I** or the engine switch. Increase the throttle with the slider or **+** and decrease it with **-**.
- **W/S:** pitch up/down; **A/D:** roll left/right; **Q/E:** rudder left/right. Click the scene after using a slider so it no longer has keyboard focus.
- **Space:** brakes; **G:** landing gear; **F:** flaps; **Z:** autopilot; **P:** pause.
- Use the throttle slider, on-screen joystick, or a connected standard gamepad for flight input.
- Drag the 3D view to orbit and scroll to zoom. Chase, Tower, and Top down select camera presets.
- The flight-deck airport overview automatically keeps the aircraft and runway visible. It shows distance and bearing to the runway center; the dashed line points back to it. The chart is schematic and runway-up, not a real-world navigation chart.
- Select **Runway** under Camera for a fixed view of the airport, or **Top down** for a view that follows the aircraft. Select **Navigation** for the larger moving map and flight-plan controls.

For a first flight, set wind to zero, start the engine, apply full throttle, and hold **W** to lift off. Watch airspeed, altitude, and the ground/airborne status. After your flight, select **End flight** and open **Logbook** to view the saved report or replay.

## Scope and limitations

The flight dynamics are an approximate browser simulation, not JSBSim. Traffic and ATC are scripted locally, not connected to real services. There is no network multiplayer or server-side persistence. WebXR availability depends on the browser and hardware. This project is for simulation practice and is not a substitute for real-world flight training.

Flight reports are stored in browser local storage on the current device. Clearing browser site data removes those reports.

## Checks

```sh
npm run lint
npm run build
```
