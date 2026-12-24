import React from 'react';
import { VoiceVideoBooth } from '../components/studio/VoiceVideoBooth';
import { PromptGenerator } from '../components/studio/PromptGenerator';
import { AgreementSlider } from '../components/studio/AgreementSlider';
import { useStudio } from '../context/StudioContext';
import type { StudioToolId } from '../types/studio';

interface StudioPageProps {
  activeTool: StudioToolId;
  onSelectTool: (tool: StudioToolId) => void;
  onOpenJar: () => void;
}

const TOOL_TABS: { id: Exclude<StudioToolId, 'jar'>; label: string; note: string }[] = [
  {
    id: 'stance',
    label: '01. Agreement Slider',
    note: 'Place your stance from 0 to 100 and share why to unlock how the community leans.',
  },
  {
    id: 'booth',
    label: '02. Voice & Video Booth',
    note: "Record a quick 30 to 60 second audio or video response to this month's prompt.",
  },
  {
    id: 'prompts',
    label: '03. Prompt Bank',
    note: 'Flip cards by mood for inspiration, save favorites, or send a prompt into another studio tool.',
  },
];

export function StudioPage({ activeTool, onSelectTool, onOpenJar }: StudioPageProps) {
  const { setHandoff } = useStudio();

  const resolvedTool: Exclude<StudioToolId, 'jar'> =
    activeTool === 'jar' ? 'stance' : activeTool;

  const currentTab = TOOL_TABS.find((t) => t.id === resolvedTool) ?? TOOL_TABS[0];

  const handleSendToTool = (target: StudioToolId, text: string) => {
    setHandoff({ targetTool: target, text, sourceLabel: 'Prompt Bank' });
    if (target === 'jar') {
      onOpenJar();
      return;
    }
    onSelectTool(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="max-w-[1200px] mx-auto px-6 pt-10 pb-10">
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#cf302b] leading-tight">
          {currentTab.label.replace(/^\d+\.\s*/, '')}
        </h1>
        <p className="text-sm sm:text-base text-[#172444] mt-2.5 mb-0 max-w-xl mx-auto">
          {currentTab.note}
        </p>
      </div>

      {/* Bold Unclassroom Tool Switcher */}
      <div
        role="tablist"
        aria-label="Interactive studio tools"
        className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-12"
      >
        {TOOL_TABS.map((tab) => {
          const active = resolvedTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTool(tab.id)}
              className={`w-full px-4 py-3 text-sm font-semibold rounded-[10px] transition-colors ease-in-out cursor-pointer whitespace-nowrap text-center ${
                active
                  ? 'bg-[#cf302b] text-[#ffcc33] shadow-sm'
                  : 'bg-[#00165f] text-[#fffff0] hover:bg-[#cf302b] hover:text-[#ffcc33]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {resolvedTool === 'stance' && <AgreementSlider />}
      {resolvedTool === 'booth' && <VoiceVideoBooth />}
      {resolvedTool === 'prompts' && <PromptGenerator onSendToTool={handleSendToTool} />}
    </main>
  );
}
