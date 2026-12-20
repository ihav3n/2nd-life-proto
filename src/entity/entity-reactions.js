import { deriveFeelingAppearance } from './emotion-appearance.js';
import { createPlasmaMatter } from './plasma-matter.js';
import { defaultPersonality, temperamentProfiles } from './personality.js';
import { createAudioInterpretation } from './audio-interpretation.js';
import { createEmotionalExpression, emotionalExpressionGLSL, emotionResponseRate } from './emotional-expression.js';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export function createEntityReactions() {
  let touch={x:0,y:0,at:-10000},audioReader=null;
  let options={taps:true,sound:true,sensitivity:1, ...defaultPersonality},last=null;
  let stimulation=0,arousal=0,affinity=0,held=false,heldSince=0,hold=0;
  let x=0,y=0,vx=0,vy=0,count=0,state='Idle';
  let responseGain=1, bodyClock=0, audioPresence=0, rememberedEmotion=null, rememberedLevel=0;
  let emotionColorGain=1, emotionShapeGain=1;
  const levels=[0,0,0,0,0,0];
  const interpretation=createAudioInterpretation();
  const expression=createEmotionalExpression();
  const matter=createPlasmaMatter();
  const configure=(next)=>{
    options={...options,...next};
    if(Object.hasOwn(next,'tapResponse'))options.taps=next.tapResponse;
    if(Object.hasOwn(next,'audioResponse'))options.sound=next.audioResponse;
    if(Object.hasOwn(next,'audioSensitivity'))options.sensitivity=next.audioSensitivity;
    if(!options.taps){held=false;stimulation=0;arousal=0;}
  };
  const sample=(now,settleEmotion=false)=>{
    const elapsed=last===null ? .016 : Math.max(0,(now-last)/1000);
    const dt=Math.min(.05,elapsed);last=now;
    const profile=temperamentProfiles[options.temperament]??temperamentProfiles.playful;
    responseGain+=(options.strength-responseGain)*(1-Math.exp(-elapsed/.15));
    const expressionBlend=1-Math.exp(-elapsed/.15);
    emotionColorGain+=(options.emotionColorStrength-emotionColorGain)*expressionBlend;
    emotionShapeGain+=(options.emotionShapeStrength-emotionShapeGain)*expressionBlend;
    const prior=expression.getExtended(),priorNuance=expression.getNuance();
    const pace=clamp(1+prior[0]*.4-prior[4]*.45-prior[5]*.3-prior[6]*.2-prior[7]*.5+priorNuance[3]*.35-priorNuance[4]*.12-priorNuance[8]*.3,.35,1.5);
    bodyClock+=dt*profile.tempo*pace;
    stimulation*=Math.exp(-elapsed*(held ? 1.8 : .7));
    arousal*=Math.exp(-elapsed*(held ? 1.8 : profile.recovery));
    affinity+=(options.mood*.65-affinity)*(1-Math.exp(-elapsed*(options.mood===0 ? .07 : .45)));
    const calm=held&&now-heldSince>350;
    hold+=(Number(calm)-hold)*(1-Math.exp(-elapsed/.3));
    if(calm)affinity+=(.9-affinity)*(1-Math.exp(-elapsed*1.5));
    const guard=clamp((stimulation-profile.threshold-options.mood*.85)/profile.tolerance,0,1);
    const age=Math.max(0,(now-touch.at)/1000);
    const attention=Math.exp(-age/2.5);
    const seconds=bodyClock;
    const aimX=options.taps ? touch.x*profile.attention*attention*(guard>.35 ? -1 : 1) : 0;
    const aimY=options.taps ? touch.y*profile.attention*attention*(guard>.35 ? -1 : 1) : 0;
    const targetX=aimX+.007*profile.idle*Math.sin(seconds*.71),targetY=aimY+.009*profile.idle*Math.sin(seconds*.49+.8);
    const stiffness=calm ? 28 : profile.stiffness, damping=calm ? 10 : profile.damping;
    vx+=(stiffness*(targetX-x)-damping*vx)*dt;vy+=(stiffness*(targetY-y)-damping*vy)*dt;
    x=clamp(x+vx*dt,-.075,.075);y=clamp(y+vy*dt,-.075,.075);
    const input=options.sound&&audioReader ? audioReader() : [];
    const audioGain=options.sound ? options.sensitivity*profile.audio*responseGain : 0;
    const interpreted=interpretation.sample(input,dt,options.audioKind??'music',audioGain);
    for(let i=0;i<6;i++)levels[i]=interpreted[i];
    const cueEnergy=options.sound&&options.audioEmotion ? clamp((input[0]||0)*12,0,1)*clamp(options.sensitivity,0,1) : 0;
    const arrival=emotionResponseRate(options.audioEmotion,options.emotionResponseSpeed,options.temperament);
    audioPresence+=(cueEnergy-audioPresence)*(1-Math.exp(-dt/(cueEnergy>audioPresence?.35/arrival:1.2)));
    if(options.audioEmotion && cueEnergy>.015){
      if(rememberedEmotion!==options.audioEmotion){rememberedEmotion=options.audioEmotion;rememberedLevel=0;}
      rememberedLevel+=(audioPresence-rememberedLevel)*(1-Math.exp(-dt/(.7/arrival)));
    }else{
      rememberedLevel*=Math.exp(-elapsed*Math.LN2/options.emotionHalfLife);
      if(rememberedLevel<.002){rememberedLevel=0;rememberedEmotion=null;}
    }
    const emotion=expression.sample({affinity,arousal,guard,hold,
      attention:options.taps?attention:0,audio:levels[0],strength:responseGain,
      temperament:options.temperament,stimulation,audioKind:options.audioKind,preview:options.emotionPreview,audioEmotion:rememberedEmotion,audioPresence:rememberedLevel,heldFor:held?(now-heldSince)/1000:0,audioActive:Boolean(options.audioEmotion&&audioPresence>.03),responseSpeed:options.emotionResponseSpeed},dt,settleEmotion);
    const emotionExtra=expression.getExtended(),nuance=expression.getNuance();
    const material=matter.sample({guard:Math.max(guard*responseGain,emotionExtra[3]*.45+emotionExtra[4]*.5),hold:Math.max(hold*responseGain,emotionExtra[7]),gain:emotionShapeGain},dt);
    state=responseGain<.01 ? 'Idle' : guard>.8&&stimulation>2 ? 'Overwhelmed' : guard>.25 ? 'Wary' : hold>.25 ? 'Relaxed' : age<.35&&options.taps ? (options.temperament==='calm'?'Noticing':'Startled') : age<2.8&&options.taps ? (affinity>.35?'Excited':'Curious') : levels[0]>.12||audioPresence>.1 ? 'Listening' : 'Idle';
    return {touch:[touch.x,touch.y,age,options.taps?responseGain:0],audio:[...levels],
      life:[clamp(x*responseGain,-.075,.075),clamp(y*responseGain,-.075,.075),clamp(arousal*responseGain,0,1),clamp(affinity*responseGain,-1,1)],
      behavior:[seconds,hold,clamp(guard*responseGain,0,1),Math.min(.5,Math.hypot(vx,vy))],character:[profile.idle,responseGain],emotion,emotionExtra,nuance,
      expressionStrength:[emotionColorGain,emotionShapeGain],matter:material};
  };
  const tap=(px,py,now)=>{
    if(!options.taps || options.strength===0)return false;
    sample(now);count++;
    touch={x:clamp(px,-1,1),y:clamp(py,-1,1),at:now};
    const profile=temperamentProfiles[options.temperament]??temperamentProfiles.playful;
    matter.excite(profile.activation*options.strength);
    stimulation=Math.min(5,stimulation+profile.stimulation);arousal=clamp(arousal+profile.activation,0,1);
    const guard=clamp((stimulation-profile.threshold-options.mood*.85)/profile.tolerance,0,1);
    affinity+=(guard>.2 ? -guard-affinity : .7-affinity)*.35;
    const angle=count*2.39996323;
    const dx=Math.abs(px)+Math.abs(py)>.08 ? px : Math.cos(angle)*.4;
    const dy=Math.abs(px)+Math.abs(py)>.08 ? py : Math.sin(angle)*.4;
    const kick=guard>.25 ? -.28 : (options.temperament==='calm' ? .08 : .23);
    vx=clamp(vx+dx*kick,-.45,.45);vy=clamp(vy+dy*kick,-.45,.45);
    return true;
  };
  return {
    configure,
    setAudioReader(reader){audioReader=reader;},tap,sample,
    press(px,py,now){if(!tap(px,py,now))return false;held=true;heldSince=now;return true;},
    move(px,py){if(held)touch={...touch,x:clamp(px,-1,1),y:clamp(py,-1,1)};},
    release(){held=false;},
    reset(personality){if(personality){configure(personality);responseGain=personality.strength;emotionColorGain=personality.emotionColorStrength??1;emotionShapeGain=personality.emotionShapeStrength??1;}touch={x:0,y:0,at:-10000};stimulation=0;arousal=0;affinity=options.mood*.65;held=false;hold=0;x=0;y=0;vx=0;vy=0;state='Idle';audioPresence=0;rememberedEmotion=null;rememberedLevel=0;levels.fill(0);interpretation.reset();expression.reset();matter.reset();},
    getState(){return state;},
    getEmotion(){return expression.getEmotion();},
    getAudioState(){return interpretation.getState();},
  };
}

export function createReactionUniforms(gl,program,reactions){
  const locations=['uTouch','uSound','uPhrase','uLife','uBehavior','uCharacter','uEmotion','uEmotionMotion','uEmotionColor','uMatter','uEmotionA','uEmotionB','uFeelingLow','uFeelingHigh','uFeelingShape','uFeelingForm','uFeelingEdge'].map(name=>gl.getUniformLocation(program,name));
  return(now,reduce=false,activeReactions=reactions)=>{
    const still = reduce ? activeReactions?.sampleReduced?.(now) : undefined;
    const frame = still ?? activeReactions?.sample(now) ?? {touch:[0,0,100,0],audio:[0,0,0,0,0,0],life:[0,0,0,0],behavior:[now/1000,0,0,0]};
    gl.uniform4fv(locations[0],reduce?[0,0,100,0]:frame.touch);
    gl.uniform4fv(locations[1],reduce?[0,0,0,0]:frame.audio.slice(0,4));
    gl.uniform2fv(locations[2],reduce?[0,0]:frame.audio.slice(4,6));
    gl.uniform4fv(locations[3],reduce?[0,0,0,0]:frame.life);
    gl.uniform4fv(locations[4],reduce?[0,0,0,0]:frame.behavior);
    gl.uniform2fv(locations[5],reduce?[0,0]:(frame.character??[1,1]));
    gl.uniform4fv(locations[6],frame.emotion??[0,0,0,0]);
    gl.uniform1f(locations[7],reduce?0:(frame.expressionStrength?.[1]??1));
    gl.uniform1f(locations[8],frame.expressionStrength?.[0]??1);
    gl.uniform4fv(locations[9],reduce?[1,1,1,1]:(frame.matter??[1,1,1,1]));
    gl.uniform4fv(locations[10],frame.emotionExtra?.slice(0,4)??[0,0,0,0]);
    gl.uniform4fv(locations[11],frame.emotionExtra?.slice(4,8)??[0,0,0,0]);
    const appearance=deriveFeelingAppearance(frame.emotion,frame.emotionExtra,frame.nuance);
    gl.uniform3fv(locations[12],appearance.low);gl.uniform3fv(locations[13],appearance.high);
    gl.uniform4fv(locations[14],appearance.shape);gl.uniform4fv(locations[15],appearance.form);
    gl.uniform2fv(locations[16],appearance.edge);
  };
}

export const reactionsGLSL=`
${emotionalExpressionGLSL}
uniform vec4 uTouch;
uniform vec4 uSound;
uniform vec2 uPhrase;
uniform vec4 uLife;
uniform vec4 uBehavior;
uniform vec2 uCharacter;
uniform vec4 uMatter; // object-space xyz stretch, inverse volume density
float touchEnvelope(){return uTouch.w*exp(-uTouch.z*2.5)*sin(min(uTouch.z*7.0,3.14159265));}
vec2 reactToInput(vec2 p){
  float t=uBehavior.x,calm=uBehavior.y,guard=uBehavior.z;
  float energy=uSound.x,bass=uSound.y,mids=uSound.z,highs=uSound.w,swell=uPhrase.x;
  // Spring-driven attention and retreat, with room reserved at scene edges.
  p-=uLife.xy;
  p*=1.0+length(uLife.xy)*.45;
  float sway=(sin(t*1.1)*uLife.z*.22+sin(t*.53)*.018*uCharacter.x)*(1.0-calm*.65)
    +sin(t*.48+uPhrase.y*.2)*mids*.12;
  float c=cos(sway),s=sin(sway);p=mat2(c,-s,s,c)*p;
  float stretch=(sin(t*2.7)*uLife.z*.15*uEmotionMotion+sin(t*.63)*mids*.08+swell*.05)*(1.0-calm*.5);
  float edgeSafety=smoothstep(0.45,0.85,length(p));
  p*=exp(vec2(stretch,-stretch)+abs(stretch)*edgeSafety);
  // Phase is integrated by the controller. Never multiply elapsed time by
  // a changing audio feature: that produces ever larger jumps over time.
  float phase=t*.7+uPhrase.y*.25;
  float flow=sin(p.x*2.8+phase)*cos(p.y*2.2-phase*.7);
  float motion=(uLife.z*.08*uEmotionMotion+energy*.045+mids*.025+swell*.025)*(1.0-calm*.5);
  p*=exp(motion*(edgeSafety+flow));
  float breath=.009*uCharacter.x*(1.0+sin(t*.83)+.25*sin(t*1.37));
  p*=1.0+max(breath,0.0)+guard*.02*uEmotionMotion-swell*.035*(1.0-edgeSafety)+bass*.012;
  // A local, quickly fading pressure wave follows the actual contact point.
  vec2 delta=p-uTouch.xy;
  float ripple=sin(length(delta)*10.0-uTouch.z*8.0)*exp(-uTouch.z*3.0)*uTouch.w*uEmotionMotion;
  return emotionalShape(p+delta*ripple*.018*exp(-length(delta)*1.8));
}
vec3 reactiveLight(vec3 color){
  float glow=clamp((uLife.z*.05+max(uLife.w,0.0)*.055)*uEmotionColor+uSound.x*.035+uSound.w*.025+uPhrase.x*.025,0.0,.22);
  color*=1.0-uBehavior.z*.16*uEmotionColor;
  return 1.0-(1.0-color)*(1.0-glow);
}
`;
