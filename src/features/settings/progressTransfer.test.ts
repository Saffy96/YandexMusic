import { describe, expect, it } from 'vitest';
import { parseProgressExport } from './progressTransfer';

const validExport = {
  format: 'pdd-trainer-progress',
  version: 1,
  exportedAt: '2026-08-02T10:00:00.000Z',
  questionProgress: [],
  examAttempts: [],
  appState: [],
};

describe('parseProgressExport', () => {
  it('принимает экспорт поддерживаемой версии', () => {
    expect(parseProgressExport(JSON.stringify(validExport))).toEqual(
      validExport,
    );
  });

  it('отклоняет повреждённый JSON', () => {
    expect(() => parseProgressExport('{')).toThrow('JSON');
  });

  it('отклоняет неизвестный формат', () => {
    expect(() =>
      parseProgressExport(JSON.stringify({ ...validExport, version: 2 })),
    ).toThrow('Неверный формат');
  });
});
