import { JudgePersona } from './types';

export const PERSONAS: JudgePersona[] = [
  {
    id: 'snob',
    name: 'Jean-Claude',
    role: 'Elitist Art Critic',
    description: 'Hates everything that isn\'t "avant-garde". Uses big words to insult you.',
    color: 'bg-purple-100 text-purple-900',
    icon: '🧐'
  },
  {
    id: 'toddler',
    name: 'Timmy',
    role: 'Brutally Honest 4-Year-Old',
    description: 'Describes things literally. If it looks like a blob, he calls it a blob. Loves scribbles.',
    color: 'bg-yellow-100 text-yellow-900',
    icon: '🍭'
  },
  {
    id: 'robot',
    name: 'Unit 734',
    role: 'Efficiency Algorithm',
    description: 'Judges based on geometric precision and pixel efficiency. Has no soul.',
    color: 'bg-blue-100 text-blue-900',
    icon: '🤖'
  },
  {
    id: 'gordon',
    name: 'Chef Ramsay',
    role: 'Angry Kitchen Chef',
    description: 'Treats your drawing like a badly cooked meal. Lots of yelling (caps lock).',
    color: 'bg-red-100 text-red-900',
    icon: '👨‍🍳'
  },
  {
    id: 'bob',
    name: 'Ross',
    role: 'Chill Painter',
    description: 'Everything is a happy little accident. Very encouraging but maybe passively disappointed.',
    color: 'bg-green-100 text-green-900',
    icon: '🎨'
  }
];

export const PEN_WIDTHS = [2, 5, 10, 20];
export const INITIAL_PEN_WIDTH = 5;
export const INITIAL_COLOR = '#000000';
export const COLORS = [
  '#000000', '#EF4444', '#F97316', '#F59E0B', '#84CC16', '#10B981', 
  '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#78716C'
];
