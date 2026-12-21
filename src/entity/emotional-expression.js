import { emotionCatalog } from './emotion-map.js';
const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));

// Semantic urgency changes the arrival time, never individual audio attacks.
const urgency={Irritated:1,Frightened:1,Overwhelmed:.8,Frustrated:.7,Conflicted:.5,
  Elated:.6,Joyful:.35,Playful:.35,Curious:.25,Sad:.2,Awed:.2,Hopeful:.15,
  Shy:.25,Wary:.45,Trusting:0,Tender:0,Relaxed:0,Calm:0,Serene:0,Wistful:.05};
export function emotionResponseRate(id,speed=1,temperament='playful'){
  const character=temperament==='calm'?.85:temperament==='timid'?1.1:1;
  return clamp(speed*character*(.95+(urgency[id]??.15)*1.85),.25,3.25);
}

// Continuous feelings, shared by the color and silhouette. They trail the
// behavioral response so a surprise cannot instantly repaint the material.
export function createEmotionalExpression() {
  const weights=[0,0,0,0], velocity=[0,0,0,0];
  const extra=Array(8).fill(0),extraVelocity=Array(8).fill(0);
  const nuance=Array(9).fill(0),nuanceVelocity=Array(9).fill(0);
  let dominant=-1,responseRate=1;
  return {
    sample({affinity,arousal,guard,hold,attention,audio,strength,temperament,stimulation=0,audioKind,preview,audioEmotion,audioPresence=0,heldFor=0,audioActive=false,responseSpeed=1},dt,settle=false) {
      const fear=Math.max(guard,Math.max(0,-affinity)*.95);
      const ease=(1-fear)*(1-arousal*.65);
      let targets=[
        (hold*.85+Math.max(0,affinity)*.5+(temperament==='calm'?.13:0))*ease,
        (attention*(.22+arousal*.45)+audio*.45)*(1-fear)*(1-hold*.8),
        Math.max(0,affinity)*(.6+arousal*.4)*(1-fear)*(1-hold*.8),
        fear,
      ];
      const positive=Math.max(0,affinity),negative=Math.max(0,-affinity);
      let extended=[
        positive*(arousal*.9+attention*.25)*(1-fear)*(1-hold)*(temperament==='playful'?1:.45),
        positive*hold*.95*ease,
        arousal*attention*(temperament==='timid'?1.2:.12)*(1-hold),
        clamp((stimulation-1.6)/1.8)*guard*(1-hold),
        clamp((stimulation-3.1)/1.2)*guard*(1-hold),
        negative*(1-arousal)*(1-hold)*(1-fear*.4)*(1-attention*.5),
        audio*(audioKind==='voice'?1.8:1.15)*(1-fear)*(1-hold),
        hold*.9*ease,
      ];
      // Test recordings carry an explicit semantic role. Actual sound gates
      // its influence; the same bounded smoothing still controls every color
      // and form channel, including interruptions and speech pauses.
      const audioFeeling=emotionCatalog.find(item=>item.id===audioEmotion);
      if(audioFeeling){
        const blend=clamp(audioPresence)*.9;
        targets=targets.map((value,i)=>value+(audioFeeling.core[i]-value)*blend);
        extended=extended.map((value,i)=>value+(audioFeeling.extra[i]-value)*blend);
      }
      let nuances=[
        hold*positive*ease*clamp((heldFor-3)/5)*(temperament==='calm'?.8:1.25),
        positive*extra[5]*(1-hold)*1.5,
        audioFeeling?0:clamp(audio*3)*(.4+weights[1]),
        positive*arousal*(temperament==='playful'?1.5:1),
        extra[5]*(positive+extra[1])*.9,
        negative*extra[3]*(1-arousal)*1.8*(1-extra[4]*.7),
        Math.min(weights[2],weights[3])*2,
        temperament==='timid'?Math.min(extra[1]+positive*.4,extra[2]+weights[3])*hold*2.2:0,
        hold*ease*clamp((heldFor-3)/4)*(temperament==='calm'?1.15:.45),
      ];
      if(audioFeeling){
        const blend=clamp(audioPresence)*.9;
        nuances=nuances.map((value,i)=>value+((audioFeeling.nuance?.[i]??0)-value)*blend);
      }
      const chosen=emotionCatalog.find(item=>item.id===preview);
      if(chosen){targets=chosen.core;extended=chosen.extra;nuances=chosen.nuance??Array(9).fill(0);}
      if (settle && chosen) {
        [targets, extended, nuances].forEach((channels, group) => {
          const values = [weights, extra, nuance][group];
          channels.forEach((value, index) => { values[index] = clamp(value * strength); });
        });
        velocity.fill(0);
        extraVelocity.fill(0);
        nuanceVelocity.fill(0);
        dominant = emotionCatalog.indexOf(chosen);
        return [...weights];
      }
      dt=clamp(dt,0,.05);
      const contactActive=attention>.05&&arousal>.05;
      const active=Boolean(chosen&&chosen.id!=='Neutral')||audioActive||contactActive||hold>.1;
      const arrival=chosen||audioActive ? emotionResponseRate(chosen?.id??audioEmotion,responseSpeed,temperament) : clamp(responseSpeed,.25,3.25);
      // A new feeling rises (and displaces the previous one) quickly. In
      // silence the slower settling response follows the independent memory
      // half-life. The speed slider never accelerates that memory's decay.
      const desiredRate=active?arrival:.75;
      responseRate+=(desiredRate-responseRate)*(1-Math.exp(-dt/.16));
      const rate=responseRate;
      const step=(values,speeds,desired)=>{
        const maxVelocity=Math.min(1.8,.55*rate),maxAcceleration=Math.min(12,1.5*rate*rate);
        for(let i=0;i<values.length;i++){
          const target=clamp(desired[i]*strength);
          const acceleration=clamp((target-values[i])*12*rate*rate-speeds[i]*7*rate,-maxAcceleration,maxAcceleration);
          speeds[i]=clamp(speeds[i]+acceleration*dt,-maxVelocity,maxVelocity);
          values[i]=clamp(values[i]+speeds[i]*dt);
        }
      };
      step(weights,velocity,targets);step(extra,extraVelocity,extended);step(nuance,nuanceVelocity,nuances);
      const scores=[0,weights[0]*.7,extra[7]*1.15,weights[1]*1.05,weights[2]*1.1,
        extra[0]*1.5,extra[1]*1.45,weights[3]*(1-extra[2]*.65)*(1-extra[3]*.5)*(1-extra[4]*.6)*(1-extra[5]*.6),
        extra[2]*1.5,extra[3]*1.4,extra[4]*1.65,extra[5]*1.4,extra[6]*1.3,...nuance.map(value=>value*1.65)];
      const candidate=scores.indexOf(Math.max(...scores));
      if(dominant<0 || scores[candidate]>scores[dominant]+.06 || scores[dominant]<.03)dominant=candidate;
      if(scores[dominant]<.08)dominant=0;
      return [...weights];
    },
    getEmotion(){return dominant<0?'Neutral':emotionCatalog[dominant].id;},
    getNuance(){return [...nuance];},
    getExtended(){return [...extra];},
    reset(){weights.fill(0);velocity.fill(0);extra.fill(0);extraVelocity.fill(0);nuance.fill(0);nuanceVelocity.fill(0);dominant=-1;responseRate=1;},
  };
}

export const emotionalExpressionGLSL=`
uniform vec4 uEmotion; // comfort, curiosity, joy, guardedness
uniform float uEmotionMotion;
uniform float uEmotionColor;
uniform vec4 uEmotionA; // play, trust, fear, irritation
uniform vec4 uEmotionB; // overload, sadness, focus, relaxation

float emotionalDetail(){return max(.22,1.0-(uEmotion.x*.78+uEmotion.w*.4+uEmotionB.w*.55+uEmotionB.z*.25)*uEmotionMotion);}

// Geometric expression lives in the 3D medium. Other feelings retain a
// restrained screen-space lean; joy/sadness/irritation never zoom the canvas.
uniform vec3 uFeelingLow;
uniform vec3 uFeelingHigh;
uniform vec4 uFeelingShape; // log xyz stretch, palette influence
uniform vec4 uFeelingForm; // lift, bend, taper, three broad lobes
uniform vec2 uFeelingEdge; // four broad folds, softness
float feelingFormGain(){return 1.5*(1.0-exp(-uEmotionMotion));}
vec3 emotionalVolumePosition(vec3 p){
  float gain=feelingFormGain();
  p*=exp(uFeelingShape.xyz*gain);
  p.y+=uFeelingForm.x*gain;
  float taper=exp(uFeelingForm.z*gain*tanh(p.y*2.0));
  p.x*=taper;p.z/=taper;
  p.x+=uFeelingForm.y*gain*p.y*p.y;
  return p;
}
float emotionalVolumeContour(vec3 direction){
  float angle=atan(direction.y,direction.x+1e-6),r=length(direction.xy);
  return feelingFormGain()*(uFeelingForm.w*cos(angle*3.0)*r*r*r
    +uFeelingEdge.x*cos(angle*4.0+.4)*r*r*r*r);
}
vec2 emotionalShape(vec2 p){
  float stretch=(-uEmotion.x*.06+uEmotion.y*.1+uEmotion.w*.025+uEmotionB.z*.1-uEmotionB.w*.04)*uEmotionMotion;
  p*=exp(vec2(stretch,-stretch)+abs(stretch)*smoothstep(.45,.95,length(p)));
  float r=length(p),angle=atan(p.y,p.x+1e-6);
  float lobes=uEmotionA.x*.04*sin(angle*3.0+.7)+uEmotionA.y*.02*cos(angle*2.0)-uEmotionA.z*.035*sin(angle*2.0);
  return p*exp(-lobes*uEmotionMotion*(1.0-smoothstep(.55,.95,r))*smoothstep(0.0,.2,r));
}

float emotionalLightness(float lightness){
  float lift=(uEmotion.x*.075+uEmotion.y*.02+uEmotion.z*.1+uEmotionA.y*.05+uEmotionB.w*.035-uEmotionB.x*.08-uEmotionB.y*.06)*uEmotionColor;
  return clamp(lightness+(1.0-lightness)*lift-lightness*uEmotion.w*.12*uEmotionColor,0.0,1.0);
}
float emotionalChroma(){return max(.15,1.0+(-uEmotion.x*.15+uEmotion.y*.25+uEmotion.z*.4-uEmotion.w*.1+uEmotionA.x*.35+uEmotionA.w*.3-uEmotionB.x*.25-uEmotionB.y*.4)*uEmotionColor);}
float emotionalHue(){return (-uEmotion.x*.08+uEmotion.y*.3-uEmotion.z*.3+uEmotion.w*.42+uEmotionA.x*.25+uEmotionA.z*.2)*uEmotionColor;}

vec2 emotionalTint(){
  return (vec2(.07,.16)*uEmotion.z+vec2(.045,.045)*uEmotionA.y
    +vec2(.2,.13)*uEmotionA.w+vec2(.02,-.09)*uEmotionA.z
    +vec2(.015,-.07)*uEmotionB.x+vec2(-.02,-.075)*uEmotionB.y
    +vec2(-.09,.025)*uEmotionB.z+vec2(.03,.035)*uEmotionB.w)*uEmotionColor;
}
vec3 emotionalLabLayer(vec3 lab,float layer){
  float a=emotionalHue(),c=cos(a),s=sin(a);
  vec3 base=vec3(emotionalLightness(lab.x),mat2(c,s,-s,c)*lab.yz*emotionalChroma()+emotionalTint());
  // Distinct pigments, not a slight hue rotation of the same purple. Light
  // and dark optical layers keep separate colors inside one coherent body.
  vec2 pigment=mix(uFeelingLow.xy,uFeelingHigh.xy,layer);
  vec3 target=vec3(lab.x*uFeelingLow.z+uFeelingHigh.z,pigment);
  float amount=1.0-exp(-2.4*uFeelingShape.w*uEmotionColor);
  return mix(base,target,amount);
}
vec3 emotionalLab(vec3 lab){return emotionalLabLayer(lab,smoothstep(.56,.72,lab.x));}
vec3 emotionalLchLayer(vec3 lch,float layer){
  vec3 lab=emotionalLabLayer(vec3(lch.x,lch.y*cos(lch.z),lch.y*sin(lch.z)),layer);
  return vec3(lab.x,length(lab.yz),length(lab.yz)>1e-5?atan(lab.z,lab.y):lch.z);
}
vec3 emotionalLch(vec3 lch){
  vec3 lab=emotionalLab(vec3(lch.x,lch.y*cos(lch.z),lch.y*sin(lch.z)));
  return vec3(lab.x,length(lab.yz),length(lab.yz)>1e-5?atan(lab.z,lab.y):lch.z);
}

`;
