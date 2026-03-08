import React from 'react';
import { createRoot } from 'react-dom/client';
import { RecordingOverlay } from './components/RecordingOverlay';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <div className="flex items-center justify-center">
        <RecordingOverlay />
      </div>
    </React.StrictMode>
  );
}
