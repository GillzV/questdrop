// [id, icon, default title, default details]
export const KINDS: [string, string, string, string][] = [
  ['cardio', 'run', '1 hour cardio', 'Get your heart rate up for a full 60 minutes. Run, bike, swim — your call.'],
  ['workout', 'dumbbell', '30 minute workout', 'Strength or HIIT, 30 minutes, no skipping the cooldown.'],
  ['walk', 'walk', 'Go for a walk', 'A real walk outside. Phone in pocket.'],
  ['flowers', 'gift', 'Buy flowers', 'Something bright for the table.'],
  ['coffee', 'cup', 'Bring coffee', 'Iced americano please. I’m so sleepy.'],
  ['dinner', 'fork', 'Pick up dinner', 'Surprise me.'],
  ['date', 'heart', 'Date night', 'You plan it, I show up.'],
  ['pickup', 'car', 'Pick me up', ''],
  ['groceries', 'cart', 'Groceries', 'Check the list on the fridge.'],
  ['cleaning', 'shirt', 'Pick up dry cleaning', 'Pleaseeeeeee'],
  ['chore', 'broom', 'Clean the kitchen', 'Dishes, counters, floor.'],
  ['furniture', 'house', 'Build furniture', 'This apartment isn’t going to furnish itself.'],
];
export const kindOf = (k: string) => KINDS.find((x) => x[0] === k) || KINDS[0];

export const ROOM_NAMES = ['Kitchen', 'Living room', 'Bedroom', 'Bathroom', 'Laundry', 'Garage', 'Office', 'Yard'];
