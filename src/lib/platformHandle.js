const hosts = { instagram:'instagram.com', youtube:'youtube.com', tiktok:'tiktok.com' };
export function platformHandle(platform, input) {
  let value = (input || '').trim();
  if (!value) return '';
  if (/^(?:https?:\/\/|www\.)/i.test(value) || value.startsWith(hosts[platform]+'/')) {
    try {
      const url = new URL(value.includes('://') ? value : 'https://'+value);
      const path = decodeURIComponent(url.pathname).split('/').filter(Boolean);
      if (url.hostname.replace(/^www\./,'') !== hosts[platform] || path.length !== 1 || (platform !== 'instagram' && !path[0].startsWith('@'))) return '';
      value = path[0];
    } catch { return ''; }
  }
  value = value.replace(/^@/,'');
  const pattern = platform === 'youtube' ? /^[\p{L}\p{M}\p{N}_.·-]+$/u : /^[A-Za-z0-9_.]+$/;
  return pattern.test(value) ? value : '';
}
