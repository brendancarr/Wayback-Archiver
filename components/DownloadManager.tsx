import React, { useState } from 'react';
import JSZip from 'jszip';
import saveAs from 'file-saver';
import { CDXRecord, DownloadProgress } from '../types';
import { CORS_PROXIES } from '../constants';
import { getArchiveUrl } from '../services/waybackService';
import { Download, AlertTriangle, CheckCircle, Loader2 } from 'lucide-react';

interface DownloadManagerProps {
  records: CDXRecord[];
  websiteName: string;
}

export const DownloadManager: React.FC<DownloadManagerProps> = ({ records, websiteName }) => {
  const [progress, setProgress] = useState<DownloadProgress>({
    total: 0,
    current: 0,
    status: 'idle'
  });

  // Helper to fetch with retry across multiple proxies
  const fetchWithFallback = async (url: string, expectedMimeType: string): Promise<Blob> => {
    let lastError: any;
    
    // Try each proxy in order
    for (const proxyBase of CORS_PROXIES) {
      try {
        const proxyUrl = proxyBase + encodeURIComponent(url);
        const response = await fetch(proxyUrl);
        
        if (!response.ok) {
           throw new Error(`Status ${response.status}`);
        }

        const blob = await response.blob();

        // Content Inspection to detect Anti-bot/Error pages masquerading as valid files.
        // If we expect an image/css/js but get something that looks like HTML, it's likely an error.
        if (expectedMimeType && !expectedMimeType.includes('text/html')) {
             const isMimeHtml = blob.type.includes('text/html');
             
             // Peek at the first few bytes to check for HTML tags
             const headerText = await blob.slice(0, 200).text();
             const isContentHtml = /^\s*<!doctype html|^\s*<html/i.test(headerText);
             
             if (isMimeHtml || isContentHtml) {
                 // Check for known Wayback/Anti-bot markers
                 if (headerText.includes('Verifying your request') || 
                     headerText.includes('Captcha') || 
                     headerText.includes('security check') ||
                     headerText.includes('Got an HTTP 302')) {
                     throw new Error("Anti-bot/Captcha page detected");
                 }
                 
                 // If strictly expecting binary (image), reject HTML
                 if (expectedMimeType.includes('image')) {
                     throw new Error(`Content mismatch: Expected ${expectedMimeType} but received HTML.`);
                 }
             }
        }

        return blob;
      } catch (err) {
        lastError = err;
        // Continue to next proxy
      }
    }
    throw lastError || new Error("All proxies failed");
  };

  const startDownload = async () => {
    if (records.length === 0) return;

    setProgress({ total: records.length, current: 0, status: 'preparing' });
    const zip = new JSZip();
    const folder = zip.folder(websiteName.replace(/[^a-z0-9]/gi, '_')) || zip;

    let successCount = 0;
    let failCount = 0;
    const errors: string[] = [];

    setProgress({ total: records.length, current: 0, status: 'downloading' });

    // Process in chunks of 3 to be gentle on proxies
    const CHUNK_SIZE = 3;
    for (let i = 0; i < records.length; i += CHUNK_SIZE) {
        const chunk = records.slice(i, i + CHUNK_SIZE);
        
        await Promise.all(chunk.map(async (record) => {
            try {
                // Determine file path inside zip
                // URL: http://example.com/assets/css/style.css
                // Path: assets/css/style.css
                let filePath = record.original.replace(/^https?:\/\//, '');
                // Remove query params
                filePath = filePath.split('?')[0];
                // If it ends in slash, add index.html
                if (filePath.endsWith('/')) filePath += 'index.html';
                
                // Construct download URL (raw version)
                const downloadUrl = getArchiveUrl(record.timestamp, record.original, true);
                
                const blob = await fetchWithFallback(downloadUrl, record.mimetype);
                
                folder.file(filePath, blob);
                successCount++;
            } catch (err: any) {
                console.warn(`Failed to download ${record.original}: ${err.message}`);
                failCount++;
                errors.push(`${record.original}: ${err.message}`);
                
                // Create a placeholder text file for failed downloads
                let filePath = record.original.replace(/^https?:\/\//, '').split('?')[0];
                if (filePath.endsWith('/')) filePath += 'index.html';
                folder.file(filePath + ".download_error.txt", 
                    `Failed to download: ${record.original}\n` +
                    `Timestamp: ${record.timestamp}\n` +
                    `MimeType: ${record.mimetype}\n` +
                    `Error: ${err.message}\n`
                );
            } finally {
                setProgress(prev => ({ 
                    ...prev, 
                    current: prev.current + 1,
                    currentFile: record.original 
                }));
            }
        }));
    }

    setProgress(prev => ({ ...prev, status: 'zipping' }));
    
    try {
        // Generate the zip with error report if needed
        if (errors.length > 0) {
            folder.file("_download_report.txt", 
                `Download Report for ${websiteName}\n` +
                `Total Files: ${records.length}\n` +
                `Successful: ${successCount}\n` +
                `Failed: ${failCount}\n\n` +
                `Errors:\n${errors.join('\n')}`
            );
        }

        const content = await zip.generateAsync({ type: 'blob' });
        saveAs(content, `${websiteName}_archive.zip`);
        setProgress(prev => ({ ...prev, status: 'complete' }));
    } catch (e) {
        console.error("Zip generation failed", e);
        setProgress(prev => ({ ...prev, status: 'error' }));
    }
  };

  if (progress.status === 'idle' || progress.status === 'complete' || progress.status === 'error') {
    return (
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mt-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
                <h3 className="text-lg font-semibold text-gray-800">Ready to Download</h3>
                <p className="text-sm text-gray-500">
                    {records.length} files selected. 
                    {progress.status === 'complete' && <span className="text-green-600 font-bold ml-2">Download Complete!</span>}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                    {progress.status === 'complete' 
                        ? "Check _download_report.txt in the zip for any missing files." 
                        : "Using multi-proxy routing to bypass CORS and anti-bot protections."}
                </p>
            </div>
            
            <button
                onClick={startDownload}
                disabled={records.length === 0}
                className="flex items-center px-6 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <Download className="h-5 w-5 mr-2" />
                Download .ZIP
            </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mt-6">
        <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                {progress.status === 'zipping' ? 'Compressing Archive...' : 'Downloading Assets...'}
            </h3>
            <span className="text-sm font-mono text-gray-500">
                {progress.current} / {progress.total}
            </span>
        </div>
        
        <div className="w-full bg-gray-200 rounded-full h-2.5 mb-2">
            <div 
                className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" 
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
            ></div>
        </div>
        
        <p className="text-xs text-gray-500 truncate h-5">
            {progress.currentFile ? `Fetching: ${progress.currentFile}` : 'Preparing...'}
        </p>
        <p className="text-xs text-gray-400 mt-1">
            Attempting multiple proxies for best success rate...
        </p>
    </div>
  );
};