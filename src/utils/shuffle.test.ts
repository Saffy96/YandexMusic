import { describe, expect, it } from 'vitest';
import { shuffleWithSeed } from './shuffle';

describe('shuffleWithSeed', () => {
  it('стабильно перемешивает элементы для одного вопроса', () => {
    expect(shuffleWithSeed([1, 2, 3, 4], 'question-42')).toEqual(
      shuffleWithSeed([1, 2, 3, 4], 'question-42'),
    );
  });

  it('сохраняет все исходные элементы и не меняет входной массив', () => {
    const source = [1, 2, 3, 4, 5];
    const result = shuffleWithSeed(source, 'question-1');
    expect([...result].sort()).toEqual(source);
    expect(source).toEqual([1, 2, 3, 4, 5]);
  });
});
