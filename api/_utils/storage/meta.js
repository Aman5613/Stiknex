// Control-plane persistence. Production = the main MongoDB (MONGODB_URI). Tests = memory.
export function memoryMeta() {
  const nodes = new Map(); const routes = new Map(); const audit = [];
  return {
    kind: 'memory',
    async listNodes() { return [...nodes.values()].map((n) => ({ ...n })); },
    async getNode(id) { const n = nodes.get(id); return n ? { ...n } : null; },
    async insertNode(n) { if ([...nodes.values()].some((x) => x.name === n.name)) throw Object.assign(new Error('duplicate name'), { code: 11000 }); nodes.set(n._id, { ...n, createdAt: new Date() }); },
    async updateNode(id, patch) { const n = nodes.get(id); if (n) Object.assign(n, patch); },
    async deleteNode(id) { nodes.delete(id); },
    async getRoute(id) { const r = routes.get(id); return r ? { ...r } : null; },
    async upsertRouteIfAbsent(r) { if (!routes.has(r._id)) routes.set(r._id, { ...r }); return { ...routes.get(r._id) }; },
    async setRoute(r) { routes.set(r._id, { ...r }); },
    async deleteRoute(id) { routes.delete(id); },
    async routesOfNode(nodeId) { return [...routes.values()].filter((r) => r.nodeId === nodeId).map((r) => ({ ...r })); },
    async countRoutes(nodeId) { return [...routes.values()].filter((r) => r.nodeId === nodeId).length; },
    async routesOfPurpose(purpose, kind) { return [...routes.values()].filter((r) => r.purpose === purpose && (!kind || r.kind === kind)).map((r) => ({ ...r })); },
    async addAudit(a) { audit.push({ ...a, at: new Date() }); },
    async listAudit(n = 50) { return audit.slice(-n).reverse(); },
  };
}

export function mongoMeta() {
  let M = null;
  const models = async () => {
    if (M) return M;
    const { default: connect } = await import('../db.js');
    await connect();
    M = await import('../../_models/Storage.js');
    return M;
  };
  const lean = (q) => q.lean();
  return {
    kind: 'mongo',
    async listNodes() { const { StorageNode } = await models(); return lean(StorageNode.find({}).sort({ createdAt: 1 })); },
    async getNode(id) { const { StorageNode } = await models(); return lean(StorageNode.findById(id)); },
    async insertNode(n) { const { StorageNode } = await models(); await StorageNode.create(n); },
    async updateNode(id, patch) { const { StorageNode } = await models(); await StorageNode.updateOne({ _id: id }, { $set: patch }); },
    async deleteNode(id) { const { StorageNode } = await models(); await StorageNode.deleteOne({ _id: id }); },
    async getRoute(id) { const { StorageRoute } = await models(); return lean(StorageRoute.findById(id)); },
    async upsertRouteIfAbsent(r) { // atomic: concurrent writers all end up agreeing on the first node chosen
      const { StorageRoute } = await models();
      return StorageRoute.findOneAndUpdate({ _id: r._id }, { $setOnInsert: r }, { upsert: true, new: true }).lean();
    },
    async setRoute(r) { const { StorageRoute } = await models(); await StorageRoute.replaceOne({ _id: r._id }, r, { upsert: true }); },
    async deleteRoute(id) { const { StorageRoute } = await models(); await StorageRoute.deleteOne({ _id: id }); },
    async routesOfNode(nodeId) { const { StorageRoute } = await models(); return lean(StorageRoute.find({ nodeId })); },
    async countRoutes(nodeId) { const { StorageRoute } = await models(); return StorageRoute.countDocuments({ nodeId }); },
    async routesOfPurpose(purpose, kind) { const { StorageRoute } = await models(); return lean(StorageRoute.find(kind ? { purpose, kind } : { purpose })); },
    async addAudit(a) { const { StorageAudit } = await models(); await StorageAudit.create(a); },
    async listAudit(n = 50) { const { StorageAudit } = await models(); return lean(StorageAudit.find({}).sort({ at: -1 }).limit(n)); },
  };
}
