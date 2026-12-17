const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));

// Acoustic phrasing, not word/sentiment recognition. The motion layer sees
// sustained dynamics and speaking turns, never individual waveform peaks.
export function createAudioInterpretation() {
  let envelope=0, baseline=0, brightness=0, warmth=0, texture=0;
  let activity=0, voicedFor=0, quietFor=10, phase='Quiet';
  let turnDuration=0, pausePending=false, acknowledgment=0;
  const output=[0,0,0,0,0,0], velocity=[0,0,0,0,0,0];
  return {
    sample(input,dt,kind='music',gain=1) {
      dt=Math.max(0,Math.min(.05,dt));
      const energy=clamp(input[0]||0);
      const follow=(current,target,tau)=>current+(target-current)*(1-Math.exp(-dt/tau));
      envelope=follow(envelope,energy,energy > envelope ? .22 : .5);
      baseline=follow(baseline,energy,1.8);
      const audible=energy>.055;
      quietFor=audible?0:quietFor+dt;
      voicedFor=audible?voicedFor+dt:quietFor>.28?0:voicedFor;
      if(kind==='voice' && audible) {
        turnDuration+=dt;
        if(turnDuration>.65)pausePending=true;
      }
      if(kind==='voice' && quietFor>.35 && pausePending) {
        acknowledgment=.6;pausePending=false;turnDuration=0;
      }
      acknowledgment*=Math.exp(-dt/1.1);
      activity=follow(activity,voicedFor>.12?1:quietFor>.22?0:activity,.4);
      warmth=follow(warmth,clamp(input[1]||0),.9);
      texture=follow(texture,clamp(input[2]||0),.85);
      brightness=follow(brightness,clamp(input[5]||0),1.2);
      const rising=clamp((envelope-baseline)*1.6);
      const falling=clamp((baseline-envelope)*1.5);
      let target;
      if(kind==='voice') {
        phase=quietFor>.35?(acknowledgment>.15?'Acknowledging pause':'Speech pause'):
          activity>.35&&voicedFor>.5?'Following speech':'Attending';
        // Speaking turns open the posture; quiet pauses let it soften. There
        // is no per-syllable kick, beat detector or light flash.
        target=[activity*.38+envelope*.12,warmth*.2,activity*.25,brightness*.1,
          acknowledgment*.25,brightness*.35];
      } else {
        phase=quietFor>1?'Quiet':rising>.12?'Building':falling>.1?'Settling':'Flowing';
        // A rolling baseline distinguishes a crescendo from a piano note's
        // attack. Sustained tone color changes flow over roughly a second.
        target=[envelope*.65,warmth*.45,texture*.4,brightness*.18,rising*.3,brightness*.5];
      }
      for(let i=0;i<6;i++) {
        const desired=clamp(target[i]*gain);
        const acceleration=clamp((desired-output[i])*9-velocity[i]*6,-.8,.8);
        velocity[i]=clamp(velocity[i]+acceleration*dt,-.3,.3);
        output[i]=clamp(output[i]+velocity[i]*dt);
      }
      return [...output];
    },
    getState(){return phase;},
    reset(){envelope=0;baseline=0;brightness=0;warmth=0;texture=0;activity=0;voicedFor=0;quietFor=10;turnDuration=0;pausePending=false;acknowledgment=0;phase='Quiet';output.fill(0);velocity.fill(0);},
  };
}
