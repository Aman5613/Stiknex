import crypto from 'node:crypto';
import dns from 'node:dns';
import process from 'node:process';

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch {
  // Ignore if DNS server override is unsupported in the current runtime
}
import connectToDatabase from '../api/_utils/db.js';
import { applyCors } from '../api/_utils/cors.js';
import Certificate from './CertificateModel.js';

function generateCertificateCode() {
  const year = new Date().getUTCFullYear();
  const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `STKX-${year}-${hex}`;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getBaseSiteUrl(req) {
  const envUrl = process.env.SITE_URL || process.env.VITE_SITE_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');
  const origin = req.headers?.origin;
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, '');
  return 'https://stiknex.site';
}

function computeEffectiveStatus(cert) {
  if (cert.status === 'revoked') return 'revoked';
  return 'active';
}

async function handleVerify(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const rawCode = String(req.query?.code || '').trim().toUpperCase();
  if (!rawCode) {
    return res.status(400).json({
      success: false,
      valid: false,
      status: 'invalid_request',
      message: 'Certificate code is required.',
    });
  }

  const cert = await Certificate.findOne({ certificateCode: rawCode }).lean();
  if (!cert) {
    return res.status(404).json({
      success: false,
      valid: false,
      status: 'not_found',
      message: 'No certificate found for this code.',
    });
  }

  const effectiveStatus = computeEffectiveStatus(cert);
  const valid = effectiveStatus === 'active';

  return res.status(200).json({
    success: true,
    valid,
    status: effectiveStatus,
    certificate: {
      certificateCode: cert.certificateCode,
      recipientName: cert.recipientName,
      courseOrTitle: cert.courseOrTitle,
      description: cert.description || '',
      issuedBy: cert.issuedBy || 'Vishal Mall (Founder, Stiknex)',
      startDate: cert.startDate || null,
      endDate: cert.endDate || null,
      issuedAt: cert.issuedAt,
      status: effectiveStatus,
      revokedReason: effectiveStatus === 'revoked' ? cert.revokedReason || '' : '',
      revokedAt: effectiveStatus === 'revoked' ? cert.revokedAt || null : null,
      metadata: cert.metadata || {},
    },
  });
}

async function handleIssue(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const {
    recipientName,
    recipientEmail = '',
    courseOrTitle,
    description = '',
    startDate = null,
    endDate = null,
    issuedAt,
    metadata = {},
  } = req.body || {};

  if (!String(recipientName || '').trim() || !String(courseOrTitle || '').trim()) {
    return res.status(400).json({
      success: false,
      message: 'recipientName and courseOrTitle are required.',
    });
  }

  const parsedIssuedAt = issuedAt ? new Date(issuedAt) : new Date();
  if (Number.isNaN(parsedIssuedAt.getTime())) {
    return res.status(400).json({ success: false, message: 'Invalid issuedAt date.' });
  }

  let parsedStartDate = null;
  if (startDate) {
    parsedStartDate = new Date(startDate);
    if (Number.isNaN(parsedStartDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid startDate.' });
    }
  }

  let parsedEndDate = null;
  if (endDate) {
    parsedEndDate = new Date(endDate);
    if (Number.isNaN(parsedEndDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid endDate.' });
    }
  }

  const issuerName = String(req.body?.issuedBy || '').trim() || 'Vishal Mall (Founder, Stiknex)';

  let created = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const certificateCode = generateCertificateCode();
    try {
      created = await Certificate.create({
        certificateCode,
        recipientName: String(recipientName).trim(),
        recipientEmail: String(recipientEmail || '').trim().toLowerCase(),
        courseOrTitle: String(courseOrTitle).trim(),
        description: String(description || '').trim(),
        issuedBy: String(issuerName).trim(),
        startDate: parsedStartDate,
        endDate: parsedEndDate,
        issuedAt: parsedIssuedAt,
        status: 'active',
        metadata: metadata && typeof metadata === 'object' ? metadata : {},
      });
      break;
    } catch (err) {
      if (err?.code === 11000 && attempt < 4) continue;
      throw err;
    }
  }

  const verifyUrl = `${getBaseSiteUrl(req)}/certificates/verify/${created.certificateCode}`;
  return res.status(201).json({
    success: true,
    certificate: created,
    verifyUrl,
  });
}

async function handleList(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const search = String(req.query?.search || '').trim();
  const statusFilter = String(req.query?.status || '').trim();
  const page = Math.max(1, Number.parseInt(req.query?.page || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query?.limit || '25', 10) || 25));

  const query = {};
  if (statusFilter === 'active' || statusFilter === 'revoked') {
    query.status = statusFilter;
  }
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    query.$or = [
      { certificateCode: rx },
      { recipientName: rx },
      { recipientEmail: rx },
      { courseOrTitle: rx },
    ];
  }

  const [certificates, total] = await Promise.all([
    Certificate.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Certificate.countDocuments(query),
  ]);

  return res.status(200).json({
    success: true,
    certificates,
    total,
    page,
    limit,
  });
}

async function handleRevoke(req, res) {
  if (req.method !== 'POST' && req.method !== 'PUT') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const { code, id, reason = '' } = req.body || {};
  const filter = code
    ? { certificateCode: String(code).trim().toUpperCase() }
    : id
      ? { _id: id }
      : null;

  if (!filter) {
    return res.status(400).json({ success: false, message: 'code or id is required.' });
  }

  const updated = await Certificate.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'revoked',
        revokedReason: String(reason || '').trim(),
        revokedAt: new Date(),
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    return res.status(404).json({ success: false, message: 'Certificate not found.' });
  }

  return res.status(200).json({ success: true, certificate: updated });
}

async function handleRestore(req, res) {
  if (req.method !== 'POST' && req.method !== 'PUT') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const { code, id } = req.body || {};
  const filter = code
    ? { certificateCode: String(code).trim().toUpperCase() }
    : id
      ? { _id: id }
      : null;

  if (!filter) {
    return res.status(400).json({ success: false, message: 'code or id is required.' });
  }

  const updated = await Certificate.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'active',
        revokedReason: '',
        revokedAt: null,
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    return res.status(404).json({ success: false, message: 'Certificate not found.' });
  }

  return res.status(200).json({ success: true, certificate: updated });
}

async function ensureDbConnected() {
  try {
    await connectToDatabase();
  } catch {
    if (globalThis.mongoose && !globalThis.mongoose.conn) {
      globalThis.mongoose.promise = null;
    }
    try {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    } catch {
      // Ignore if DNS server override is unsupported in the current runtime
    }
    await connectToDatabase();
  }
}

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  try {
    await ensureDbConnected();
    const action = String(req.query?.action || '').trim().toLowerCase();

    if (action === 'verify') {
      return await handleVerify(req, res);
    }

    switch (action) {
      case 'issue':
        return await handleIssue(req, res);
      case 'list':
        return await handleList(req, res);
      case 'revoke':
        return await handleRevoke(req, res);
      case 'restore':
        return await handleRestore(req, res);
      default:
        return res.status(400).json({
          success: false,
          message: "Invalid action. Expected 'verify', 'issue', 'list', 'revoke', or 'restore'.",
        });
    }
  } catch (err) {
    console.error('[certification/apiHandler] Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
}
