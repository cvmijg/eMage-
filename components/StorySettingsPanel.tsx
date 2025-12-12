import React from 'react';
import { StorySettings, StoryLength, StoryTone } from '../types';
import { BookOpen, Feather, AlignLeft } from 'lucide-react';

interface StorySettingsPanelProps {
  settings: StorySettings;
  onChange: (newSettings: StorySettings) => void;
  loading: boolean;
}

const StorySettingsPanel: React.FC<StorySettingsPanelProps> = ({ settings, onChange, loading }) => {
  
  const update = (key: keyof StorySettings, value: any) => {
    onChange({ ...settings, [key]: value });
  };

  const tones: StoryTone[] = ['neutral', 'whimsical', 'dark', 'mythic', 'sci-fi', 'romantic'];
  const lengths: StoryLength[] = ['short', 'medium', 'long'];

  return (
    <div className="w-full h-full flex flex-col gap-6 p-4">
      
      {/* Length */}
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
          <AlignLeft size={16} className="text-blue-500" />
          <span>Story Length</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {lengths.map((len) => (
            <button
              key={len}
              onClick={() => update('length', len)}
              disabled={loading}
              className={`
                px-2 py-2 text-sm rounded-lg border transition-all capitalize
                ${settings.length === len 
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/50' 
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750'}
              `}
            >
              {len}
            </button>
          ))}
        </div>
      </div>

      {/* Tone */}
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
          <Feather size={16} className="text-pink-500" />
          <span>Narrative Tone</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {tones.map((tone) => (
            <button
              key={tone}
              onClick={() => update('tone', tone)}
              disabled={loading}
              className={`
                px-3 py-2 text-sm rounded-lg border transition-all capitalize
                ${settings.tone === tone 
                  ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-900/50' 
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750'}
              `}
            >
              {tone}
            </button>
          ))}
        </div>
      </div>
      
      <div className="pt-6 mt-2 border-t border-gray-800 text-gray-500 text-xs leading-relaxed">
        <p className="mb-2"><strong className="text-gray-400">Tips:</strong></p>
        <ul className="list-disc pl-4 space-y-1">
            <li>Choose <strong>Mythic</strong> for epic tales.</li>
            <li>Use <strong>Dark</strong> for horror or mystery.</li>
            <li>Use <strong>Short</strong> for quick captions.</li>
        </ul>
      </div>

    </div>
  );
};

export default StorySettingsPanel;