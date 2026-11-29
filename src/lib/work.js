export const WORK_VIEWS = ['campaigns', 'orders', 'pitch'];
export function getWorkView(value) { return WORK_VIEWS.includes(value) ? value : 'campaigns'; }
export function workHref(view = 'campaigns') { return '/creator/work?view=' + getWorkView(view); }
export function isCreatorWorkPath(path) { return ['/creator/work','/creator/campaigns','/creator/orders','/creator/pitch'].some(base => path === base || path.startsWith(base + '/')); }
export function filterWorkOrders(orders, status = 'all', query = '') {
  const term = query.trim().toLowerCase();
  return orders.filter(order => (status === 'all' || order.status === status) && (!term || [order.title,order.brandName].some(value => (value || '').toLowerCase().includes(term))));
}
function invalidRate(rate) { return rate !== '' && (!Number.isFinite(Number(rate)) || Number(rate) < 0); }
export function validatePitch({ brand, subject, message, rate }) {
  if (!brand) return 'Choose a brand to pitch.';
  if (!subject.trim()) return 'Add a subject for your pitch.';
  if (!message.trim()) return 'Write your pitch before sending.';
  if (message.length > 5000) return 'Keep your pitch to 5,000 characters or fewer.';
  if (invalidRate(rate)) return 'Enter a valid rate of zero or more.';
  return '';
}
export function validateApplication(note, rate) {
  if (!note.trim()) return 'Write a short pitch before applying.';
  if (invalidRate(rate)) return 'Enter a valid rate of zero or more.';
  return '';
}
