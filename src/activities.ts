// MET-based calorie burn. kcal = MET × bodyweight(kg) × hours.
// METs are standard compendium values; burn scales with the user's current weight.
export type Activity = { name: string; met: number; cardio: boolean };

export const ACTIVITIES: Activity[] = [
  // Cardio
  { name: 'Walking (3 mph)', met: 3.5, cardio: true },
  { name: 'Walking, brisk (4 mph)', met: 5.0, cardio: true },
  { name: 'Walking the dog', met: 3.0, cardio: true },
  { name: 'Hiking', met: 6.0, cardio: true },
  { name: 'Jogging (5 mph)', met: 8.3, cardio: true },
  { name: 'Running (6 mph / 10 min mi)', met: 9.8, cardio: true },
  { name: 'Running (7.5 mph / 8 min mi)', met: 11.8, cardio: true },
  { name: 'Cycling, moderate', met: 8.0, cardio: true },
  { name: 'Cycling, vigorous', met: 10.0, cardio: true },
  { name: 'Stationary bike', met: 7.0, cardio: true },
  { name: 'Elliptical', met: 5.0, cardio: true },
  { name: 'Rowing machine', met: 7.0, cardio: true },
  { name: 'Stair climber', met: 9.0, cardio: true },
  { name: 'Jump rope', met: 11.0, cardio: true },
  { name: 'Swimming', met: 8.0, cardio: true },
  { name: 'HIIT', met: 8.0, cardio: true },
  { name: 'Basketball', met: 6.5, cardio: true },
  { name: 'Soccer', met: 7.0, cardio: true },
  { name: 'Tennis', met: 7.3, cardio: true },
  { name: 'Dancing', met: 5.0, cardio: true },
  // Strength / other
  { name: 'Weightlifting, general', met: 3.5, cardio: false },
  { name: 'Weightlifting, vigorous', met: 6.0, cardio: false },
  { name: 'Bodyweight circuit', met: 5.0, cardio: false },
  { name: 'Yoga', met: 2.5, cardio: false },
  { name: 'Stretching / mobility', met: 2.3, cardio: false },
  { name: 'Housework / chores', met: 3.3, cardio: false },
  { name: 'Yard work', met: 4.0, cardio: false },
];

const LB_PER_KG = 2.2046226218;
// Calories burned for an activity. weightLb = current bodyweight.
export const burnKcal = (met: number, minutes: number, weightLb: number) =>
  Math.round(met * (weightLb / LB_PER_KG) * (minutes / 60));

// Minutes of an activity needed to burn a target number of calories.
export const minutesFor = (met: number, targetKcal: number, weightLb: number) => {
  const perMin = (met * (weightLb / LB_PER_KG)) / 60;
  return perMin > 0 ? Math.round(targetKcal / perMin) : 0;
};

// Calories burned from steps, scaled by bodyweight (net walking burn ≈ 0.00043 kcal
// per step per kg). ~10k steps at 180 lb ≈ 350 cal.
export const stepsBurnKcal = (steps: number, weightLb: number) =>
  Math.round(steps * (weightLb / LB_PER_KG) * 0.00043);

export const searchActivities = (q: string) => {
  const f = q.trim().toLowerCase();
  if (!f) return ACTIVITIES;
  const words = f.split(/\s+/).filter(Boolean);
  return ACTIVITIES.filter((a) => words.every((w) => a.name.toLowerCase().includes(w)));
};
