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
  // No `theme` here on purpose: the light and dark cabinet colours live in style.css (prefers-color-scheme),
  // and the kit would otherwise pin the old colours as inline styles.
  howToPlay: {
    goal: 'Slide the velvet tray left and right to catch the falling gems. Keep clear of the grey rocks! Catch several in a row for a combo, and grab a brass loupe to multiply your points. Every gem you catch goes into your collection drawer.',
    keyboard: [
      ['← → (or A D)', 'Move the tray'],
      ['← → on the start screen', 'Choose Endless or Time Attack'],
      ['Space / Enter', 'Start'],
      ['P / Esc', 'Pause']
    ],
    touch: [
      ['Drag anywhere', 'Move the tray (it follows your finger)'],
      ['Tap a game', 'Start Endless or Time Attack'],
      ['Enable tilt', 'Steer by tilting your phone or tablet (if it has a tilt sensor)'],
      ['Pause button', 'Pause']
    ],
    kid: 'A wider tray, slower falls, fewer rocks and 5 hearts in Endless. A rock only slows you for a moment in Time Attack.',
    pro: 'A narrower tray, faster falls, more rocks (some drift sideways) and only 3 hearts. Everything speeds up as you go.',
    tips: [
      'Smooth cabochons (amber, opal) are worth 10 points; cut gems (emerald, ruby, sapphire, diamond) 25.',
      'A dark shadow on the velvet shows where a rock will land.',
      'Every 5 catches in a row raises your combo, up to ×5. Letting a gem fall resets it.',
      'A ×2 or ×3 loupe multiplies everything for 8 seconds.',
      'Endless: play until your hearts run out. Time Attack: 60 seconds, and a rock costs 20 points and your combo.',
      'Best scores are kept for each game and each difficulty, and your cabinet keeps every gem you have ever caught.'
    ]
  }
};
