import { getProgressItem, setProgressItem } from '../../preview/preview-environment.js';
import { pronounOptions } from '../../shared/pronouns.js';

// The local prototype never forwards sign-in details or stores a verification code.
const key = 'emsi-demo-account';
export const codeLength = 6;

export function validateAnswer(step, input) {
  const text = input.trim();
  if (step === 'email' && (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(text) || text.length > 254)) {
    return 'Проверь адрес почты';
  }
  if (step === 'code' && (text.length !== codeLength || /\D/.test(text))) return 'Введи все 6 цифр';
  if (step === 'name' && (!text || text.length > 48)) return 'Введи имя до 48 символов';
  if (step === 'age' && (!/^[1-9]\d{0,2}$/.test(text) || Number(text) > 120)) return 'Укажи возраст от 1 до 120 лет';
  return '';
}

export function readIdentity(data) {
  if (!data || typeof data.name !== 'string' || validateAnswer('name', data.name)) return {};
  const profile = { name: data.name.trim() };
  if (data.pronouns && pronounOptions.some(([value]) => value === data.pronouns)) profile.pronouns = data.pronouns;
  if (!['google', 'apple', 'email'].includes(data.provider) || typeof data.email !== 'string'
    || validateAnswer('email', data.email) || !Number.isInteger(data.age) || validateAnswer('age', String(data.age))) {
    return profile;
  }
  return { ...profile, age: data.age, provider: data.provider, email: data.email };
}

function loadIdentity() {
  try { return readIdentity(JSON.parse(getProgressItem(key))); }
  catch { return {}; }
}

let identity = loadIdentity();
const listeners = new Set();
export function getIdentity() { return identity; }
export function subscribeIdentity(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function saveIdentity(data) {
  identity = readIdentity(data);
  try { setProgressItem(key, JSON.stringify(identity)); }
  catch { /* The profile still works in memory with browser storage disabled. */ }
  for (const notify of listeners) notify();
}
