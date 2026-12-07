import { useEffect, useState } from 'react';
import { BorderBeam } from 'border-beam';

export default function AiResponseBeam() {
  const [isSpeaking, setIsSpeaking] = useState(() => (
    document.getElementById('call')?.dataset.phase === 'speaking'
  ));
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const updateDialogueState = (event) => setIsSpeaking(event.detail?.phase === 'speaking');
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => setReducedMotion(motionPreference.matches);

    updateMotionPreference();
    motionPreference.addEventListener('change', updateMotionPreference);
    window.addEventListener('dialogue:state', updateDialogueState);
    return () => {
      motionPreference.removeEventListener('change', updateMotionPreference);
      window.removeEventListener('dialogue:state', updateDialogueState);
    };
  }, []);

  return (
    <BorderBeam
      className="ai-response-beam"
      size="md"
      colorVariant="ocean"
      theme="dark"
      strength={0.72}
      glowSize={0.85}
      duration={4.2}
      borderRadius={0}
      active={isSpeaking && !reducedMotion}
      aria-hidden="true"
    >
      <div className="ai-response-beam-surface" />
    </BorderBeam>
  );
}
