const NATURE_TABLE = {
  'atk': { 'atk': 'Hardy', 'def': 'Lonely', 'spe': 'Brave', 'spa': 'Adamant', 'spd': 'Naughty' },
  'def': { 'atk': 'Bold', 'def': 'Docile', 'spe': 'Relaxed', 'spa': 'Impish', 'spd': 'Lax' },
  'spe': { 'atk': 'Timid', 'def': 'Hasty', 'spe': 'Serious', 'spa': 'Jolly', 'spd': 'Naive' },
  'spa': { 'atk': 'Modest', 'def': 'Mild', 'spe': 'Quiet', 'spa': 'Bashful', 'spd': 'Rash' },
  'spd': { 'atk': 'Calm', 'def': 'Gentle', 'spe': 'Sassy', 'spa': 'Careful', 'spd': 'Quirky' },
};

const NATURE_NAMES = Object.values(NATURE_TABLE).flatMap(obj => Object.values(obj));
