import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Square, Sparkles, Loader2, Volume2, Settings2, RotateCcw } from 'lucide-react';
import { generateSpeech } from '../services/geminiService';
import { decodeBase64, decodeAudioData } from '../utils/audioUtils';
import { DEFAULT_STORY, DEFAULT_VOICE, VOICES } from '../constants';
import { VoiceName } from '../types';

export const TextToSpeech: React.FC = () => {
  const [text, setText] = useState<string>(DEFAULT_STORY);
  const [voice, setVoice] = useState<VoiceName>(DEFAULT_VOICE);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  // Audio refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const startTimeRef = useRef<number>(0);
  const pauseTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number>(0);

  // Initialize Audio Context lazily (browsers block autoplay without gesture)
  const getAudioContext = () => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
    }
    return audioContextRef.current;
  };

  const handleGenerate = async () => {
    if (!text.trim()) return;

    // Stop any current playback
    handleStop();
    
    setIsLoading(true);
    setError(null);

    try {
      const base64Audio = await generateSpeech(text, voice);
      const ctx = getAudioContext();
      
      // Decode the raw PCM
      const rawBytes = decodeBase64(base64Audio);
      const buffer = await decodeAudioData(rawBytes, ctx, 24000, 1);
      
      audioBufferRef.current = buffer;
      setAudioDuration(buffer.duration);
      
      // Auto-play after generation
      handlePlay();
    } catch (err: any) {
      setError(err.message || "Failed to generate speech. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateProgress = () => {
    if (!audioContextRef.current || !startTimeRef.current) return;
    
    const elapsed = audioContextRef.current.currentTime - startTimeRef.current + pauseTimeRef.current;
    
    if (elapsed >= audioDuration) {
      handleStop();
    } else {
      setCurrentTime(elapsed);
      animationFrameRef.current = requestAnimationFrame(updateProgress);
    }
  };

  const handlePlay = async () => {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (!audioBufferRef.current) return;

    // If already playing, do nothing
    if (isPlaying) return;

    const source = ctx.createBufferSource();
    source.buffer = audioBufferRef.current;
    source.connect(ctx.destination);
    
    // Calculate start time
    // If we are resuming, we start from pauseTimeRef.current offset into the buffer
    source.start(0, pauseTimeRef.current);
    
    // Record when we started playing relative to the AudioContext's timeline
    startTimeRef.current = ctx.currentTime;
    
    sourceNodeRef.current = source;
    setIsPlaying(true);
    
    // Start progress loop
    cancelAnimationFrame(animationFrameRef.current);
    updateProgress();

    source.onended = () => {
        // This fires when playback reaches the end of the buffer normally
        // We handle stopping via the animation frame loop mostly, but this is a safety net
        // However, onended also fires on stop(), so we need to be careful not to create loops or double state updates
    };
  };

  const handlePause = () => {
    if (!sourceNodeRef.current || !audioContextRef.current || !isPlaying) return;

    sourceNodeRef.current.stop();
    sourceNodeRef.current = null;
    
    // Calculate where we left off
    const elapsed = audioContextRef.current.currentTime - startTimeRef.current;
    pauseTimeRef.current += elapsed;
    
    setIsPlaying(false);
    cancelAnimationFrame(animationFrameRef.current);
  };

  const handleStop = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {
        // Ignore errors if already stopped
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
    pauseTimeRef.current = 0;
    setCurrentTime(0);
    cancelAnimationFrame(animationFrameRef.current);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sourceNodeRef.current) {
        try { sourceNodeRef.current.stop(); } catch (e) {}
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const progressPercentage = audioDuration > 0 ? (currentTime / audioDuration) * 100 : 0;

  return (
    <div className="flex flex-col h-full max-w-5xl mx-auto p-4 md:p-8 space-y-6">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
            <Sparkles className="w-8 h-8 text-indigo-600" />
            Storytime TTS
          </h1>
          <p className="text-gray-500 mt-1">Transform your stories into magical audio with Gemini.</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 h-full">
        {/* Input Section */}
        <div className="flex-1 flex flex-col space-y-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Settings2 className="w-4 h-4" />
              Story Script
            </label>
            <button 
              onClick={() => setText(DEFAULT_STORY)}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset Default
            </button>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="flex-1 w-full p-4 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none text-base leading-relaxed text-gray-700 font-normal outline-none"
            placeholder="Once upon a time..."
            spellCheck={false}
          />
        </div>

        {/* Controls Section */}
        <div className="lg:w-96 flex flex-col space-y-6">
          
          {/* Voice Settings Card */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
             <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Volume2 className="w-4 h-4" />
              Voice Selection
            </label>
            <div className="space-y-2">
              {VOICES.map((v) => (
                <button
                  key={v.name}
                  onClick={() => setVoice(v.name)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                    voice === v.name
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-600'
                  }`}
                >
                  <span className="font-medium">{v.name}</span>
                  <span className="text-xs opacity-75">{v.description}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Action Card */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col space-y-6">
             <button
              onClick={handleGenerate}
              disabled={isLoading || !text.trim()}
              className={`w-full py-4 rounded-xl text-white font-semibold shadow-md transition-all flex items-center justify-center gap-2 ${
                isLoading || !text.trim()
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-lg active:scale-[0.98]'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating Audio...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate Audio
                </>
              )}
            </button>

            {error && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                {error}
              </div>
            )}

            {/* Playback Controls */}
            <div className={`space-y-4 transition-opacity duration-300 ${audioBufferRef.current ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
              
              {/* Progress Bar */}
              <div className="space-y-1">
                 <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                   <div 
                      className="h-full bg-indigo-500 transition-all duration-100 ease-linear rounded-full"
                      style={{ width: `${progressPercentage}%` }}
                   />
                 </div>
                 <div className="flex justify-between text-xs text-gray-400 font-medium">
                   <span>{currentTime.toFixed(1)}s</span>
                   <span>{audioDuration.toFixed(1)}s</span>
                 </div>
              </div>

              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={handleStop}
                  className="p-3 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                  title="Stop"
                >
                  <Square className="w-5 h-5 fill-current" />
                </button>
                
                <button
                  onClick={isPlaying ? handlePause : handlePlay}
                  className="p-4 bg-gray-900 text-white rounded-full hover:scale-105 active:scale-95 transition-all shadow-lg hover:shadow-xl"
                  title={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? (
                    <Pause className="w-8 h-8 fill-current" />
                  ) : (
                    <Play className="w-8 h-8 fill-current ml-1" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};