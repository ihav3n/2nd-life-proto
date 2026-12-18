import assert from 'node:assert/strict';
import test from 'node:test';
import { readIdentity, validateAnswer } from '../src/features/account/identity.js';

test('the local profile stores only a complete demo identity or a guest name', () => {
  const account = { provider: 'email', email: 'mail+demo@example.org', name: 'Аня', age: 20 };
  assert.deepEqual(readIdentity({ ...account, code: '123456' }), account);
  assert.deepEqual(readIdentity({ ...account, age: '20' }), { name: 'Аня' });
  assert.deepEqual(readIdentity({ ...account, provider: 'unknown' }), { name: 'Аня' });
  assert.deepEqual(readIdentity({ name: ' Аня ' }), { name: 'Аня' });
  assert.deepEqual(readIdentity({ name: 'Аня', pronouns: 'она/её' }), { name: 'Аня', pronouns: 'она/её' });
  assert.deepEqual(readIdentity({ name: 'Аня', pronouns: 'invalid' }), { name: 'Аня' });
  for (const invalid of [null, {}, { name: 25 }, { name: '   ' }]) assert.deepEqual(readIdentity(invalid), {});
});

test('signup validates the email, code, age and name', () => {
  for (const input of ['a@', 'abc', '@mail.com', 'a@b..c', 'a @mail.org']) assert.ok(validateAnswer('email', input));
  for (const input of ['0', '1.5', '-1', '121', '']) assert.ok(validateAnswer('age', input));
  for (const input of ['1', '120']) assert.equal(validateAnswer('age', input), '');
  for (const input of ['123456', '000000', '018572']) assert.equal(validateAnswer('code', input), '');
  for (const input of ['', '12345', '1234567', '12345a', '12 345']) assert.ok(validateAnswer('code', input));
  assert.ok(validateAnswer('name', 'я'.repeat(49)));
});
