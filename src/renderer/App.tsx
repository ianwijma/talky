import React, { useState, useEffect } from 'react';
import { Settings } from './components/Settings';
import { SetupWizard } from './components/SetupWizard';
import type { AppSettings } from '../shared/types';

function App() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const s = await window.talky.settings.get();
      setSettings(s);
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSetupComplete = async (newSettings: Partial<AppSettings>) => {
    await window.talky.settings.set({
      ...newSettings,
      firstRun: false,
    });
    await loadSettings();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  if (settings?.firstRun) {
    return <SetupWizard onComplete={handleSetupComplete} />;
  }

  return <Settings initialSettings={settings!} />;
}

export default App;
