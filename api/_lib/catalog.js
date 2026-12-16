// Packages, prices and arrival windows all live in data/packages.json so the
// website and this backend never disagree. Never trust names, prices or
// windows sent by the browser; look them up here instead.
const catalog = require('../../data/packages.json');

const SERVICE_NAMES = { lighting: 'Lighting', irrigation: 'Irrigation', drainage: 'Drainage', multiple: 'More than one service' };
const TYPE_NAMES = { install: 'New installation', repair: 'Repair', maintenance: 'Maintenance', unsure: 'Not sure yet' };

function findPackage(service, type, packageId) {
  const s = catalog.services[service];
  if (s && s.hidden) return null; // filed away
  const t = s && s.types[type];
  const p = t && t.packages.find((x) => x.id === String(packageId));
  if (!p) return null;
  return { serviceName: s.name, typeName: t.name, pkg: p, addons: Array.isArray(t.addons) ? t.addons.filter((a) => !a.hidden) : [] };
}

function findWindow(windowId) {
  return catalog.schedule.windows.find((w) => w.id === windowId) || null;
}

module.exports = { catalog, schedule: catalog.schedule, findPackage, findWindow, SERVICE_NAMES, TYPE_NAMES };
