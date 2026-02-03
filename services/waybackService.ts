import { CDXRecord, SearchParams } from '../types';
import { WAYBACK_CDX_API, CORS_PROXIES } from '../constants';

export const searchWayback = async (params: SearchParams): Promise<CDXRecord[]> => {
  const { url, from, to, limit = 500, matchType = 'prefix' } = params;

  let searchUrl = url;
  if (matchType === 'prefix' && !url.endsWith('/*')) {
    searchUrl = `${url}/*`;
  }

  const queryParams = new URLSearchParams({
    url: searchUrl,
    output: 'json',
    fl: 'urlkey,timestamp,original,mimetype,statuscode,digest,length',
    collapse: 'urlkey', // Collapses duplicates
    filter: 'statuscode:200', // Only successful archives
    limit: limit.toString(),
  });

  if (from) queryParams.append('from', from);
  if (to) queryParams.append('to', to);

  const directUrl = `${WAYBACK_CDX_API}?${queryParams.toString()}`;

  // Helper to try fetching via a specific proxy
  const fetchViaProxy = async (proxyBase: string, targetUrl: string) => {
    let fullUrl = '';
    // Determine how to attach the target URL based on the proxy format
    if (proxyBase.includes('?')) {
        // Param based proxies (e.g., corsproxy.io/?url=...)
        fullUrl = `${proxyBase}${encodeURIComponent(targetUrl)}`;
    } else {
        // Path based proxies (e.g., thingproxy/.../http://...)
        // Ensure no double slash issues if proxyBase ends in /
        const base = proxyBase.endsWith('/') ? proxyBase : `${proxyBase}/`;
        fullUrl = `${base}${targetUrl}`;
    }
    
    const response = await fetch(fullUrl);
    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
    }
    
    // Some proxies return the content as text if the content-type isn't set perfectly,
    // but CDX API returns JSON.
    return await response.json();
  };

  let data: any = null;
  let lastError: any = null;
  let success = false;

  // Iterate through all available proxies until one works
  for (const proxy of CORS_PROXIES) {
      try {
          console.log(`Attempting Wayback search via: ${proxy}`);
          data = await fetchViaProxy(proxy, directUrl);
          
          // Basic validation to ensure we didn't get a proxy error page masquerading as JSON
          if (Array.isArray(data)) {
              success = true;
              break;
          }
      } catch (error) {
          console.warn(`Proxy failed: ${proxy}`, error);
          lastError = error;
      }
  }

  if (!success) {
      console.error("All proxies failed for search.");
      throw lastError || new Error("Could not fetch archive data. The Wayback Machine might be down or blocking requests.");
  }

  try {
    // The first item in the array is the header row: ["urlkey", "timestamp", ...]
    if (!Array.isArray(data) || data.length === 0) return [];

    const headers = data[0] as string[];
    const rows = data.slice(1) as string[][];

    return rows.map((row) => {
      const record: any = {};
      headers.forEach((header, index) => {
        record[header] = row[index];
      });
      return record as CDXRecord;
    });

  } catch (error) {
    console.error("Error parsing Wayback data:", error);
    throw new Error("Invalid data format received from Wayback Machine.");
  }
};

export const getArchiveUrl = (timestamp: string, originalUrl: string, raw: boolean = true) => {
  // Use 'if_' (iframe/frame) modifier for raw content.
  // 'id_' (identity) often redirects to the playback UI for media files, causing "Fetch failed" or returning HTML wrappers.
  // 'if_' returns the content rewritten for embedding, but typically preserves the binary data of images/media correctly without the wrapper.
  const modifier = raw ? 'if_' : '';
  return `https://web.archive.org/web/${timestamp}${modifier}/${originalUrl}`;
};