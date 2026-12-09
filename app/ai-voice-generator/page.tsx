import React from 'react';
import AiVoiceGeneratorTool from '@/components/tools/AiVoiceGeneratorTool';
import AllToolsSEO from '../components/AllToolsSEO';

export const metadata = {
  title: 'AI Voice Generator - Free AI Voice Generator in 32 Languages | AllToolsPK',
  description:
    'Free AI Voice Generator in 32 Languages. Create full movie voice, YouTube voiceover, Hero, Girl, Bhoot voice. 100% Free, No Login, Download MP3, Upload Video.',
  alternates: {
    canonical: 'https://alltoolspk.com/ai-voice-generator',
  },
  robots: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
  },
};

export default function Page() {
  return (
    <>
      <AiVoiceGeneratorTool />
      <AllToolsSEO
        toolName="AI Voice Generator"
        slug="/ai-voice-generator"
        keyword="Free AI Voice Generator in 32 Languages"
        desc="Create full movie voices, YouTube voiceovers, Hero, Girl, Bhoot, and Narrator characters in 32 languages with MP3 export and synchronized video preview."
      />
    </>
  );
}
