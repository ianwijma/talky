import React, { useState, useEffect } from 'react';
import { Minus, Square, X, Copy } from 'lucide-react';

interface TitleBarProps {
  title?: string;
  showMinimize?: boolean;
  showMaximize?: boolean;
}

export function TitleBar({ 
  title = 'Talky', 
  showMinimize = true, 
  showMaximize = true 
}: TitleBarProps) {
  const [isMaximized, setIsMaximized] = useState(false);
  const platform = window.talky.platform;

  useEffect(() => {
    const checkMaximized = async () => {
      const maximized = await window.talky.window.isMaximized();
      setIsMaximized(maximized);
    };
    checkMaximized();
  }, []);

  const handleMinimize = async () => {
    await window.talky.window.minimize();
  };

  const handleMaximize = async () => {
    await window.talky.window.maximize();
    const maximized = await window.talky.window.isMaximized();
    setIsMaximized(maximized);
  };

  const handleClose = async () => {
    await window.talky.window.close();
  };

  return (
    <div className="title-bar">
      {platform === 'darwin' ? (
        <div className="traffic-lights no-drag">
          <button 
            className="traffic-light close" 
            onClick={handleClose}
            title="Close"
          />
          <button 
            className="traffic-light minimize" 
            onClick={handleMinimize}
            title="Minimize"
          />
          <button 
            className="traffic-light maximize" 
            onClick={handleMaximize}
            title="Maximize"
          />
        </div>
      ) : null}
      
      <span className="title-bar-text">{title}</span>
      
      {platform !== 'darwin' ? (
        <div className="window-controls no-drag">
          {showMinimize && (
            <button className="window-btn" onClick={handleMinimize} title="Minimize">
              <Minus className="w-4 h-4" />
            </button>
          )}
          {showMaximize && (
            <button className="window-btn" onClick={handleMaximize} title={isMaximized ? "Restore" : "Maximize"}>
              {isMaximized ? (
                <Copy className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button className="window-btn close" onClick={handleClose} title="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
