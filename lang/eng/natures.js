const NATURE_TABLE = {
  'atk': { 'atk': 'Hardy', 'def': 'Lonely', 'spa': 'Adamant', 'spd': 'Naughty', 'spe': 'Brave' },
  'def': { 'atk': 'Bold', 'def': 'Docile', 'spa': 'Impish', 'spd': 'Lax', 'spe': 'Relaxed' },
  'spa': { 'atk': 'Modest', 'def': 'Mild', 'spa': 'Bashful', 'spd': 'Rash', 'spe': 'Quiet' },
  'spd': { 'atk': 'Calm', 'def': 'Gentle', 'spa': 'Careful', 'spd': 'Quirky', 'spe': 'Sassy' },
  'spe': { 'atk': 'Timid', 'def': 'Hasty', 'spa': 'Jolly', 'spd': 'Naive', 'spe': 'Serious' },
};

const NATURE_NAMES = Object.values(NATURE_TABLE).flatMap(obj => Object.values(obj)).sort();
