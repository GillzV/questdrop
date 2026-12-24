export type LatLng = { latitude: number; longitude: number };

export type Room = { id: string; name: string; x: number; y: number; w: number; h: number };

/** Old single-house format (kept so older data can be migrated into Places). */
export type House = { latitude: number; longitude: number; border: LatLng[] | null; rooms: Room[] };

export type PlaceKind = 'home' | 'work' | 'gym' | 'school' | 'other';
export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  latitude: number;
  longitude: number;
  border: LatLng[] | null;
  rooms: Room[];
  members: string[]; // who lives / belongs here
  createdBy: string;
  created: number;
};

export type Member = {
  id: string;
  name: string;
  color: string;
  photo: string;
  house: House | null; // legacy
  pushToken: string | null;
  joined: number;
  invite?: string | null;
  alertsOff?: boolean; // member opted out of pings/pranks // invite code used to join (checked by security rules)
  bodyLb?: number | null; // current bodyweight (lb), published for leaderboards unless the member hides it
  startLb?: number | null; // starting weight (lb), for the weight-loss boards
};

export type QuestStatus = 'open' | 'submitted' | 'done';
export type Where = 'map' | 'house' | 'none'; // 'house' = a Place

export type Proof = { by: string; img: string; video: string | null; note: string; at: number };

export type Quest = {
  id: string;
  title: string;
  details: string;
  kind: string;
  where: Where;
  latitude: number | null;
  longitude: number | null;
  houseOf: string | null; // place id when where === 'house'
  roomId: string | null;
  by: string;
  for: string;
  status: QuestStatus;
  proof: Proof | null;
  denied: { by: string; note: string; at: number } | null;
  reviewer: string | null;
  doneAt?: number | null;
  editedAt?: number | null;
  spot?: string | null; // store/business the pin is at, e.g. Starbucks
  list?: ChecklistItem[] | null; // optional checklist, e.g. a shopping list
  image?: string | null; // optional attached photo (small data URI), e.g. a photo of a list
  created: number;
};

export type RewardStatus = 'open' | 'claimed' | 'delivered';
export type Reward = {
  id: string;
  text: string;
  quests: string[];
  by: string; // who gives the reward
  for: string;
  claimed: boolean; // kept for older data
  claimedBy: string | null;
  status?: RewardStatus;
  claimedAt?: number | null;
  delivery?: { img: string; video: string | null; note: string; at: number } | null;
  created: number;
};

export type GroupMeta = { code: string; name: string; owner: string; banned: string[]; admins?: string[]; created: number };

export type Invite = { code: string; groupId: string; groupName: string; createdBy: string; expiresAt: number };

export type Profile = {
  name: string;
  color: string;
  photo: string;
  groups: { code: string; name: string }[]; // code = group id
  last: string | null;
  customExercises?: string[];
  unit?: 'lb' | 'kg';
  calorieGoal?: number;
  shareLocation?: boolean;
  historyPausedUntil?: number | null;
  trollCode?: string | null; // owner's secret code to fire the virus prank // 0/null = recording; Infinity-like big number = until resumed
  // Weight tracking (all private, stored per-user). Weights are canonical in lb.
  startWeight?: number | null; // lb — the day-one weight you started at
  goalWeight?: number | null; // lb — target
  heightIn?: number | null; // total inches, for BMI/BMR
  birthYear?: number | null; // for BMR age
  sex?: 'm' | 'f' | null; // for BMR formula
  hideWeight?: boolean; // hide my weight from the group leaderboards (default: shared)
  usdaKey?: string | null; // optional free USDA FoodData Central API key for richer food search
  geminiKey?: string | null; // optional free Google Gemini API key for AI meal photo scan
  geminiModel?: 'fast' | 'balanced' | 'best'; // scan model: most scans/day vs best accuracy
  activity?: number | null; // TDEE activity multiplier (1.2 sedentary … 1.725 very active)
  planRate?: number | null; // chosen weight-loss plan in lb/week (1 or 2); null = none picked
  customCal?: number | null; // custom daily calorie target for the no-floor "visualize" plan
  mealPicks?: string[]; // meal-planner: foods you like (CATALOG ids) to build diets from
  mealCount?: number; // meal-planner: meals per day (1–6)
  dietGoal?: string; // nutrition goal: cut2 | cut | recomp | maintain | leanbulk | bulk
  myRecipes?: UserRecipe[]; // user-created recipes (ingredients + steps + macros)
};

export type RecipeItem = {
  name: string; per: '100g' | 'serving'; cal: number; p: number; c: number; f: number;
  gramsPerServing: number | null; amount: number; unit: string;
};

export type UserRecipe = {
  id: string;
  name: string;
  emoji?: string;
  ingredients: string[]; // display lines
  steps: string[];
  kcal?: number; p?: number; c?: number; f?: number;
  servings?: number;
  totalGrams?: number; // optional: total cooked weight, so you can log by grams eaten instead of by serving
  items?: RecipeItem[]; // structured ingredients (for macro auto-calc + editing)
  image?: string; // thumbnail URL (from an imported video link)
  source?: string; // original link it was imported from
  folder?: string; // optional folder/collection name
};

// Private weight log entry. lb is canonical; display converts per profile.unit.
export type WeightEntry = { id: string; at: number; lb: number; note?: string };

// Private logged exercise (calorie burn), netted against the day's intake.
export type Exercise = { id: string; day: string; name: string; minutes: number; met: number; kcal: number; at: number };

// Daily step count (id = the day). source: 'manual' or a health platform later.
export type StepDay = { id: string; day: string; count: number; source?: string; at: number };

export type ChecklistItem = { id: string; text: string; done: boolean; by: string; doneAt?: number | null; doneBy?: string | null };
export type Checklist = { id: string; title: string; items: ChecklistItem[]; private: boolean; createdBy: string; created: number };

export type WorkoutSet = { exercise: string; weight: number; reps: number };
export type Workout = { id: string; by: string; at: number; unit: 'lb' | 'kg'; sets: WorkoutSet[]; note: string; img?: string; pr?: boolean };

export type FoodEntry = {
  id: string;
  day: string; // YYYY-MM-DD local
  meal: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servings: number;
  amount?: number;
  unit?: string;
  barcode: string | null;
  at: number;
  // Extended nutrients (optional): fiber/sugar in g; sodium/potassium/calcium in mg; iron in mg; vitC in mg; vitD in mcg.
  fiber?: number; sugar?: number; sodium?: number; potassium?: number; calcium?: number; iron?: number; vitC?: number; vitD?: number;
};
// Nutrient keys beyond the core macros, shared across food types.
export type Micros = { fiber?: number; sugar?: number; sodium?: number; potassium?: number; calcium?: number; iron?: number; vitC?: number; vitD?: number };
// Saved foods store the base macros so re-adding can rescale by amount+unit.
export type SavedFood = {
  id: string;
  name: string;
  per: '100g' | 'serving';
  cal: number; p: number; c: number; f: number;
  gramsPerServing?: number | null;
  barcode: string | null;
  by?: string;
} & Micros;

export type TrackPoint = { lat: number; lng: number; t: number; mph: number };
export type Trip = {
  id: string;
  by: string;
  startAt: number;
  endAt: number;
  miles: number;
  maxMph: number;
  avgMph: number;
  points: TrackPoint[];
  marks: { mph: number; t: number }[]; // first time hitting 25/45/65/80/100
  saved?: boolean;
  savedName?: string | null;
};
export type Visit = { id: string; by: string; latitude: number; longitude: number; placeId: string | null; arrivedAt: number; leftAt: number | null; saved?: boolean; savedName?: string | null };
export type AlertKind = 'ping' | 'virus';
export type Alert = { id: string; to: string; by: string; kind: AlertKind; at: number; msg?: string | null };
export type Live = { id: string; latitude: number; longitude: number; mph: number; at: number; battery: number | null; driving: boolean };
