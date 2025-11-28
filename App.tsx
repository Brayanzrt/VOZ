import React from 'react';
import { TextToSpeech } from './components/TextToSpeech';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 text-gray-900 flex flex-col">
      <main className="flex-grow py-8 px-4">
        <TextToSpeech />
      </main>
      <footer className="text-center py-6 text-gray-400 text-sm">
        <p>Powered by Google Gemini 2.5 Flash TTS</p>
      </footer>
    </div>
  );
};

export default App;