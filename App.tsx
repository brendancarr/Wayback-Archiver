import React, { useState } from 'react';
import { Archive, History, Github } from 'lucide-react';
import { SearchForm } from './components/SearchForm';
import { ResultsTable } from './components/ResultsTable';
import { DownloadManager } from './components/DownloadManager';
import { searchWayback } from './services/waybackService';
import { summarizeArchiveContext } from './services/geminiService';
import { CDXRecord } from './types';

const App: React.FC = () => {
  const [records, setRecords] = useState<CDXRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchedUrl, setSearchedUrl] = useState('');
  const [aiSummary, setAiSummary] = useState('');

  const handleSearch = async (url: string, timestamp: string) => {
    setLoading(true);
    setSearchedUrl(url);
    setRecords([]);
    setAiSummary('');

    try {
      // 1. Fetch Records
      const results = await searchWayback({
        url,
        from: timestamp, // Using the same timestamp for from/to to narrow scope, or just from to start from there
        limit: 1000 // Limit to prevent browser crash on huge sites
      });
      
      // Filter strictly unique by digest to reduce dupes
      const uniqueResults = Array.from(new Map(results.map(item => [item.digest, item])).values());
      
      setRecords(uniqueResults);

      // 2. Get AI Summary of what was found
      summarizeArchiveContext(uniqueResults).then(summary => setAiSummary(summary));

    } catch (error) {
      console.error(error);
      alert("Failed to fetch records. Please check the URL or try a different timestamp.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Archive className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight">Wayback <span className="text-blue-600">Archiver</span></h1>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <a href="https://github.com/hartator/wayback-machine-downloader" target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-gray-900">
                <Github className="h-4 w-4" />
                <span>Original Concept</span>
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
            Recover lost websites.
          </h2>
          <p className="mt-3 max-w-2xl mx-auto text-xl text-gray-500 sm:mt-4">
            Browse snapshots, filter assets, and download entire website archives as a ZIP file directly from your browser.
          </p>
        </div>

        <SearchForm onSearch={handleSearch} isLoading={loading} />

        {records.length > 0 && (
          <div className="space-y-6 animate-fade-in-up">
             <ResultsTable 
                records={records} 
                selectedCount={records.length} 
                totalCount={records.length}
                onSelectionChange={() => {}} 
                summary={aiSummary}
             />
             
             <DownloadManager records={records} websiteName={searchedUrl} />
          </div>
        )}

        {records.length === 0 && !loading && searchedUrl && (
             <div className="text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
                <History className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No records found for this URL and timestamp.</p>
                <p className="text-sm text-gray-400 mt-1">Try broadening your search or changing the year.</p>
             </div>
        )}

      </main>
      
      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12 py-8">
          <div className="max-w-7xl mx-auto px-4 text-center text-gray-400 text-sm">
            <p>Wayback Archiver is Not affiliated with Internet Archive.</p>
            <p className="mt-2">Note: Client-side downloading relies on browser fetching.</p>
          </div>
      </footer>
    </div>
  );
};

export default App;