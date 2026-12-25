export const MAX_PLAYERS = 6;

export interface PlayerColor {
  hex: number;
  css: string;
}

/** One colour per slot. */
export const PLAYER_COLORS: readonly PlayerColor[] = [
  { hex: 0x00f0ff, css: '#00f0ff' },
  { hex: 0xff3b6b, css: '#ff3b6b' },
  { hex: 0x39ff14, css: '#39ff14' },
  { hex: 0xffb800, css: '#ffb800' },
  { hex: 0xb84dff, css: '#b84dff' },
  { hex: 0xff6a00, css: '#ff6a00' },
];
