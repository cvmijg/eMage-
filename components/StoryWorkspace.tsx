import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '../types';
import { StoryEngine } from '../services/geminiService';
import { Send, Bot, User, RefreshCcw, ArrowRightCircle, CheckCircle2, AlertTriangle, Layers, UserCircle2 } from 'lucide-react';

interface StoryWorkspaceProps {
    onUsePrompt: (prompt: string) => void;
}

interface EngineResponse {
    step?: string;
    message?: string;
    options?: string[];
    characters?: Array<{
        name: string;
        role: string;
        appearance_hint: string;
    }>;
    scenes?: Array<{
        scene_no: number;
        description: string;
        characters: string[];
    }>;
    image_prompts?: string[];
    error?: string;
}

const StoryWorkspace: React.FC<StoryWorkspaceProps> = ({ onUsePrompt }) => {
    const [engine] = useState(() => new StoryEngine());
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Initial Setup
    useEffect(() => {
        if (engine.isConfigured() && messages.length === 0) {
            initSession();
        }
    }, []);

    const initSession = async () => {
        setLoading(true);
        try {
            const welcomeMsg = await engine.startSession();
            setMessages([{ role: 'model', text: welcomeMsg, timestamp: Date.now() }]);
        } catch (e) {
            setMessages([{ role: 'model', text: JSON.stringify({ message: "⚠️ API Key not found. Please check your environment variables.", error: true }), timestamp: Date.now() }]);
        } finally {
            setLoading(false);
        }
    };

    const handleSend = async (textToSend: string = input) => {
        if (!textToSend.trim() || loading) return;

        const userMsg: ChatMessage = { role: 'user', text: textToSend, timestamp: Date.now() };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            const responseText = await engine.sendMessage(textToSend);
            const modelMsg: ChatMessage = { role: 'model', text: responseText, timestamp: Date.now() };
            setMessages(prev => [...prev, modelMsg]);
        } catch (err: any) {
            setMessages(prev => [...prev, { role: 'model', text: JSON.stringify({ message: `Error: ${err.message}`, error: true }), timestamp: Date.now() }]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Auto-scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const renderJSONContent = (data: EngineResponse) => {
        return (
            <div className="space-y-4">
                {/* Main Message */}
                {data.message && (
                    <div className="text-gray-200 whitespace-pre-wrap leading-relaxed">
                        {data.message}
                    </div>
                )}

                {/* Error */}
                {data.error && (
                    <div className="p-3 bg-red-900/30 border border-red-800 rounded-lg flex items-center gap-2 text-red-200">
                        <AlertTriangle size={18} />
                        <span>{data.error}</span>
                    </div>
                )}

                {/* Options Buttons (e.g., Realistic vs Mythic) */}
                {data.options && data.options.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                        {data.options.map((opt, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleSend(opt)}
                                disabled={loading}
                                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium text-white transition-colors"
                            >
                                {opt}
                            </button>
                        ))}
                    </div>
                )}

                {/* Characters List */}
                {data.characters && (
                    <div className="space-y-3 mt-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                            <UserCircle2 size={14} /> Extracted Characters
                        </h3>
                        {data.characters.map((char, i) => (
                            <div key={i} className="p-3 bg-black/20 rounded-lg border border-gray-700/50">
                                <div className="flex justify-between items-start mb-1">
                                    <span className="font-bold text-indigo-300">{char.name}</span>
                                    <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">{char.role}</span>
                                </div>
                                <div className="text-sm text-gray-400 italic">"{char.appearance_hint}"</div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Scenes List */}
                {data.scenes && (
                    <div className="space-y-3 mt-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                            <Layers size={14} /> Scenes Breakdown
                        </h3>
                        {data.scenes.map((scene, i) => (
                            <div key={i} className="p-3 bg-black/20 rounded-lg border border-gray-700/50">
                                <div className="text-xs text-indigo-400 font-bold mb-1">Scene {scene.scene_no}</div>
                                <div className="text-sm text-gray-300">{scene.description}</div>
                                <div className="mt-2 text-xs text-gray-500">Characters: {scene.characters.join(", ")}</div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Generated Prompts */}
                {data.image_prompts && (
                    <div className="space-y-3 mt-4">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">Generated Prompts</h3>
                        {data.image_prompts.map((prompt, i) => (
                            <div key={i} className="p-3 bg-gray-800 rounded-lg border border-gray-700 flex gap-3 items-start group">
                                <div className="flex-1 text-sm text-gray-300">{prompt}</div>
                                <button 
                                    onClick={() => onUsePrompt(prompt)}
                                    className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded text-xs font-bold text-white shadow-lg transition-all whitespace-nowrap"
                                >
                                    <ArrowRightCircle size={14} /> Use
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full bg-gray-950">
            {/* Header */}
            <div className="p-4 border-b border-gray-800 bg-gray-900 flex items-center justify-between">
                <div className="flex items-center gap-2 text-indigo-400">
                    <Bot size={18} />
                    <span className="font-bold">Story Engine</span>
                </div>
                <button 
                    onClick={initSession}
                    title="Reset Session"
                    className="p-2 text-gray-500 hover:text-white transition-colors"
                >
                    <RefreshCcw size={16} />
                </button>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
                {messages.map((msg, i) => {
                    let parsedData: EngineResponse | null = null;
                    if (msg.role === 'model') {
                        try {
                            parsedData = JSON.parse(msg.text);
                        } catch (e) {
                            // Fallback for non-JSON text (though system is strict now)
                            parsedData = { message: msg.text };
                        }
                    }

                    return (
                        <div key={i} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {msg.role === 'model' && (
                                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0 mt-1 shadow-lg shadow-indigo-900/50">
                                    <Bot size={16} className="text-white" />
                                </div>
                            )}
                            
                            <div className={`max-w-[85%] rounded-2xl p-4 shadow-xl ${
                                msg.role === 'user' 
                                ? 'bg-gray-800 text-gray-100 rounded-tr-none' 
                                : 'bg-gray-900 border border-gray-800 text-gray-300 rounded-tl-none'
                            }`}>
                                {msg.role === 'user' ? (
                                    <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</div>
                                ) : (
                                    parsedData ? renderJSONContent(parsedData) : <div className="text-red-400">Error parsing response</div>
                                )}
                            </div>

                            {msg.role === 'user' && (
                                 <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0 mt-1">
                                    <User size={16} className="text-gray-400" />
                                </div>
                            )}
                        </div>
                    );
                })}
                
                {loading && (
                    <div className="flex gap-4">
                         <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0">
                            <Bot size={16} className="text-white" />
                        </div>
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl rounded-tl-none p-4 flex items-center gap-2">
                            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-gray-900 border-t border-gray-800">
                <div className="max-w-4xl mx-auto relative">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Paste story or reply..."
                        className="w-full bg-gray-800 text-white rounded-xl pl-4 pr-12 py-3 max-h-40 min-h-[50px] focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none custom-scrollbar shadow-inner text-sm"
                        disabled={loading}
                    />
                    <button
                        onClick={() => handleSend()}
                        disabled={!input.trim() || loading}
                        className="absolute right-2 bottom-2 p-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors shadow-lg"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StoryWorkspace;
