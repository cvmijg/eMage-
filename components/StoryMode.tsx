import React, { useState, useEffect } from 'react';
import { Download, RefreshCw, ChevronRight, Wand2, ArrowLeft, Image as ImageIcon, Save, Edit2, Check, Video, Layout, Files } from 'lucide-react';
import { StoryCharacter, StoryScene, StyleMode, StoryWorkflowState, GeneratedImage } from '../types';
import { analyzeStoryForWorkflow } from '../services/geminiService';
import { generateImages } from '../services/api';
import { buildMasterPrompt, DEFAULT_NEGATIVE_PROMPT } from '../utils/promptBuilder';

interface StoryModeProps {
    onBack: () => void;
}

const StoryMode: React.FC<StoryModeProps> = ({ onBack }) => {
    const [state, setState] = useState<StoryWorkflowState>({
        stage: 'input',
        rawStory: '',
        styleMode: 'realistic',
        characters: [],
        scenes: []
    });

    const [loading, setLoading] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [editingCharId, setEditingCharId] = useState<string | null>(null);
    const [downloading, setDownloading] = useState(false);

    // --- Actions ---

    const handleAnalyze = async () => {
        if (!state.rawStory.trim()) return;
        setAnalyzing(true);
        try {
            const result = await analyzeStoryForWorkflow(state.rawStory, state.styleMode);
            
            // Prepare characters with loading=true for immediate feedback
            const charsWithLoading = result.characters.map(c => ({
                ...c,
                loading: true
            }));

            // Build initial full prompts for scenes
            const scenesWithPrompts = result.scenes.map(scene => ({
                ...scene,
                full_prompt: constructScenePrompt(scene.base_prompt, result.characters, state.styleMode)
            }));

            setState(prev => ({
                ...prev,
                stage: 'characters',
                characters: charsWithLoading,
                scenes: scenesWithPrompts
            }));

            // Start background generation using the original result characters (clean)
            // But we update the state that already has them.
            generatePreviewsSequence(result.characters, state.styleMode);

        } catch (e: any) {
            console.error("Analysis failed", e);
            alert(`Analysis failed: ${e.message}. Please try again.`);
        } finally {
            setAnalyzing(false);
        }
    };

    const generatePreviewsSequence = async (chars: StoryCharacter[], style: StyleMode) => {
        // Process sequentially to manage load, or parallel if desired. 
        // Sequential is safer for mixed local/cloud environments.
        for (const char of chars) {
            try {
                const prompt = buildMasterPrompt(
                    `Close up portrait of ${char.name}, ${char.description}`,
                    style,
                    '1:1',
                    '85mm portrait lens'
                );

                const res = await generateImages({
                    prompt,
                    negative_prompt: DEFAULT_NEGATIVE_PROMPT,
                    aspect: '1:1',
                    steps: 20,
                    guidance: 7,
                    count: 1
                }, "http://localhost:8000/generate"); // Default to standard local backend port

                if (res.results && res.results.length > 0) {
                     setState(prev => ({
                        ...prev,
                        characters: prev.characters.map(c => c.id === char.id ? { ...c, previewImage: res.results[0].data_url, loading: false } : c)
                    }));
                } else {
                     throw new Error("No results");
                }
            } catch (e) {
                console.error(`Failed to gen preview for ${char.name}`, e);
                setState(prev => ({
                    ...prev,
                    characters: prev.characters.map(c => c.id === char.id ? { ...c, loading: false } : c)
                }));
            }
        }
    };

    const constructScenePrompt = (baseAction: string, chars: StoryCharacter[], style: StyleMode): string => {
        let charContext = chars.map(c => `${c.name} is ${c.description}`).join('. ');
        
        return buildMasterPrompt(
            `${baseAction}. Characters details: ${charContext}`,
            style,
            '16:9'
        );
    };

    const updateScenePrompts = () => {
        const updatedScenes = state.scenes.map(scene => ({
            ...scene,
            full_prompt: constructScenePrompt(scene.base_prompt, state.characters, state.styleMode)
        }));
        setState(prev => ({ ...prev, scenes: updatedScenes }));
    };

    // Watch for character changes to update scenes
    useEffect(() => {
        if (state.stage !== 'input') {
            updateScenePrompts();
        }
    }, [state.characters]);


    // Manual regeneration trigger
    const regenerateSinglePreview = (char: StoryCharacter) => {
        setState(prev => ({
            ...prev,
            characters: prev.characters.map(c => c.id === char.id ? { ...c, loading: true } : c)
        }));
        generatePreviewsSequence([char], state.styleMode);
    };

    const generateSceneImages = async (sceneId: number) => {
        const scene = state.scenes.find(s => s.id === sceneId);
        if (!scene) return;

        setState(prev => ({
            ...prev,
            scenes: prev.scenes.map(s => s.id === sceneId ? { ...s, loading: true } : s)
        }));

        try {
            const res = await generateImages({
                prompt: scene.full_prompt,
                negative_prompt: DEFAULT_NEGATIVE_PROMPT,
                aspect: '16:9',
                steps: 25,
                guidance: 8,
                count: 4 
            }, "http://localhost:8000/generate");

            if (res.results) {
                setState(prev => ({
                    ...prev,
                    scenes: prev.scenes.map(s => s.id === sceneId ? { ...s, images: res.results, loading: false } : s)
                }));
            }
        } catch (e) {
            console.error(`Failed to gen scene ${sceneId}`, e);
            setState(prev => ({
                ...prev,
                scenes: prev.scenes.map(s => s.id === sceneId ? { ...s, loading: false } : s)
            }));
        }
    };

    const handleDownloadImage = (dataUrl: string, name: string) => {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleDownloadAll = () => {
        setDownloading(true);
        let globalIndex = 1;
        let totalDelay = 0;

        // Collect all images first to ensure we have them
        state.scenes.forEach((scene) => {
            scene.images.forEach((img) => {
                const filename = `eMage-${globalIndex}.png`;
                const delay = globalIndex * 400; // 400ms delay to prevent browser throttling
                totalDelay = delay;

                setTimeout(() => {
                    handleDownloadImage(img.data_url, filename);
                }, delay);
                
                globalIndex++;
            });
        });

        setTimeout(() => setDownloading(false), totalDelay + 500);
    };

    const updateCharacter = (id: string, newDesc: string) => {
        setState(prev => ({
            ...prev,
            characters: prev.characters.map(c => c.id === id ? { ...c, description: newDesc } : c)
        }));
    };

    // --- Renderers ---

    if (state.stage === 'input') {
        return (
            <div className="flex flex-col h-full max-w-3xl mx-auto p-8 animate-in fade-in zoom-in duration-300">
                <button 
                    onClick={onBack}
                    className="self-start text-gray-500 hover:text-indigo-400 flex items-center gap-2 mb-4 transition-colors"
                >
                    <ArrowLeft size={18} /> <span className="text-sm font-semibold">Back to Classic</span>
                </button>

                <div className="mb-8 text-center">
                    <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400 mb-2">
                        Story to eMage
                    </h1>
                    <p className="text-gray-400">Transform Hindi stories into cinematic visual storyboards.</p>
                </div>

                <div className="space-y-6 flex-1">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-300">Paste your Story (Hindi/English)</label>
                        <textarea 
                            value={state.rawStory}
                            onChange={e => setState(s => ({...s, rawStory: e.target.value}))}
                            placeholder="Ek samay ki baat hai..."
                            className="w-full h-64 bg-gray-800 border border-gray-700 rounded-xl p-4 text-gray-100 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        {(['realistic', 'mythic'] as StyleMode[]).map(mode => (
                            <button
                                key={mode}
                                onClick={() => setState(s => ({...s, styleMode: mode}))}
                                className={`p-6 rounded-xl border transition-all flex flex-col items-center gap-3
                                    ${state.styleMode === mode 
                                    ? 'bg-indigo-900/30 border-indigo-500 ring-1 ring-indigo-500' 
                                    : 'bg-gray-800 border-gray-700 hover:bg-gray-750'}
                                `}
                            >
                                <span className="capitalize font-bold text-lg text-white">{mode}</span>
                                <span className="text-xs text-gray-400 text-center">
                                    {mode === 'realistic' ? 'Cinematic lighting, 8k, photorealistic' : 'Divine aura, glowing, ancient epic art'}
                                </span>
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={handleAnalyze}
                        disabled={analyzing || !state.rawStory}
                        className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl font-bold text-white shadow-lg hover:scale-[1.01] transition-transform disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center gap-2"
                    >
                        {analyzing ? (
                            <>
                                <RefreshCw className="animate-spin" /> Analyzing Story...
                            </>
                        ) : (
                            <>
                                <Wand2 /> Analyze & Detect Characters
                            </>
                        )}
                    </button>
                </div>
            </div>
        );
    }

    if (state.stage === 'characters') {
        return (
            <div className="flex flex-col h-full bg-gray-950">
                <div className="p-4 border-b border-gray-800 flex items-center justify-between bg-gray-900 sticky top-0 z-20">
                    <button onClick={() => setState(s => ({...s, stage: 'input'}))} className="text-gray-400 hover:text-white flex items-center gap-1">
                        <ArrowLeft size={16}/> Back
                    </button>
                    <h2 className="font-bold text-lg">Character Workshop</h2>
                    <button 
                        onClick={() => setState(s => ({...s, stage: 'scenes'}))}
                        className="px-6 py-2 bg-indigo-600 rounded-full text-white font-medium hover:bg-indigo-500 transition-colors flex items-center gap-2"
                    >
                        Next: Scene Board <ChevronRight size={16} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-6xl mx-auto">
                        {state.characters.map(char => (
                            <div key={char.id} className="bg-gray-800/50 border border-gray-700 rounded-xl p-4 flex gap-4 hover:border-gray-600 transition-colors">
                                <div className="w-32 h-32 flex-shrink-0 bg-gray-900 rounded-lg overflow-hidden relative border border-gray-700">
                                    {char.previewImage ? (
                                        <img src={char.previewImage} alt={char.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-600">
                                            {char.loading ? <RefreshCw className="animate-spin" /> : <ImageIcon />}
                                        </div>
                                    )}
                                    <button 
                                        className="absolute bottom-1 right-1 p-1.5 bg-black/60 text-white rounded-full hover:bg-indigo-600"
                                        title="Regenerate Preview"
                                        onClick={() => regenerateSinglePreview(char)}
                                    >
                                        <RefreshCw size={12} />
                                    </button>
                                </div>
                                
                                <div className="flex-1 space-y-2">
                                    <div className="flex justify-between items-center">
                                        <h3 className="font-bold text-lg text-indigo-300">{char.name}</h3>
                                        <button 
                                            onClick={() => setEditingCharId(editingCharId === char.id ? null : char.id)}
                                            className="text-gray-400 hover:text-white flex items-center gap-1"
                                            title="Edit Prompt"
                                        >
                                            {editingCharId === char.id ? <Check size={16} className="text-green-400" /> : <Edit2 size={16} />}
                                            <span className="text-xs uppercase font-semibold text-gray-500">
                                                {editingCharId === char.id ? "Done" : "Edit"}
                                            </span>
                                        </button>
                                    </div>

                                    <div className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Visual Prompt</div>
                                    
                                    {editingCharId === char.id ? (
                                        <textarea 
                                            value={char.description}
                                            onChange={(e) => updateCharacter(char.id, e.target.value)}
                                            className="w-full h-24 bg-gray-900 border border-gray-600 rounded p-2 text-sm text-gray-200 focus:border-indigo-500 outline-none"
                                        />
                                    ) : (
                                        <p className="text-sm text-gray-400 leading-relaxed border border-transparent rounded p-1 hover:border-gray-700/50 transition-colors cursor-text" onClick={() => setEditingCharId(char.id)}>
                                            {char.description}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (state.stage === 'scenes') {
        return (
            <div className="flex flex-col h-full bg-gray-950">
                <div className="p-4 border-b border-gray-800 flex items-center justify-between bg-gray-900 sticky top-0 z-20">
                     <button onClick={() => setState(s => ({...s, stage: 'characters'}))} className="text-gray-400 hover:text-white flex items-center gap-1">
                        <ArrowLeft size={16}/> Characters
                    </button>
                    <div className="flex items-center gap-4">
                        <h2 className="font-bold text-lg">Story Board</h2>
                        <div className="flex gap-2">
                            <button 
                                onClick={handleDownloadAll}
                                disabled={downloading || state.scenes.every(s => s.images.length === 0)}
                                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold rounded-lg border border-gray-700 flex items-center gap-2 transition-all disabled:opacity-50"
                            >
                                {downloading ? <RefreshCw className="animate-spin" size={14}/> : <Files size={14}/>}
                                Download All
                            </button>
                            <button 
                                onClick={onBack}
                                className="text-xs text-red-400 hover:text-red-300 border border-red-900/50 bg-red-900/20 px-3 py-1 rounded-full"
                            >
                                Start Over
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                    <div className="max-w-5xl mx-auto space-y-12">
                        {state.scenes.map((scene) => (
                            <div key={scene.id} className="space-y-4 border-b border-gray-800 pb-12 last:border-0">
                                <div className="flex items-start gap-4">
                                    <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-white shrink-0">
                                        {scene.id}
                                    </div>
                                    <div className="flex-1">
                                        <div className="bg-gray-800/40 p-3 rounded-lg border border-gray-700/50 mb-4">
                                            <span className="text-xs text-indigo-400 font-bold uppercase tracking-wider block mb-1">Story Segment</span>
                                            <p className="text-gray-300 italic">{scene.narrative}</p>
                                        </div>

                                        <div className="mb-4">
                                            <div className="flex justify-between items-end mb-2">
                                                <label className="text-xs text-gray-500 font-bold uppercase">Prompt (Auto-updated)</label>
                                                <button 
                                                    onClick={() => generateSceneImages(scene.id)}
                                                    disabled={scene.loading}
                                                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded shadow-lg flex items-center gap-2 transition-all disabled:opacity-50"
                                                >
                                                    {scene.loading ? <RefreshCw className="animate-spin" size={14}/> : <Video size={14}/>}
                                                    {scene.images.length > 0 ? 'Regenerate Scene' : 'Generate Scene'}
                                                </button>
                                            </div>
                                            <textarea 
                                                value={scene.full_prompt}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setState(prev => ({
                                                        ...prev,
                                                        scenes: prev.scenes.map(s => s.id === scene.id ? {...s, full_prompt: val} : s)
                                                    }))
                                                }}
                                                className="w-full h-24 bg-gray-900 border border-gray-700 rounded-lg p-3 text-xs text-gray-400 focus:text-gray-200 focus:border-indigo-500 outline-none"
                                            />
                                        </div>

                                        {/* Image Grid */}
                                        {scene.images.length > 0 && (
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                                {scene.images.map((img, idx) => (
                                                    <div key={idx} className="group relative aspect-video bg-gray-900 rounded-lg overflow-hidden border border-gray-700">
                                                        <img src={img.data_url} className="w-full h-full object-cover" />
                                                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                                            <button 
                                                                onClick={() => handleDownloadImage(img.data_url, `eMage-S${scene.id}-${idx + 1}.png`)}
                                                                className="p-2 bg-white/20 rounded-full text-white hover:bg-indigo-600 backdrop-blur-sm"
                                                                title={`Download eMage-S${scene.id}-${idx + 1}`}
                                                            >
                                                                <Download size={16} />
                                                            </button>
                                                            <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/60 rounded text-[10px] font-mono text-white">
                                                                S{scene.id}-{idx + 1}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    
                    <div className="h-20"/>
                </div>
            </div>
        );
    }

    return null;
};

export default StoryMode;