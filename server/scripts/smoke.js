// Two-client latency + auth smoke test. Usage: JWT_SECRET=x node scripts/smoke.js http://localhost:5000
import jwt from "jsonwebtoken";
import { io } from "socket.io-client";
const url = process.argv[2] || "http://localhost:5000";
const secret = process.env.JWT_SECRET || "test-secret";
const token = jwt.sign({ userId: "u1" }, secret);
const mk = (auth) => io(url, { transports: ["websocket"], auth, reconnection: false });

const bad = mk({ token: "nope" });
bad.on("connect_error", (e) => console.log("unauthorized rejected:", e.message));

const a = mk({ token, deviceId: "A" });
const b = mk({ token, deviceId: "B" });
const stranger = mk({ token: jwt.sign({ userId: "u2" }, secret), deviceId: "C" });
let leaked = false;
stranger.on("remote_note_change", () => (leaked = true));

b.on("remote_note_change", (d) => {
  console.log("B received in", Date.now() - d.note.t, "ms");
  setTimeout(() => { console.log("cross-user leak:", leaked); process.exit(leaked ? 1 : 0); }, 300);
});
Promise.all([a, b, stranger].map((s) => new Promise((r) => s.on("mesh_ready", r)))).then(() => {
  a.emit("note_change", { note: { id: 1, t: Date.now() }, action: "UPSERT", deviceId: "A" });
});
setTimeout(() => { console.log("timeout"); process.exit(1); }, 8000);
