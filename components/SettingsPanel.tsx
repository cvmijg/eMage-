import React from 'react';
import { AspectRatio, GenerationSettings, StyleMode } from '../types';
import { Sliders, Zap, LayoutTemplate, Image as ImageIcon, Sparkles, Server } from 'lucide-react';

interface SettingsPanelProps {
  settings: GenerationSettings;
  onChange: (newSettings: GenerationSettings) => void;
  loading: boolean;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ settings, onChange, loading }) => {
  
  const update = (key: keyof GenerationSettings, value: any) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="w-full h-full flex flex-col gap-6 p-4">
      
      {/* Style Mode */}
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
          <Zap size={16} className="text-yellow-500" />
          <span>Art Style</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {(['realistic', 'mythic'] as StyleMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => update('styleMode', mode)}
              disabled={loading}
              className={`
                px-3 py-2 text-sm rounded-lg border transition-all capitalize
                ${settings.styleMode === mode 
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/50' 
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750 hover:border-gray-600'}
              `}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Aspect Ratio */}
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
          <LayoutTemplate size={16} className="text-blue-500" />
          <span>Aspect Ratio</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ratio) => (
            <button
              key={ratio}
              onClick={() => update('aspect', ratio)}
              disabled={loading}
              className={`
                px-2 py-2 text-xs rounded-lg border transition-all flex flex-col items-center gap-1
                ${settings.aspect === ratio 
                  ? 'bg-indigo-600 border-indigo-500 text-white' 
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750'}
              `}
            >
              <div className={`border-2 border-current rounded-sm ${
                ratio === '9:16' ? 'w-3 h-5' : ratio === '16:9' ? 'w-5 h-3' : 'w-4 h-4'
              }`} />
              {ratio}
            </button>
          ))}
        </div>
      </div>

      {/* Advanced Sliders */}
      <div className="space-y-6 pt-4 border-t border-gray-800">
        
        {/* Count */}
        <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1"><ImageIcon size={12}/> No. of Images</span>
                <span>{settings.count}</span>
            </div>
            <input 
                type="range" min="1" max="4" step="1"
                value={settings.count}
                onChange={(e) => update('count', parseInt(e.target.value))}
                disabled={loading}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
        </div>

        {/* Steps */}
        <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1"><Sliders size={12}/> Steps</span>
                <span>{settings.steps}</span>
            </div>
            <input 
                type="range" min="10" max="50" step="1"
                value={settings.steps}
                onChange={(e) => update('steps', parseInt(e.target.value))}
                disabled={loading}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
        </div>

        {/* Guidance */}
        <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1"><Sparkles size={12}/> Guidance</span>
                <span>{settings.guidance}</span>
            </div>
            <input 
                type="range" min="1" max="15" step="0.5"
                value={settings.guidance}
                onChange={(e) => update('guidance', parseFloat(e.target.value))}
                disabled={loading}
                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
        </div>

        {/* Backend URL */}
        <div className="space-y-2 pt-4 border-t border-gray-800">
           <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
              <Server size={16} className="text-gray-500" />
              <span>Backend URL</span>
           </label>
           <input 
              type="text"
              value={settings.backendUrl}
              onChange={(e) => update('backendUrl', e.target.value)}
              disabled={loading}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-xs text-gray-300 focus:border-indigo-500 outline-none"
              placeholder="http://localhost:8000/generate"
           />
        </div>
      </div>

    </div>
  );
};

export default SettingsPanel;