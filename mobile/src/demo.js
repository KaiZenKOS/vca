// Access to the shared demo rules. The three files in ./core are copies of demo/assets.
// Do not edit them here: edit the web demo, then run "npm run sync".
import data from './core/data';
import store from './core/store';

export { data, store };

// Story step, from the ticket of pump P-104.
export function step() {
  const t = store.ticket('P-104');
  if (!t) return 'nominal';
  if (t.status !== 'done') return 'alert';
  if (t.rejected) return 'rejected';
  return store.antibodies().some((a) => a.id === 'AB-017' && a.shared) ? 'protected' : 'closed';
}

// The most urgent open ticket of a site, or null.
export function openTicket(site) {
  const open = store.tickets().filter((t) => t.site === site && t.status !== 'done');
  return open.find((t) => t.severity === 'alarm') || open.find((t) => t.severity === 'prev') || open[0] || null;
}

// Card tone of a ticket: '' when there is no open ticket.
export function toneOf(t) {
  if (!t || t.status === 'done') return '';
  if (t.severity === 'alarm') return 'alarm';
  if (t.severity === 'prev') return 'ab';
  return '';
}

export const siteInfo = (id) => data.sites.find((s) => s.id === id);

export function last(asset) {
  const series = store.series(asset);
  return series[series.length - 1];
}
