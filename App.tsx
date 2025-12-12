import React, { useState, useEffect } from 'react';
import { Settings, Wand2, Terminal, AlertCircle, ServerOff, CloudLightning, BookOpen, Film } from 'lucide-react';
import { GeneratedImage, GenerationSettings, GenRequest } from './types';
import { buildMasterPrompt, DEFAULT_NEGATIVE_PROMPT } from './utils/promptBuilder';
import { generateImages } from './services/api';
import { enhancePromptWithGemini } from './services/geminiService';
import SettingsPanel from './components/SettingsPanel';
import ImageGallery from './components/ImageGallery';
import StoryMode from './components/StoryMode';

type AppMode = 'classic' | 'story';

const App: React.FC = () => {
  // Mode State
  const [mode, setMode] = useState<AppMode>('classic');
  const [resetKey, setResetKey] = useState(0); // To force remount of StoryMode

  // Classic Mode State
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<{text: string, type: 'mock' | 'cloud'} | null>(null);
  const [results, setResults] = useState<GeneratedImage[]>([]);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);

  // Settings State
  const [settings, setSettings] = useState<GenerationSettings>({
    aspect: '9:16',
    styleMode: 'realistic',
    steps: 28,
    guidance: 8.5,
    count: 1,
    seed: null,
    backendUrl: "http://localhost:8000/generate"
  });

  useEffect(() => {
    // Check if API key is available for Magic Prompt and Story Mode
    setHasApiKey(!!process.env.API_KEY);
  }, []);

  const handleMagicPrompt = async () => {
    if (!prompt.trim()) return;
    setIsEnhancing(true);
    try {
        const enhanced = await enhancePromptWithGemini(prompt);
        setPrompt(enhanced);
    } catch (e) {
        // Silently fail
    } finally {
        setIsEnhancing(false);
    }
  };

  const handleModeSwitch = (newMode: AppMode) => {
      if (newMode === mode && newMode === 'story') {
          // Force restart if already in story mode
          setResetKey(prev => prev + 1);
      } else {
          setMode(newMode);
      }
  };

  const handleGenerateImage = async () => {
    if (!prompt.trim()) return;
    
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    setResults([]); 

    try {
      const masterPrompt = buildMasterPrompt(prompt, settings.styleMode, settings.aspect);

      const payload: GenRequest = {
        prompt: masterPrompt,
        negative_prompt: DEFAULT_NEGATIVE_PROMPT,
        aspect: settings.aspect,
        steps: settings.steps,
        guidance: settings.guidance,
        count: settings.count,
        seed: settings.seed,
        model_id: "auto"
      };

      const response = await generateImages(payload, settings.backendUrl);
      
      if (response.status === 'ok' && response.results) {
        setResults(response.results);
        
        if (response.message) {
            if (response.message.includes("Gemini Cloud")) {
                setInfoMessage({ text: "✨ Using Gemini Cloud (Local Backend Offline)", type: 'cloud' });
            } else if (response.message.includes("Mock")) {
                setInfoMessage({ text: "⚠️ Preview Mode (Server Unreachable)", type: 'mock' });
            }
        }
      } else {
        throw new Error(response.message || "Unknown error from server");
      }

    } catch (err: any) {
      console.error("App Generate Error:", err);
      setError(err.message || "Failed to generate image.");
    } finally {
      setLoading(false);
    }
  };

  // If in Story Mode, render that component entirely
  if (mode === 'story') {
    return <StoryMode key={resetKey} onBack={() => setMode('classic')} />;
  }

  return (
    <div className="flex h-screen bg-gray-950 text-gray-100 overflow-hidden font-sans">
      
      {/* Sidebar - Settings */}
      <aside className="w-80 border-r border-gray-800 bg-gray-900 flex-shrink-0 flex flex-col z-20">
        <div className="p-6 pb-4 border-b border-gray-800">
           <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Terminal size={18} className="text-white" />
              </div>
              <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                eMage
              </h1>
           </div>

           {/* Mode Switcher */}
           <div className="flex bg-gray-800 p-1 rounded-lg mb-4">
              <button 
                onClick={() => handleModeSwitch('classic')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded text-xs font-bold transition-all ${mode === 'classic' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}
              >
                 <Wand2 size={14} /> Classic
              </button>
              <button 
                 onClick={() => handleModeSwitch('story')}
                 className={`flex-1 flex items-center justify-center gap-2 py-2 rounded text-xs font-bold transition-all ${(mode as AppMode) === 'story' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}
              >
                 <Film size={14} /> Story Mode
              </button>
           </div>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar">
            <SettingsPanel 
              settings={settings} 
              onChange={setSettings} 
              loading={loading}
            />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-gray-950">
        
        {/* Top Bar - Prompt Input */}
        <div className="p-6 pb-2 z-10 max-w-4xl mx-auto w-full">
            <div className="relative">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe your imagination... (e.g., A cyberpunk prince aiming an arrow)"
                    className="w-full h-32 bg-gray-800/50 border border-gray-700 rounded-2xl p-4 text-base focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none transition-all placeholder:text-gray-600 shadow-inner"
                    disabled={loading}
                />
                
                {hasApiKey && (
                <button
                    onClick={handleMagicPrompt}
                    disabled={loading || isEnhancing || !prompt.trim()}
                    className="absolute bottom-4 right-4 text-xs flex items-center gap-1 px-3 py-1.5 rounded-full bg-gray-700 hover:bg-gray-600 text-indigo-300 disabled:opacity-50 transition-colors"
                >
                    <Wand2 size={12} className={isEnhancing ? "animate-spin" : ""} />
                    {isEnhancing ? "Enhancing..." : "Magic Prompt"}
                </button>
                )}
            </div>

            <div className="mt-4 flex justify-end">
                <button
                    onClick={handleGenerateImage}
                    disabled={loading || !prompt.trim()}
                    className={`
                        relative px-8 py-3 rounded-xl font-bold text-white shadow-lg transition-all flex items-center gap-2
                        ${loading 
                            ? 'bg-gray-700 cursor-not-allowed opacity-70' 
                            : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 hover:scale-[1.02] shadow-indigo-900/50'}
                    `}
                >
                    {loading ? (
                        <>
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Generating...
                        </>
                    ) : (
                        <>
                            <Settings size={18} />
                            Generate
                        </>
                    )}
                </button>
            </div>
        </div>

        {/* Results Area */}
        <div className="flex-1 overflow-y-auto p-6 pt-2 w-full max-w-6xl mx-auto custom-scrollbar">
            
            {error && (
                <div className="mb-6 p-4 rounded-lg bg-red-900/20 border border-red-800/50 text-red-200 flex items-center gap-3">
                    <AlertCircle size={20} />
                    <span>{error}</span>
                </div>
            )}

            {infoMessage && (
                <div className={`mb-6 p-4 rounded-lg border flex items-center gap-3 ${
                    infoMessage.type === 'cloud' 
                    ? 'bg-amber-900/20 border-amber-700/50 text-amber-200' 
                    : 'bg-indigo-900/20 border-indigo-800/50 text-indigo-200'
                }`}>
                    {infoMessage.type === 'cloud' ? <CloudLightning size={20} /> : <ServerOff size={20} />}
                    <span>{infoMessage.text}</span>
                </div>
            )}

            <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
            {results.length > 0 && <span>Generated Results ({results.length})</span>}
            </div>
            
            <ImageGallery images={results} onSelect={() => {}} />
            
            <div className="h-10" /> {/* Spacer */}
        </div>
      </main>
    </div>
  );
};

export default App;