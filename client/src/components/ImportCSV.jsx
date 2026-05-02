import React, { useState } from 'react';

export default function ImportCSV({ onImport, placeholder, loading }) {
  const [csv, setCsv] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!csv.trim()) return;
    onImport(csv);
    setCsv('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <textarea
        className="input font-mono text-xs h-32 resize-y"
        value={csv}
        onChange={e => setCsv(e.target.value)}
        placeholder={placeholder || 'Paste CSV data here…'}
      />
      <button type="submit" className="btn-primary" disabled={loading || !csv.trim()}>
        {loading ? 'Importing…' : 'Import CSV'}
      </button>
    </form>
  );
}
