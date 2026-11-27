import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryLoader } from '../scripts/category-preview.mjs';

const { isShowcaseReady } = categoryLoader({})('src/components/landing/showcase-quality.ts');
const base = { cover: '/c.webp', avatar: null, description: 'Decoração completa para casamentos e aniversários, com flores naturais e mobiliário próprio.' };

test('complete profiles with a photo and a real description are featured', () => {
  assert.equal(isShowcaseReady(base), true);
  assert.equal(isShowcaseReady({ ...base, cover: null, avatar: '/a.webp' }), true);
});

test('profiles without a photo are not featured on the home page', () => {
  assert.equal(isShowcaseReady({ ...base, cover: null, avatar: null }), false);
});

test('short, empty or keyboard-noise descriptions are not featured', () => {
  for (const description of ['', null, 'oieeeeeeee', 'Sou muito bom no que eu faço', 'Fotos lindasssss para o seu evento de casamento e aniversário'])
    assert.equal(isShowcaseReady({ ...base, description }), false, String(description));
});
