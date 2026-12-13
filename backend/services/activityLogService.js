const { ActivityLog } = require('../models');

async function logActivity({ actor, action, resource = '', resourceId = '', details = {}, req }) {
  const ip = req?.ip || req?.headers?.['x-forwarded-for'] || '';
  await ActivityLog.create({
    actorId: actor || null,
    action,
    resource,
    resourceId: resourceId ? String(resourceId) : '',
    details,
    ip: Array.isArray(ip) ? ip[0] : ip,
  });
}

module.exports = { logActivity };
