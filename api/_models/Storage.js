import mongoose from 'mongoose';

// Control-plane collections. They live in the ONE main database (MONGODB_URI); the actual data lives in the pool nodes.
const nodeSchema = new mongoose.Schema({
  _id: String,
  name: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['mongo', 'vector', 'redis'], required: true },
  purpose: { type: String, enum: ['classes', 'icons', 'fonts', 'realtime'], required: true },
  secret: { type: String, required: true }, // AES-GCM sealed JSON, never returned by the API
  hint: String,
  limitBytes: { type: Number, default: 0 }, // manual capacity chosen by the admin (0 = no limit)
  readOnly: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'draining', 'offline'], default: 'active' },
  usedBytes: { type: Number, default: 0 },
  items: { type: Number, default: 0 },
  usageAt: Date,
  createdBy: String,
}, { timestamps: true, versionKey: false, collection: 'storage_nodes' });
nodeSchema.index({ purpose: 1, kind: 1, status: 1 });

const routeSchema = new mongoose.Schema({
  _id: String, // `${purpose}:${kind}:${unit}`
  purpose: String, kind: String, unit: String,
  nodeId: { type: String, index: true },
  bytes: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false, collection: 'storage_routes' });

const auditSchema = new mongoose.Schema({
  at: { type: Date, default: Date.now, index: true }, admin: String, action: String, node: String, ok: Boolean, note: String, ip: String,
}, { versionKey: false, collection: 'storage_audit' });

const jobSchema = new mongoose.Schema({
  _id: String, state: String, progress: Number, message: String, updatedAt: Date,
}, { versionKey: false, collection: 'storage_jobs' });

export const StorageNode = mongoose.models.StorageNode || mongoose.model('StorageNode', nodeSchema);
export const StorageRoute = mongoose.models.StorageRoute || mongoose.model('StorageRoute', routeSchema);
export const StorageAudit = mongoose.models.StorageAudit || mongoose.model('StorageAudit', auditSchema);
export const StorageJob = mongoose.models.StorageJob || mongoose.model('StorageJob', jobSchema);
