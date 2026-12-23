import React from 'react';
import { PromptGenerator } from '../components/studio/PromptGenerator';
import { useStudio } from '../context/StudioContext';
import type { AppRoute, StudioToolId } from '../types/studio';

interface PromptsPageProps {
  onNavigate: (route: AppRoute, tool?: StudioToolId) => void;
  onOpenJar: () => void;
}

export function PromptsPage({ onNavigate, onOpenJar }: PromptsPageProps) {
  const { setHandoff } = useStudio();

  const handleSendToTool = (target: StudioToolId, text: string) => {
    setHandoff({ targetTool: target, text, sourceLabel: 'Prompt Bank' });
    if (target === 'jar') {
      onOpenJar();
      return;
    }
    onNavigate('studio', target);
  };

  return (
    <main className="max-w-[1200px] mx-auto px-6 pt-10 pb-10">
      <div className="mb-10 pb-8 border-b-2 border-[#141414]/15 text-center">
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#cf302b] leading-tight max-w-3xl mx-auto">
          Small cards for starting a sharper note.
        </h1>
        <p className="text-base text-[#172444] mt-3 max-w-2xl mx-auto leading-relaxed">
          Filter by mood, flip any card for a follow-up question, bookmark favorites locally in your browser, or pass a prompt straight into the Question Jar, Voice &amp; Video Booth, or Agreement Slider.
        </p>
      </div>

      <PromptGenerator onSendToTool={handleSendToTool} />
    </main>
  );
}
