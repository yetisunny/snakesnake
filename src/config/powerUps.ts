/** Only one kind for now. The rest of the code is ready for more. */
export type PowerUp = 'BOOST';

export interface PowerUpInfo {
  name: string;
  /** What it does, for the lobby and for whoever picks it up. */
  hint: string;
  color: number;
}

export const POWER_UPS: Readonly<Record<PowerUp, PowerUpInfo>> = {
  BOOST: { name: 'BOOST', hint: 'Extra speed for 3 seconds', color: 0xfde047 },
};

export const MAX_ITEMS = 2;
export const FIRST_ITEM_SECONDS = 7;
export const ITEM_INTERVAL_SECONDS = 13;
export const ITEM_LIFETIME_SECONDS = 18;
/** Height of an item's middle above the ground. */
export const ITEM_HEIGHT = 1.1;
export const PICKUP_DISTANCE = 1.7;
/** Items stay this far from riders and trails when they appear. */
export const ITEM_RIDER_GAP = 9;
export const ITEM_TRAIL_GAP = 2.5;

export const BOOST_SECONDS = 3;
export const BOOST_SPEED = 1.4;
