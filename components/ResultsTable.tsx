import React, { useMemo, useState } from 'react';
import { CDXRecord, FileType } from '../types';
import { FILE_TYPE_COLORS } from '../constants';
import { FileIcon, ImageIcon, FileCode, FileText, ExternalLink } from 'lucide-react';
import { getArchiveUrl } from '../services/waybackService';

interface ResultsTableProps {
  records: CDXRecord[];
  selectedCount: number;
  totalCount: number;
  onSelectionChange: (selectedIds: Set<string>) => void;
  summary: string;
}

const getFileType = (mimetype: string): FileType => {
  if (mimetype.includes('html')) return FileType.HTML;
  if (mimetype.includes('image')) return FileType.IMAGE;
  if (mimetype.includes('css')) return FileType.CSS;
  if (mimetype.includes('javascript') || mimetype.includes('js')) return FileType.JS;
  return FileType.OTHER;
};

const getFileIcon = (type: FileType) => {
  switch (type) {
    case FileType.HTML: return <FileText className="h-4 w-4" />;
    case FileType.IMAGE: return <ImageIcon className="h-4 w-4" />;
    case FileType.CSS:
    case FileType.JS: return <FileCode className="h-4 w-4" />;
    default: return <FileIcon className="h-4 w-4" />;
  }
};

export const ResultsTable: React.FC<ResultsTableProps> = ({ records, selectedCount, totalCount, onSelectionChange, summary }) => {
  const [filter, setFilter] = useState<FileType | 'all'>('all');
  const [selectAll, setSelectAll] = useState(true);

  const filteredRecords = useMemo(() => {
    if (filter === 'all') return records;
    return records.filter(r => getFileType(r.mimetype) === filter);
  }, [records, filter]);

  const handleSelectAll = () => {
    if (selectAll) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(filteredRecords.map(r => r.digest))); // using digest as ID usually works for unique files
    }
    setSelectAll(!selectAll);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col h-[600px]">
      <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4 bg-gray-50 rounded-t-xl">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Found Assets ({filteredRecords.length})</h2>
          {summary && <p className="text-xs text-gray-500 mt-1 max-w-xl italic">{summary}</p>}
        </div>
        
        <div className="flex gap-2">
            {(['all', 'html', 'image', 'css', 'js'] as const).map(type => (
                <button
                    key={type}
                    onClick={() => setFilter(type as any)}
                    className={`px-3 py-1 text-xs font-medium rounded-full capitalize ${
                        filter === type 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
                    }`}
                >
                    {type}
                </button>
            ))}
        </div>
      </div>

      <div className="overflow-auto flex-1">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                <input 
                  type="checkbox" 
                  checked={selectAll}
                  onChange={handleSelectAll}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" 
                />
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Original URL</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Timestamp</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
              <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredRecords.map((record, idx) => {
              const fileType = getFileType(record.mimetype);
              const colorClass = FILE_TYPE_COLORS[fileType];
              
              return (
                <tr key={`${record.digest}-${idx}`} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    {/* In a real app we'd track selection properly per row, for demo assuming all selected or logic elsewhere */}
                    <div className="h-2 w-2 rounded-full bg-green-400"></div> 
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colorClass} gap-1`}>
                      {getFileIcon(fileType)}
                      {fileType.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900 max-w-md truncate" title={record.original}>
                    {record.original}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {record.timestamp}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {(parseInt(record.length) / 1024).toFixed(1)} KB
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <a 
                      href={getArchiveUrl(record.timestamp, record.original, false)} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-900 inline-flex items-center gap-1"
                    >
                      View <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              );
            })}
             {filteredRecords.length === 0 && (
                <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                        No files found matching filters.
                    </td>
                </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="bg-gray-50 px-6 py-3 border-t border-gray-200 text-sm text-gray-500 flex justify-between">
         <span>Showing {filteredRecords.length} of {totalCount} records</span>
      </div>
    </div>
  );
};