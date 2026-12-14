import mongoose from "mongoose";

// Minimal mirror of api/_models/NotebookSync.js (same collection) so the realtime
// server can verify device tokens without importing the Vercel API code.
const DeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true },
    deviceName: { type: String, default: "Browser Device" },
    tokenHash: { type: String, required: true },
    lastActiveAt: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const NotebookSyncSchema = new mongoose.Schema({
  syncGroupId: { type: String, required: true, unique: true, index: true },
  ciphertext: { type: String, default: "" },
  iv: { type: String, default: "" },
  version: { type: Number, default: 1 },
  devices: [DeviceSchema],
  payloadSize: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.NotebookSync || mongoose.model("NotebookSync", NotebookSyncSchema);
