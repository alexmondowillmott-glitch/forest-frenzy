# Forest Frenzy Online v0.3

This update replaces the peer-to-peer room-code prototype with a small Socket.IO server. The server creates six-character room codes, enforces a six-player room limit, relays player positions/hand positions, and lets the room owner change the shared mode.

## Run locally
1. Install Node.js (LTS).
2. Open a terminal in this folder.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open `http://localhost:3000`.

Keep the terminal running. The multiplayer server and game are served together.

## Put it online for friends on other Wi-Fi networks
Deploy this folder as a Node web service on a hosting provider that supports persistent WebSockets (for example Render). Connect a GitHub repository containing these files, set the build command to `npm install`, and the start command to `npm start`. The host should provide an HTTPS URL. Open that URL in a browser; friends can open the same URL and use the six-character room code.

For Meta Quest 2, use the HTTPS URL in Quest Browser and press Enter VR. WebXR requires a secure context (HTTPS, or localhost for local testing).

## Important limitations
- This is a small prototype, not a production game server. Room state is held in memory and disappears when the server restarts.
- Player state is relayed through the server; movement is not authoritative or cheat-resistant.
- The shared mode selection is host-controlled, but monster selection/role assignment and synchronized catch/respawn rules are not implemented yet.
- The existing controller arm-push locomotion remains an experimental approximation and needs more collision tuning on a real Quest headset.
- There is no voice chat or text chat.
- Use a private room code only with people you know; do not share personal information.

Three.js and Socket.IO client are loaded from jsDelivr CDN, so the browser needs internet access.
