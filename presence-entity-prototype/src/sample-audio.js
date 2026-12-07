export const audioSamples = [
  { id: 'ode-to-joy', label: 'Весёлая · Ода к радости', kind: 'music', emotion: 'Joyful', reaction: 'Быстрый оркестровый финал, 46 с. Радость: открытая форма, тёплые цвета и оживлённое течение', src: '/audio/ode-to-joy-finale.ogg', start: 0, length: 46,
    credit: 'Бетховен · Jascha Horenstein, Pro Musica · 1956',
    source: 'https://commons.wikimedia.org/wiki/File:04_Horenstein_9._Beethoven_Pantheon_XP_2550_-_4._satz.flac',
    license: 'https://commons.wikimedia.org/wiki/Template:PD-EU-audio' },
  { id: 'piano', label: 'Грустная · К Элизе', kind: 'music', emotion: 'Sad', reaction: 'Печаль: опущенная мягкая форма, прохладные цвета и медленные переливы', src: '/audio/fur-elise.ogg', start: 0, length: 40,
    credit: 'Бетховен · Sebion7125 · CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Fur_Elise.ogg',
    license: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  { id: 'voice-kind', label: 'Голос · Хорошие слова', kind: 'voice', emotion: 'Trusting', reaction: 'Доверие и радость: тёплый цвет, полная мягкая форма и спокойное движение навстречу', src: '/audio/voice-kind.mp3', start: 0, length: 15,
    credit: 'Английская реплика · OpenAI, Marin · Синтезированный голос', source: '/audio/voice-kind.en.txt', sourceLabel: 'Текст реплики (EN)' },
  { id: 'voice-hurt', label: 'Голос · Расстраивает', kind: 'voice', emotion: 'Sad', reaction: 'Печаль: силуэт опускается, цвет становится прохладнее, течение замедляется', src: '/audio/voice-hurt.mp3', start: 0, length: 15,
    credit: 'Английская реплика · OpenAI, Marin · Синтезированный голос', source: '/audio/voice-hurt.en.txt', sourceLabel: 'Текст реплики (EN)' },
  { id: 'voice-angry', label: 'Голос · Злит', kind: 'voice', emotion: 'Irritated', reaction: 'Раздражение: напряжённые широкие складки, коралловые акценты и более плотный цвет', src: '/audio/voice-angry.mp3', start: 0, length: 16,
    credit: 'Английская реплика · OpenAI, Marin · Синтезированный голос', source: '/audio/voice-angry.en.txt', sourceLabel: 'Текст реплики (EN)' },
];

export function createAudioFeatures() {
  let previousTime=-1, cached=[0,0,0,0,0,0];
  return {
    reset() { previousTime=-1;cached=[0,0,0,0,0,0]; },
    sample(timeData, frequencies, sampleRate, now) {
      if(previousTime>=0 && now-previousTime<1/60) return cached;
      previousTime=now;
      let sum=0;for(const value of timeData)sum+=value*value;
      const rms=Math.sqrt(sum/timeData.length);
      const binHz=sampleRate/(frequencies.length*2);
      const band=(low,high)=>{
        const start=Math.max(1,Math.floor(low/binHz)),end=Math.min(frequencies.length,Math.ceil(high/binHz));
        let energy=0;for(let i=start;i<end;i++)energy+=(frequencies[i]/255)**2;
        return Math.sqrt(energy/Math.max(1,end-start));
      };
      const bass=band(60,250), mids=band(250,2000), highs=band(2000,8000);
      const gate=rms>.0015 ? 1 : 0;
      // Channel 4 is reserved. Individual note attacks never drive motion.
      cached=[Math.min(1,Math.sqrt(rms)*2.2)*gate,bass*gate,mids*gate,highs*gate,0,
        gate*(highs/(bass+mids+highs+.001))];
      return cached;
    },
  };
}

export function createSamplePlayer(onEnded) {
  let context=null, audio=null, source=null, master=null, analyser=null;
  let timeData=null, frequencyData=null, selected=null, token=0, volume=.35;
  const features=createAudioFeatures();
  const stop=()=>{token++;if(audio){audio.pause();audio.currentTime=0;}features.reset();};
  const ensure=()=>{
    if(context)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)throw new Error('Браузер не поддерживает воспроизведение звука. Откройте прототип в другом браузере');
    context=new Audio();audio=document.createElement('audio');audio.preload='auto';
    master=context.createGain();master.gain.value=volume;
    analyser=context.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.35;
    source=context.createMediaElementSource(audio);source.connect(master);master.connect(analyser);analyser.connect(context.destination);
    timeData=new Float32Array(analyser.fftSize);frequencyData=new Uint8Array(analyser.frequencyBinCount);
    const finish=()=>{if(audio&&!audio.paused){audio.pause();features.reset();onEnded?.();}};
    audio.ontimeupdate=()=>{if(selected&&audio.currentTime>=selected.start+selected.length)finish();};
    audio.onended=()=>{features.reset();onEnded?.();};
  };
  return {
    async play(id) {
      stop();ensure();const run=token;
      selected=audioSamples.find(item=>item.id===id);
      if(!selected)throw new Error('Выберите запись');
      await context.resume();if(run!==token)return false;
      if(!audio.src.endsWith(selected.src))audio.src=selected.src;
      audio.currentTime=selected.start;
      try { await audio.play(); }
      catch(error){if(run!==token)return false;throw new Error('Не удалось воспроизвести запись. Выберите другую');}
      if(run!==token){audio.pause();return false;}return true;
    },
    stop,
    setVolume(value){volume=Math.max(0,Math.min(1,value));if(master)master.gain.setTargetAtTime(volume,context.currentTime,.03);},
    levels(){
      if(!analyser||context.state!=='running'||audio.paused)return [0,0,0,0,0,0];
      analyser.getFloatTimeDomainData(timeData);analyser.getByteFrequencyData(frequencyData);
      return features.sample(timeData,frequencyData,context.sampleRate,context.currentTime);
    },
    dispose(){stop();if(audio){audio.onended=null;audio.ontimeupdate=null;audio.removeAttribute('src');audio.load();}source?.disconnect();master?.disconnect();analyser?.disconnect();if(context){context.close().catch(()=>{});context=null;}},
  };
}
