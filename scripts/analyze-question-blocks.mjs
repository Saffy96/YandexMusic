import { readFile } from 'node:fs/promises';

const path = new URL('../public/data/questions-abm-2026.json', import.meta.url);
const database = JSON.parse(await readFile(path, 'utf8'));
const questions = database.questions;
const byBlock = new Map();
const topicBlocks = new Map();
const topicQuestions = new Map();
const withoutTopics = [];
const suspiciousBlocks = [];
const positionalOnly = [];

for (const question of questions) {
  byBlock.set(
    question.blockNumber,
    (byBlock.get(question.blockNumber) ?? 0) + 1,
  );
  if (
    !Number.isInteger(question.blockNumber) ||
    question.blockNumber < 1 ||
    question.blockNumber > 4
  ) {
    suspiciousBlocks.push(question.id);
  }
  if (!Array.isArray(question.topics) || question.topics.length === 0)
    withoutTopics.push(question.id);
  if (
    question.examBlockId === undefined &&
    (!Array.isArray(question.topicIds) || question.topicIds.length === 0) &&
    question.blockNumber === Math.ceil(question.questionNumber / 5)
  ) {
    positionalOnly.push(question.id);
  }
  for (const topic of question.topics ?? []) {
    if (!topicBlocks.has(topic)) topicBlocks.set(topic, new Set());
    if (!topicQuestions.has(topic)) topicQuestions.set(topic, new Set());
    topicBlocks.get(topic).add(question.blockNumber);
    topicQuestions.get(topic).add(question.id);
  }
}

console.log('Блоки:');
for (const [block, count] of [...byBlock].sort(
  ([left], [right]) => left - right,
)) {
  const topics = [...topicBlocks]
    .filter(([, blocks]) => blocks.has(block))
    .map(([topic]) => topic)
    .sort();
  console.log(`  ${block}: ${count} вопросов; тем: ${topics.length}`);
  console.log(`    ${topics.join(', ')}`);
}
console.log('\nТемы в нескольких блоках:');
for (const [topic, blocks] of [...topicBlocks]
  .filter(([, blocks]) => blocks.size > 1)
  .sort(([a], [b]) => a.localeCompare(b, 'ru'))) {
  console.log(`  ${topic}: блоки ${[...blocks].sort().join(', ')}`);
}
console.log(
  `\nВопросы без темы (${withoutTopics.length}): ${withoutTopics.join(', ') || 'нет'}`,
);
console.log(
  `Подозрительный blockNumber (${suspiciousBlocks.length}): ${suspiciousBlocks.join(', ') || 'нет'}`,
);
console.log('\nДоступно дополнительных вопросов по теме:');
for (const [topic, ids] of [...topicQuestions].sort(([a], [b]) =>
  a.localeCompare(b, 'ru'),
)) {
  console.log(`  ${topic}: ${Math.max(0, ids.size - 1)}`);
}
console.log(
  `\nТолько позиционная классификация (${positionalOnly.length}): ${positionalOnly.join(', ')}`,
);
