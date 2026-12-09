export type LatLng = { latitude: number; longitude: number };

export type Room = { id: string; name: string; x: number; y: number; w: number; h: number };

export type House = { latitude: number; longitude: number; border: LatLng[] | null; rooms: Room[] };

export type Member = {
  id: string;
  name: string;
  color: string;
  photo: string; // small base64 data URI or ''
  house: House | null;
  pushToken: string | null;
  joined: number;
};

export type QuestStatus = 'open' | 'submitted' | 'done';
export type Where = 'map' | 'house' | 'none';

export type Quest = {
  id: string;
  title: string;
  details: string;
  kind: string;
  where: Where;
  latitude: number | null;
  longitude: number | null;
  houseOf: string | null;
  roomId: string | null;
  by: string;
  for: string; // member id or 'any'
  status: QuestStatus;
  proof: { by: string; img: string; note: string; at: number } | null;
  denied: { by: string; note: string; at: number } | null;
  reviewer: string | null;
  created: number;
};

export type Reward = {
  id: string;
  text: string;
  quests: string[];
  by: string;
  for: string;
  claimed: boolean;
  claimedBy: string | null;
  created: number;
};

export type GroupMeta = { code: string; name: string; owner: string; banned: string[]; created: number };

export type Profile = { name: string; color: string; photo: string; groups: { code: string; name: string }[]; last: string | null };
