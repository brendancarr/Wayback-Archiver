
export const WAYBACK_CDX_API = 'https://web.archive.org/cdx/search/cdx';

// We use a rotation of proxies to handle potential blocks or failures.
// These are public proxies and can be rate-limited.
export const CORS_PROXIES = [
  'https://corsproxy.io/?',
  'https://api.codetabs.com/v1/proxy?quest=',
  'https://api.allorigins.win/raw?url=',
  'https://thingproxy.freeboard.io/fetch/',
];

export const CORS_PROXY_DEFAULT = CORS_PROXIES[0];

export const FILE_TYPE_COLORS = {
  html: 'bg-blue-100 text-blue-800',
  image: 'bg-purple-100 text-purple-800',
  css: 'bg-pink-100 text-pink-800',
  js: 'bg-yellow-100 text-yellow-800',
  other: 'bg-gray-100 text-gray-800',
};
