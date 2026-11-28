// Per-game configuration for the Family Arcade kit (shared/*.js reads only this object).
import { VERSION } from './version.js';

export default {
  id: 'gem-catcher', // repo/folder name; storage prefix becomes familyArcade:gem-catcher:
  brand: 'Gemfall',
  tagline: 'Catch the sparkle. Dodge the rocks.',
  version: VERSION,
  repo: 'lance6x5/gem-catcher', // feedback links + license link
  counter: { owner: 'lance6x5' }, // visit counter key: lance6x5.github.io/gem-catcher (false to disable)
  // Keys the smoke test presses: Space starts the selected mode (Endless by default), arrows steer.
  smoke: { keys: ['Space', 'ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft'] },
  theme: {
    bg: '#0a0f2c',
    bg2: '#141b4a',
    surface: '#202a6b',
    text: '#f5f7ff',
    muted: '#b9c1ea',
    accent: '#7c4dff', // amethyst
    accent2: '#2de2c0', // emerald mint
    accent3: '#ffc93c', // star gold
    danger: '#ff5d6c'
  },
  howToPlay: {
    goal: 'Slide your star scoop left and right to catch falling stars and sparkly gems. Watch out for the grey space rocks! Catch lots in a row for a combo, and grab the glowing x2 and x3 orbs to multiply your points.',
    keyboard: [
      ['← → (or A D)', 'Move the scoop'],
      ['← → on the start screen', 'Choose Endless or Time Attack'],
      ['Space / Enter', 'Start'],
      ['P / Esc', 'Pause']
    ],
    touch: [
      ['Drag anywhere', 'Move the scoop (it follows your finger)'],
      ['Tap a mode card', 'Start Endless or Time Attack'],
      ['Enable tilt', 'Steer by tilting your phone or tablet (if it has a tilt sensor)'],
      ['Pause button', 'Pause']
    ],
    kid: 'A wider scoop, slower items, fewer rocks and 5 hearts in Endless. A rock bump only stuns you for a moment in Time Attack.',
    pro: 'A narrower scoop, faster items, more rocks and only 3 hearts. Everything speeds up as you go.',
    tips: [
      'Endless: play until your hearts run out. Time Attack: score as much as you can in 60 seconds (a rock costs 20 points and your combo).',
      'Every 5 catches in a row raises your combo multiplier, up to x5. Letting a star or gem fall resets it.',
      'Stars are worth 10, gems 25. x2 and x3 orbs multiply everything for 8 seconds.',
      'Best scores are saved for each mode and each difficulty.'
    ]
  }
};
