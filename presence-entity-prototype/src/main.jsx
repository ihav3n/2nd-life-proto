import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from './components/ui/button.jsx';
import { Field, FieldLabel } from './components/ui/field.jsx';
import { Select, SelectContent, SelectItem, SelectTrigger } from './components/ui/select.jsx';
import { Slider } from './components/ui/slider.jsx';
import { Switch } from './components/ui/switch.jsx';
import { ColorPickerPopover, parseColor } from './components/ui/color-picker.jsx';
import { colorPresets, createPalette, serializePreset, parsePreset } from './palette-utils.js';
import { FluidRoot } from './components/fluid-root.jsx';
import { WaveEntity } from './WaveEntity.jsx';
import Orb from './Orb.tsx';
import { versions } from './versions/index.js';
import { defaultTransition, transitionModes } from './color-transition.js';
import { defaultLighting, lightEffectPresets, lightingControls } from './light-effects.js';
import { createEntityReactions } from './entity-reactions.js';
import { createSamplePlayer, audioSamples } from './sample-audio.js';
import { defaultPersonality, temperaments } from './personality.js';
import { emotionCatalog } from './emotion-map.js';
import { emotionLabels, stateLabels } from './ui-copy.js';
import { defaultRotation, rotationAxes, createCloudView } from './cloud-rotation.js';
import colorDrop2 from '../presets/color-drop-2.json';
import './style.css';

const wavePresets = [
  { id: 'idle', label: 'Покой', settings: { density: 38, smoothness: 78, colors: 3, speed: 7, morph: 18, shape: 34, sharpness: 22, heat: 82, glow: 35 } },
  { id: 'listening', label: 'Слушает', settings: { density: 44, smoothness: 72, colors: 4, speed: 28, morph: 42, shape: 49, sharpness: 32, heat: 88, glow: 52 } },
  { id: 'thinking', label: 'Размышляет', settings: { density: 62, smoothness: 52, colors: 5, speed: 45, morph: 69, shape: 58, sharpness: 54, heat: 76, glow: 42 } },
  { id: 'uncertain', label: 'Неуверенность', settings: { density: 71, smoothness: 44, colors: 4, speed: 35, morph: 86, shape: 82, sharpness: 62, heat: 63, glow: 39 } },
  { id: 'pleased', label: 'Радость', settings: { density: 47, smoothness: 69, colors: 5, speed: 32, morph: 58, shape: 48, sharpness: 38, heat: 94, glow: 62 } },
  { id: 'displeased', label: 'Недовольство', settings: { density: 58, smoothness: 56, colors: 3, speed: 23, morph: 43, shape: 66, sharpness: 49, heat: 54, glow: 28 } },
];

const dropDefault = colorDrop2.settings;

const dropPresets = [
  { id: 'drop-default', label: 'Исходный', settings: dropDefault },
  { id: 'drop-glass', label: 'Жидкое стекло', settings: { ...dropDefault, blobScale: 2.8, duration: 18, flow: 0.58, turbulence: 0.48, wobble: 2.2, contrast: 1.2, iridescence: 1.35, rim: 0.78, glow: 0.28, specular: 0.48, refraction: 0.42, softness: 0.035 } },
  { id: 'drop-drift', label: 'Медленный дрейф', settings: { ...dropDefault, blobScale: 1.8, duration: 32, flow: 0.38, turbulence: 0.62, wobble: 5.6, contrast: 1.15, iridescence: 0.58, rim: 0.3, glow: 0.34, grain: 0.04 } },
  { id: 'drop-prismatic', label: 'Призматический', settings: { ...dropDefault, blobScale: 3.2, duration: 14, flow: 0.82, turbulence: 0.9, wobble: 3.4, contrast: 1.62, chroma: 1.9, iridescence: 1.8, rim: 0.72, glow: 0.36, aberration: 0.72 } },
];

const waveControls = [
  { id: 'density', label: 'Плотность', min: 0, max: 100, format: (v) => `${v}%` },
  { id: 'smoothness', label: 'Плавность', min: 0, max: 100, format: (v) => `${v}%` },
  { id: 'colors', label: 'Количество цветов', min: 2, max: 5, step: 1, format: (v) => `${v}` },
  { id: 'speed', label: 'Скорость', min: 0, max: 100, format: (v) => `${v}%` },
  { id: 'morph', label: 'Морфинг', min: 0, max: 100, format: (v) => `${v}%` },
  { id: 'shape', label: 'Форма', min: 0, max: 100, format: (v) => `${v}%` },
  { id: 'sharpness', label: 'Четкость края', min: 0, max: 100, format: (v) => `${v}%` },
  { id: 'heat', label: 'Температура', min: 0, max: 100, format: (v) => v > 70 ? 'Теплая' : v < 30 ? 'Холодная' : 'Нейтральная' },
  { id: 'glow', label: 'Свечение', min: 0, max: 100, format: (v) => `${v}%` },
];

const dropControls = [
  { id: 'blobScale', label: 'Масштаб узора', min: 0.8, max: 4, step: 0.1, format: (v) => v.toFixed(1).replace('.', ',') },
  { id: 'duration', label: 'Длина цикла', min: 5, max: 36, step: 1, format: (v) => `${v} с` },
  { id: 'flow', label: 'Текучесть', min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { id: 'turbulence', label: 'Мраморность', min: 0, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { id: 'wobble', label: 'Деформация', min: 0, max: 8, step: 0.1, format: (v) => v.toFixed(1).replace('.', ',') },
  { id: 'contrast', label: 'Контраст', min: 0.5, max: 2, step: 0.01, format: (v) => v.toFixed(1).replace('.', ',') },
  { id: 'chroma', label: 'Насыщенность', min: 0, max: 2, step: 0.01, format: (v) => v.toFixed(1).replace('.', ',') },
  { id: 'iridescence', label: 'Переливы', min: 0, max: 2, step: 0.01, format: (v) => v.toFixed(1).replace('.', ',') },
  { id: 'rim', label: 'Свет по краю', min: 0, max: 1.5, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
  { id: 'glow', label: 'Свечение', min: 0, max: 0.8, step: 0.01, format: (v) => `${Math.round(v * 100)}%` },
];

const initialWavePalette = ['#fff4d2', '#ffd36c', '#ff8848', '#df3d64'];
const initialDropPalette = colorDrop2.palette;
const presetSchemas = {
  'warm-wave': { defaults: wavePresets[1].settings, controls: waveControls, presets: wavePresets },
  'color-drop': { defaults: dropDefault, controls: dropControls, presets: dropPresets },
};

function AudioLevel({ playerRef }) {
  const meterRef = useRef(null);
  useEffect(() => {
    let raf=0, previous=0;
    const tick=(now)=>{
      if(now-previous>80){
        if(meterRef.current) meterRef.current.value=playerRef.current?.levels()[0] ?? 0;
        previous=now;
      }
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[playerRef]);
  return <meter ref={meterRef} className="audio-level" aria-label="Уровень звука" min={0} max={1} value={0} />;
}

function EntityStatus({ reactions, onReset }) {
  const emotionRef=useRef(null),stateRef=useRef(null);
  useEffect(()=>{
    let raf=0,previous=-Infinity;
    const tick=(now)=>{
      if(now-previous>160){
        for(const [ref,value] of [[emotionRef,emotionLabels[reactions.getEmotion()]],[stateRef,stateLabels[reactions.getState()]]]) {
          if(ref.current && ref.current.textContent!==value)ref.current.textContent=value;
        }
        previous=now;
      }
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[reactions]);
  return <div className="entity-status">
    <div role="status" aria-label="Эмоция и состояние сущности" aria-live="polite" aria-atomic="true">
    <dl>
      <div><dt>Эмоция</dt><dd ref={emotionRef} aria-label="Эмоция сущности">Нейтрально</dd></div>
      <div><dt>Состояние</dt><dd ref={stateRef} aria-label="Состояние сущности">Отдыхает</dd></div>
    </dl>
    </div>
    <Button className="emotion-reset" variant="secondary" size="sm" onClick={onReset} title="Сбросить эмоцию и остановить тестовую запись">Сбросить эмоцию</Button>
  </div>;
}

function App() {
  const [typeId, setTypeId] = useState(colorDrop2.type);
  const [waveSettings, setWaveSettings] = useState({ ...wavePresets[1].settings });
  const [dropSettings, setDropSettings] = useState({ ...dropDefault });
  const [wavePalette, setWavePalette] = useState(initialWavePalette);
  const [dropPalette, setDropPalette] = useState(initialDropPalette);
  const [presetIds, setPresetIds] = useState({ 'warm-wave': 'listening', 'color-drop': colorDrop2.presetId });
  const [paletteOptions, setPaletteOptions] = useState({
    'warm-wave': { preset: 'original', baseColor: '#ffd36c' },
    'color-drop': { preset: colorDrop2.colorPreset, baseColor: colorDrop2.baseColor },
  });
  const [fineTuning, setFineTuning] = useState(false);
  const [emotionMapOpen, setEmotionMapOpen] = useState(false);
  const [emotionPreview, setEmotionPreview] = useState('auto');
  const reactionsRef = useRef(null);
  if (!reactionsRef.current) reactionsRef.current = createEntityReactions();
  const playerRef = useRef(null);
  const musicRunRef = useRef(0);
  const [volume, setVolume] = useState(.3);
  const [melodyId, setMelodyId] = useState('ode-to-joy');
  const [musicState, setMusicState] = useState('stopped');
  const [audioError, setAudioError] = useState('');
  const [tapCount, setTapCount] = useState(0);
  const [transitions, setTransitions] = useState({ 'warm-wave': { ...defaultTransition }, 'color-drop': { ...colorDrop2.transition } });
  const [lightEffects, setLightEffects] = useState({ 'warm-wave': { ...defaultLighting }, 'color-drop': { ...colorDrop2.lighting } });
  const viewsRef = useRef(null);
  if (!viewsRef.current) viewsRef.current = { 'warm-wave': createCloudView(), 'color-drop': createCloudView() };
  const contactRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [rotations, setRotations] = useState({ 'warm-wave': { ...defaultRotation }, 'color-drop': { ...colorDrop2.rotation } });
  const [personalities, setPersonalities] = useState({ 'warm-wave': { ...defaultPersonality }, 'color-drop': { ...colorDrop2.personality } });
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState(null);
  const importInputRef = useRef(null);
  const isWave = typeId === 'warm-wave';
  const presetId = presetIds[typeId];
  const setPresetId = (id) => setPresetIds((current) => ({ ...current, [typeId]: id }));
  const paletteOption = paletteOptions[typeId];
  const activeTransition = transitions[typeId];
  const activeLighting = lightEffects[typeId];
  const activeRotation = rotations[typeId];
  const activeView = viewsRef.current[typeId];
  const setRotation = (key, value) => setRotations(current => ({ ...current, [typeId]: { ...current[typeId], [key]: value } }));
  const personality = { ...defaultPersonality, ...personalities[typeId] };
  const setPersonality = (key, value) => setPersonalities((current) => ({ ...current, [typeId]: { ...current[typeId], [key]: value } }));
  const activeSample=audioSamples.find(sample=>sample.id===melodyId)??audioSamples[0];
  const tapEnabled=personality.tapResponse, soundEnabled=personality.audioResponse, sensitivity=personality.audioSensitivity;
  reactionsRef.current.configure({ ...personality, taps: tapEnabled, sound: soundEnabled, sensitivity, emotionPreview, audioKind:activeSample.kind, audioEmotion:musicState==='playing'?activeSample.emotion:null });
  const setLighting = (key, value) => setLightEffects((current) => ({ ...current, [typeId]: { ...current[typeId], [key]: value } }));
  const setTransition = (key, value) => setTransitions((current) => ({ ...current, [typeId]: { ...current[typeId], [key]: value } }));
  const previewMorph = () => {
    if (isWave) setWavePalette((current) => [...current]);
    else setDropPalette((current) => [...current]);
  };
  const activeSettings = isWave ? waveSettings : dropSettings;
  const activePalette = isWave ? wavePalette : dropPalette;
  const controls = isWave ? waveControls : dropControls;
  const presets = isWave ? wavePresets : dropPresets;
  const colorHeading = 'Палитра';

  useEffect(() => {
    const player = createSamplePlayer(() => setMusicState('stopped'));
    playerRef.current = player;
    reactionsRef.current.setAudioReader(() => player.levels());
    return () => { musicRunRef.current++;reactionsRef.current.setAudioReader(null); player.dispose(); playerRef.current = null; };
  }, []);
  useEffect(() => { playerRef.current?.setVolume(volume); }, [volume]);

  const toggleMelody = async () => {
    const request=++musicRunRef.current;
    if (musicState === 'playing') {
      playerRef.current?.stop(); setMusicState('stopped'); return;
    }
    setEmotionPreview('auto');
    setAudioError(''); setMusicState('starting');
    try {
      const started = await playerRef.current.play(activeSample.id);
      if(request!==musicRunRef.current)return;
      if (started) setMusicState('playing');
      else setMusicState('stopped');
    } catch (error) {
      if(request!==musicRunRef.current)return;
      setMusicState('stopped'); setAudioError(error.message || 'Не удалось воспроизвести запись. Выберите другую');
    }
  };
  const changeMelody = (id) => {
    musicRunRef.current++;
    playerRef.current?.stop(); setMusicState('stopped'); setMelodyId(id); setAudioError('');
  };
  const tapEntity = (event) => {
    if (event.type === 'keydown') {
      const turns = { ArrowLeft: [.2, 0], ArrowRight: [-.2, 0], ArrowUp: [0, .2], ArrowDown: [0, -.2] };
      if (turns[event.key]) {
        event.preventDefault(); activeView.turn(...turns[event.key]); return;
      }
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat && reactionsRef.current.tap(0, 0, performance.now())) setTapCount(count => count + 1);
      return;
    }
    if (event.button !== 0 || !event.isPrimary || contactRef.current) return;
    const target = event.currentTarget, rect = target.getBoundingClientRect();
    event.preventDefault();
    target.focus({ preventScroll: true });
    const size = Math.min(rect.width, rect.height);
    activeView.begin(event.pointerId, event.clientX, event.clientY, size);
    const contact = { id: event.pointerId, view: activeView, target, held: false,
      x: (event.clientX - rect.left - rect.width / 2) * 2 / size,
      y: -(event.clientY - rect.top - rect.height / 2) * 2 / size };
    contactRef.current = contact;
    target.setPointerCapture(event.pointerId);
    contact.timer = window.setTimeout(() => {
      if (contactRef.current !== contact || contact.view.dragging) return;
      contact.held = reactionsRef.current.press(contact.x, contact.y, performance.now());
      if (contact.held) setTapCount(count => count + 1);
    }, 180);
  };
  const releaseEntity = (event) => {
    if (event?.type === 'blur' && event.currentTarget.contains(event.relatedTarget)) return;
    const contact = contactRef.current;
    if (!contact || (event?.pointerId !== undefined && event.pointerId !== contact.id)) return;
    contactRef.current = null;
    window.clearTimeout(contact.timer);
    const dragged = contact.view.end(contact.id);
    if (event?.type === 'pointerup' && !dragged && !contact.held
      && reactionsRef.current.tap(contact.x, contact.y, performance.now())) setTapCount(count => count + 1);
    reactionsRef.current.release();
    if (contact.target.hasPointerCapture(contact.id)) contact.target.releasePointerCapture(contact.id);
    setDragging(false);
  };
  const moveOnEntity = (event) => {
    const contact = contactRef.current;
    if (!contact || contact.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { releaseEntity(event); return; }
    const wasDragging = contact.view.dragging;
    if (contact.view.move(event.pointerId, event.clientX, event.clientY)) {
      window.clearTimeout(contact.timer);
      if (!wasDragging) { reactionsRef.current.release(); setDragging(true); }
    } else if (contact.held) {
      const rect = event.currentTarget.getBoundingClientRect(), size = Math.min(rect.width, rect.height);
      reactionsRef.current.move((event.clientX-rect.left-rect.width/2)*2/size, -(event.clientY-rect.top-rect.height/2)*2/size);
    }
  };

  useEffect(() => () => {
    const contact = contactRef.current;
    if (contact) { window.clearTimeout(contact.timer); contact.view.end(); }
  }, []);

  const setControl = (key, value) => {
    if (isWave) {
      setWaveSettings((current) => ({ ...current, [key]: value }));
    } else {
      setDropSettings((current) => ({ ...current, [key]: value }));
    }
    setPresetId('custom');
  };

  const setPaletteColor = (index, color) => {
    const update = (current) => current.map((item, i) => i === index ? color : item);
    if (isWave) setWavePalette(update);
    else setDropPalette(update);
    setPaletteOptions((current) => ({ ...current, [typeId]: { ...current[typeId], preset: 'custom' } }));
  };

  const setMainColor = (color, preset = 'custom') => {
    const rgb = parseColor(color);
    if (!rgb) return;
    const palette = createPalette(rgb, color);
    if (isWave) setWavePalette(palette);
    else setDropPalette(palette);
    setPaletteOptions((current) => ({ ...current, [typeId]: { preset, baseColor: color } }));
  };

  const applyColorPreset = (id) => {
    if (id === 'original') {
      if (isWave) setWavePalette([...initialWavePalette]);
      else setDropPalette([...initialDropPalette]);
      setPaletteOptions((current) => ({ ...current, [typeId]: { preset: 'original', baseColor: isWave ? '#ffd36c' : '#8f16d1' } }));
      return;
    }
    const preset = colorPresets.find((item) => item.id === id);
    if (preset?.palette) {
      if (isWave) setWavePalette([...preset.palette]);
      else setDropPalette([...preset.palette]);
      setPaletteOptions(current => ({ ...current, [typeId]: { preset: preset.id, baseColor: preset.color } }));
    } else if (preset?.color) setMainColor(preset.color, preset.id);
  };

  const exportPreset = () => {
    const content = serializePreset({ type: typeId, presetId, settings: activeSettings, palette: activePalette, colorPreset: paletteOption.preset, baseColor: paletteOption.baseColor, transition: activeTransition, lighting: activeLighting, personality, rotation: activeRotation });
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${isWave ? typeId : 'color-drop-2'}-${paletteOption.preset}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importPreset = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setImportNotice(null);
    try {
      if (file.size > 1024 * 1024) throw new Error('Файл слишком большой. Выберите пресет размером до 1 МБ');
      const preset = parsePreset(await file.text(), { schemas: presetSchemas, isColor: (color) => Boolean(parseColor(color)) });
      // Apply only after the entire file has passed validation.
      changeType(preset.type);
      viewsRef.current[preset.type].reset();
      if (preset.type === 'warm-wave') {
        setWaveSettings(preset.settings);
        setWavePalette(preset.palette);
      } else {
        setDropSettings(preset.settings);
        setDropPalette(preset.palette);
      }
      setPresetIds((current) => ({ ...current, [preset.type]: preset.presetId }));
      setPaletteOptions((current) => ({ ...current, [preset.type]: { preset: preset.colorPreset, baseColor: preset.baseColor } }));
      setTransitions((current) => ({ ...current, [preset.type]: preset.transition }));
      setLightEffects((current) => ({ ...current, [preset.type]: preset.lighting }));
      setRotations(current => ({ ...current, [preset.type]: preset.rotation }));
      setPersonalities((current) => ({ ...current, [preset.type]: preset.personality }));
      reactionsRef.current.reset(preset.personality);
      setImportNotice({ kind: 'success', text: 'Пресет загружен' });
    } catch (error) {
      setImportNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Не удалось прочитать пресет. Выберите другой файл' });
    } finally {
      setImporting(false);
    }
  };

  const applyPreset = (id) => {
    const preset = presets.find((item) => item.id === id);
    if (!preset) return;
    if (isWave) setWaveSettings({ ...preset.settings });
    else {
      setDropSettings({ ...preset.settings });
    }
    setPresetId(preset.id);
  };

  const changeType = (nextType) => {
    releaseEntity();
    setTypeId(nextType);
    setFineTuning(false);
    setEmotionPreview('auto');
  };

  const reset = () => {
    releaseEntity();
    setEmotionPreview('auto');
    activeView.reset();
    applyPreset(isWave ? 'listening' : 'drop-default');
    applyColorPreset('original');
    setTransitions((current) => ({ ...current, [typeId]: { ...(isWave ? defaultTransition : colorDrop2.transition) } }));
    setLightEffects((current) => ({ ...current, [typeId]: { ...(isWave ? defaultLighting : colorDrop2.lighting) } }));
    setPersonalities((current) => ({ ...current, [typeId]: { ...(isWave ? defaultPersonality : colorDrop2.personality) } }));
    setRotations(current => ({ ...current, [typeId]: { ...(isWave ? defaultRotation : colorDrop2.rotation) } }));
    reactionsRef.current.reset(isWave ? defaultPersonality : colorDrop2.personality);
  };

  const resetEmotion = () => {
    releaseEntity();
    musicRunRef.current++;
    playerRef.current?.stop();
    setMusicState('stopped');
    setEmotionPreview('auto');
    reactionsRef.current.reset();
  };

  const scene = isWave
    ? <WaveEntity settings={waveSettings} colors={wavePalette} transition={activeTransition} lighting={activeLighting} rotation={activeRotation} view={activeView} reactions={reactionsRef.current} />
    : <Orb className="liquid-orb" size="100%" colors={dropPalette} {...dropSettings} transition={activeTransition} lighting={activeLighting} rotation={activeRotation} view={activeView} reactions={reactionsRef.current} />;
  const interactiveScene = <div className={`entity-canvas${dragging ? ' is-rotating' : ''}`} role="button" tabIndex={0} aria-label="Коснуться сущности" aria-describedby="entity-interaction-help" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown" onPointerDown={tapEntity} onPointerMove={moveOnEntity} onPointerUp={releaseEntity} onPointerCancel={releaseEntity} onLostPointerCapture={releaseEntity} onBlur={releaseEntity} onKeyDown={tapEntity}>{scene}</div>;

  return (
    <main className="editor-shell">
      <aside className="settings-panel">
        <header className="settings-header">
          <h1>Настройки</h1>
          <Button variant="ghost" size="sm" onClick={reset}>Сбросить</Button>
        </header>

        <div className="select-fields">
          <Field className="select-field">
            <FieldLabel htmlFor="entity-type">Тип</FieldLabel>
            <Select value={typeId} onValueChange={changeType}>
              <SelectTrigger id="entity-type" placeholder="Выберите тип" />
              <SelectContent>
                {versions.map((version, index) => <SelectItem key={version.id} value={version.id} index={index}>{version.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field className="select-field">
            <FieldLabel htmlFor="entity-state">Пресет</FieldLabel>
            <Select value={presetId} onValueChange={applyPreset}>
              <SelectTrigger id="entity-state" placeholder="Выберите пресет" />
              <SelectContent>
                {presets.map((preset, index) => <SelectItem key={preset.id} value={preset.id} index={index}>{preset.label}</SelectItem>)}
                {presetId === 'custom' && <SelectItem value="custom" index={presets.length}>Свой вариант</SelectItem>}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="section-rule"><span>Характер</span><i /></div>
        <section className="palette-settings" aria-label="Настройки характера">
          <Field className="select-field">
            <FieldLabel htmlFor="temperament">Темперамент</FieldLabel>
            <Select value={personality.temperament} onValueChange={(value) => setPersonality('temperament', value)}>
              <SelectTrigger id="temperament" placeholder="Выберите характер" />
              <SelectContent>
                {temperaments.map((item,index)=><SelectItem key={item.id} value={item.id} index={index}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <p className="interaction-note">{temperaments.find(item=>item.id===personality.temperament)?.description}</p>
          <Slider variant="scrubber" label="Настроение" aria-label="Настроение" value={personality.mood} min={-1} max={1} step={.05}
            formatValue={(value)=>Math.abs(value)<.05 ? 'Ровное' : `${value<0?'Тревожно':'Довольно'} ${Math.round(Math.abs(value)*100)}%`}
            onChange={(value)=>setPersonality('mood',value)} />
          <Slider variant="scrubber" label="Сила реакций" aria-label="Сила реакций" value={personality.strength} min={0} max={2} step={.05}
            formatValue={(value)=>`${Math.round(value*100)}%`}
            onChange={(value)=>setPersonality('strength',value)} />
          <p className="interaction-note">Как сильно эмоции меняют внешний вид</p>
          <Slider variant="scrubber" label="Влияние на цвет" aria-label="Влияние на цвет" value={personality.emotionColorStrength} min={0} max={2} step={.05}
            formatValue={(value)=>`${Math.round(value*100)}%`}
            onChange={(value)=>setPersonality('emotionColorStrength',value)} />
          <Slider variant="scrubber" label="Влияние на форму" aria-label="Влияние на форму" value={personality.emotionShapeStrength} min={0} max={2} step={.05}
            formatValue={(value)=>`${Math.round(value*100)}%`}
            onChange={(value)=>setPersonality('emotionShapeStrength',value)} />
          <Slider variant="scrubber" label="Скорость отклика" aria-label="Скорость отклика" aria-describedby="emotion-response-help"
            value={personality.emotionResponseSpeed} min={.25} max={3} step={.25}
            formatValue={(value)=>`${value.toLocaleString('ru-RU',{maximumFractionDigits:2})}×`}
            onChange={(value)=>setPersonality('emotionResponseSpeed',value)} />
          <p className="interaction-note" id="emotion-response-help">Резкие неприятные стимулы вызывают быстрый отклик, тёплые чувства нарастают мягче. Возврат к фону остаётся постепенным.</p>
          <Slider variant="scrubber" label="Затухание эмоции" aria-label="Затухание эмоции" aria-describedby="emotion-decay-help"
            value={personality.emotionHalfLife} min={1} max={120} step={1}
            formatValue={(value)=>`${Math.round(value)} с`}
            onChange={(value)=>setPersonality('emotionHalfLife',value)} />
          <p className="interaction-note" id="emotion-decay-help">За это время сила эмоции уменьшается вдвое. Больше — дольше сохраняется после звука.</p>
          <Button className="fine-tune-toggle" variant="secondary" aria-expanded={emotionMapOpen} aria-controls="emotion-map" onClick={()=>setEmotionMapOpen(open=>!open)}>Карта эмоций</Button>
          {emotionMapOpen && <section id="emotion-map" className="palette-settings" aria-label="Карта эмоций">
            <Field className="emotion-preview-field">
              <FieldLabel htmlFor="emotion-preview">Предпросмотр эмоции</FieldLabel>
              <Select value={emotionPreview} onValueChange={setEmotionPreview}>
                <SelectTrigger id="emotion-preview" placeholder="Выберите эмоцию" />
                <SelectContent>
                  <SelectItem value="auto" index={0}>По поведению</SelectItem>
                  {emotionCatalog.map((item,index)=><SelectItem key={item.id} value={item.id} index={index+1}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <p className="interaction-note">Предпросмотр плавно показывает выбранную эмоцию с текущей силой реакций. Для живых реакций выберите «По поведению». Предпросмотр не сохраняется в пресете.</p>
            <dl className="emotion-map">
              {emotionCatalog.map(item=><div key={item.id}>
                <dt>{item.label}</dt><dd>{item.trigger}</dd><dd>{item.look}</dd>
              </div>)}
            </dl>
          </section>}

        </section>

        <div className="section-rule"><span>Реакции</span><i /></div>
        <section className="palette-settings" aria-label="Проверка реакций">
          <div className="reaction-switches">
            <Switch label="Реакция на касания" checked={tapEnabled} onToggle={() => setPersonality('tapResponse', !tapEnabled)} />
            <Switch label="Реакция на звук" checked={soundEnabled} onToggle={() => setPersonality('audioResponse', !soundEnabled)} />
          </div>
          <Field className="select-field">
            <FieldLabel htmlFor="test-melody">Запись</FieldLabel>
            <Select value={activeSample.id} onValueChange={changeMelody}>
              <SelectTrigger id="test-melody" placeholder="Выберите запись" />
              <SelectContent>
                {audioSamples.map((melody,index)=><SelectItem key={melody.id} value={melody.id} index={index}>{melody.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Button variant="secondary" onClick={toggleMelody} disabled={musicState === 'starting'}>
            {musicState === 'playing' ? 'Остановить запись' : musicState === 'starting' ? 'Загрузка…' : 'Включить запись'}
          </Button>
          <AudioLevel playerRef={playerRef} />
          <p className="interaction-note">Для теста настроение записей задано заранее. После прослушивания эмоция сохраняется и постепенно ослабевает. Кнопка «Сбросить эмоцию» очищает реакцию и останавливает запись.</p>
          <p className="interaction-note" aria-label="Реакция на запись">{activeSample.reaction}</p>
          <p className="sample-credit">{activeSample.credit} · <a href={activeSample.source} target="_blank" rel="noreferrer">{activeSample.sourceLabel??'Источник'}</a>{activeSample.license && <> · <a href={activeSample.license} target="_blank" rel="noreferrer">Лицензия</a></>}</p>
          <Slider variant="scrubber" label="Громкость" aria-label="Громкость" value={volume} min={0} max={1} step={.05}
            formatValue={(value)=>`${Math.round(value*100)}%`} onChange={setVolume} />
          <Slider variant="scrubber" label="Чувствительность к звуку" aria-label="Чувствительность к звуку" value={sensitivity} min={0} max={2} step={.05}
            formatValue={(value)=>`${Math.round(value*100)}%`} onChange={(value)=>setPersonality('audioSensitivity',value)} />
          <p className="interaction-note" role="status">{musicState === 'playing' ? 'Звучит запись · ' : ''}Коснитесь сущности, удерживайте касание или нажмите несколько раз, чтобы увидеть разные реакции{tapCount > 0 ? ` · Касаний: ${tapCount}` : ''}</p>
          {audioError && <p className="preset-file-notice" role="alert">{audioError}</p>}
        </section>

        <div className="section-rule"><span>{colorHeading}</span><i /></div>
        <section className="palette-settings" aria-label={colorHeading}>
          <Field className="select-field">
            <FieldLabel htmlFor="color-preset">Цвета</FieldLabel>
            <Select value={paletteOption.preset} onValueChange={applyColorPreset}>
              <SelectTrigger id="color-preset" placeholder="Выберите палитру" />
              <SelectContent>
                {colorPresets.map((preset, index) => <SelectItem key={preset.id} value={preset.id} index={index}>{preset.label}</SelectItem>)}
                {paletteOption.preset === 'custom' && <SelectItem value="custom" index={colorPresets.length}>Свой вариант</SelectItem>}
              </SelectContent>
            </Select>
          </Field>
          <ColorPickerPopover
            triggerLabel="Основной цвет"
            triggerClassName="palette-color-trigger"
            value={paletteOption.baseColor}
            onValueChange={(color) => setMainColor(color)}
          />
          <div className="palette-preview" aria-label="Подобранная палитра">
            {activePalette.map((color, index) => <span key={index} style={{ backgroundColor: color }} title={`Цвет ${index + 1}: ${color}`} />)}
          </div>
          <Button variant="ghost" size="compact" className="fine-tune-toggle" aria-expanded={fineTuning} aria-controls="fine-tune-colors" onClick={() => setFineTuning((current) => !current)}>
            {fineTuning ? 'Скрыть точную настройку' : 'Точная настройка цветов'}
          </Button>
        </section>
        {fineTuning && <section id="fine-tune-colors" className="palette-grid" aria-label="Точная настройка цветов">
          {activePalette.map((color, index) => (
            <ColorPickerPopover
              key={`${typeId}-color-${index}`}
              triggerLabel={`Цвет ${index + 1}`}
              triggerShowValue={false}
              triggerClassName="palette-color-trigger"
              value={color}
              onValueChange={(nextColor) => setPaletteColor(index, nextColor)}
            />
          ))}
        </section>}

        <div className="section-rule"><span>Смена палитры</span><i /></div>
        <section className="palette-settings" aria-label="Смена палитры">
          <Field className="select-field">
            <FieldLabel htmlFor="color-transition">Морфинг</FieldLabel>
            <Select value={activeTransition.mode} onValueChange={(mode) => setTransition('mode', mode)}>
              <SelectTrigger id="color-transition" placeholder="Выберите морфинг" />
              <SelectContent>
                {transitionModes.map((mode, index) => <SelectItem key={mode.id} value={mode.id} index={index}>{mode.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Slider variant="scrubber" label="Длительность перехода" aria-label="Длительность перехода"
            value={activeTransition.duration} min={0.4} max={2.4} step={0.1}
            formatValue={(value) => `${value.toFixed(1).replace('.', ',')} с`}
            onChange={(value) => setTransition('duration', value)} />
          <Slider variant="scrubber" label="Сила морфинга" aria-label="Сила морфинга"
            value={activeTransition.strength} min={0} max={2} step={0.05}
            formatValue={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => setTransition('strength', value)} />
          <Button variant="secondary" onClick={previewMorph}>Показать морфинг</Button>
        </section>

        <div className="section-rule"><span>Вращение</span><i /></div>
        <section className="palette-settings" aria-label="Вращение">
          <Switch label="Автовращение" checked={activeRotation.enabled} onToggle={() => setRotation('enabled', !activeRotation.enabled)} />
          <Field className="select-field">
            <FieldLabel htmlFor="rotation-axis">Ось вращения</FieldLabel>
            <Select value={activeRotation.axis} onValueChange={axis => setRotation('axis', axis)}>
              <SelectTrigger id="rotation-axis" placeholder="Выберите ось" />
              <SelectContent>
                {rotationAxes.map((axis, index) => <SelectItem key={axis.id} value={axis.id} index={index}>{axis.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Slider variant="scrubber" label="Скорость вращения" aria-label="Скорость вращения"
            value={activeRotation.speed} min={0} max={60} step={1}
            formatValue={value => `${Math.round(value)}°/с`} onChange={value => setRotation('speed', value)} />
          <p className="interaction-note" id="entity-interaction-help">Зажмите сущность и перетаскивайте, чтобы повернуть. Короткое нажатие — касание. Можно поворачивать и стрелками на клавиатуре</p>
        </section>

        <div className="section-rule"><span>Материал</span><i /></div>
        <section className="tuning-grid" aria-label="Настройки материала">
          {controls.map((control) => (
            <Field className="tuning-field" key={control.id}>
              <Slider
                variant="scrubber"
                label={control.label}
                aria-label={control.label}
                value={activeSettings[control.id]}
                min={control.min}
                max={control.max}
                step={control.step ?? 1}
                formatValue={control.format}
                onChange={(value) => setControl(control.id, value)}
              />
            </Field>
          ))}
        </section>
        <div className="section-rule"><span>Световые эффекты</span><i /></div>
        <section className="palette-settings" aria-label="Световые эффекты">
          <Field className="select-field">
            <FieldLabel htmlFor="light-effect">Эффект</FieldLabel>
            <Select value={activeLighting.style} onValueChange={(style) => setLighting('style', style)}>
              <SelectTrigger id="light-effect" placeholder="Выберите эффект" />
              <SelectContent>
                {lightEffectPresets.map((effect, index) => <SelectItem key={effect.id} value={effect.id} index={index}>{effect.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          {activeLighting.style !== 'off' && lightingControls.filter(control => activeLighting.style !== 'circular' || control.id !== 'rotation').map((control) => (
            <Slider key={control.id} variant="scrubber" label={control.label} aria-label={control.label}
              value={activeLighting[control.id]} min={control.min} max={control.max} step={control.step}
              formatValue={(value) => control.id === 'rotation' ? `${Math.round(value)}°` : `${Math.round(value * 100)}%`}
              onChange={(value) => setLighting(control.id, value)} />
          ))}
        </section>
        <div className="preset-file-actions">
          <input ref={importInputRef} type="file" accept=".json,application/json" hidden aria-label="Файл пресета" onChange={importPreset} />
          <Button variant="secondary" disabled={importing} onClick={() => importInputRef.current?.click()}>{importing ? 'Загрузка…' : 'Загрузить пресет'}</Button>
          <Button variant="secondary" onClick={exportPreset}>Сохранить пресет</Button>
        </div>
        {importNotice && <p className="preset-file-notice" role={importNotice.kind === 'error' ? 'alert' : 'status'}>{importNotice.text}</p>}
        {isWave && <p className="spectrum-note">Холодная палитра смещается к синему и красному, теплая — к желтому и белому</p>}
      </aside>

      <section className="entity-preview" aria-label="Сцена с сущностью">
        <div className="scene-content">{interactiveScene}</div>
        <div className="preview-actions">
          <Button variant="secondary" size="sm" onClick={() => activeView.reset()}>Сбросить ракурс</Button>
        </div>
        <EntityStatus reactions={reactionsRef.current} onReset={resetEmotion} />
      </section>
    </main>
  );
}

// Reuse the root during Vite updates instead of remounting the whole editor.
const root = import.meta.hot?.data.root ?? createRoot(document.getElementById('root'));
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(
  <FluidRoot><App /></FluidRoot>,
);
