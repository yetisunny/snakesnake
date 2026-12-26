import { Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../src/config/fighters';
import { CRASH_ACTS } from '../src/config/crashes';
import { PROGRAM } from '../src/render/crashes/program';
import { ACTS, CrashShow } from '../src/render/crashes/show';
import { Effects } from '../src/render/effects';
import { buildFighterRig, type FighterRig } from '../src/render/fighterRig';
import { createArena } from '../src/sim/arena';

const STEP = 1 / 60;

/** Where every part of the body is, and what it is attached to. */
function layout({ body }: FighterRig) {
  const parts: unknown[] = [];
  body.traverse((part: Object3D) => {
    const { position, quaternion, scale, parent } = part;
    parts.push([parent?.id, position.toArray(), quaternion.toArray(), scale.toArray()]);
  });
  return new Set(parts.map((part) => JSON.stringify(part)));
}

function crashSite(fighter = 0, height = 0) {
  const arena = createArena('MEDIUM');
  const [planet] = arena.planets;
  const rig = buildFighterRig(FIGHTERS[fighter].id, 0xffffff);
  rig.root.position.copy(planet.center);
  rig.root.position.y += planet.radius + height;
  return { rig, show: new CrashShow(rig, arena, new Effects(), 0xffffff) };
}

describe('CrashShow', () => {
  it('has many crashes, none of which takes too long', () => {
    expect(ACTS.length).toBe(CRASH_ACTS);
    expect(new Set(ACTS.map(({ name }) => name)).size).toBe(ACTS.length);
    for (const { seconds } of ACTS) expect(seconds).toBeLessThanOrEqual(2.5);
  });

  it('has a word for every crash, and plays each of its sounds once', () => {
    expect(Object.keys(PROGRAM).sort()).toEqual(ACTS.map(({ name }) => name).sort());
    const arena = createArena('MEDIUM');
    const rig = buildFighterRig(FIGHTERS[0].id, 0xffffff);
    rig.root.position.copy(arena.planets[0].center);
    rig.root.position.y += arena.planets[0].radius;
    const heard: string[] = [];
    const show = new CrashShow(rig, arena, new Effects(), 0xffffff, (sound) => heard.push(sound));
    for (const act of ACTS) {
      heard.length = 0;
      show.start(act);
      const { word, delay } = show.text;
      expect(word.length, act.name).toBeLessThanOrEqual(24);
      expect(delay).toBeLessThan(show.duration - 0.35);
      while (show.playing) show.update(STEP);
      const { sounds } = PROGRAM[act.name];
      expect(heard, act.name).toEqual(sounds.map(([, sound]) => sound));
    }
  });

  it('puts every fighter back together, also when it is cut short', () => {
    FIGHTERS.forEach((_, i) => {
      const { rig, show } = crashSite(i);
      const before = layout(rig);
      const { length } = rig.root.children;
      for (const act of ACTS) {
        for (const share of [1.05, 0.5]) {
          show.start(act);
          const seconds = show.duration * share;
          for (let t = 0; t < seconds; t += 1 / 30) show.update(1 / 30);
          expect(show.playing).toBe(share < 1);
          show.stop();
          // Riding sets the fuel and bends the limbs in every frame.
          rig.setFuel(100);
          for (const limb of [...rig.arms, ...rig.legs]) limb.middle.rotation.set(0, 0, 0);
          expect(layout(rig), act.name).toEqual(before);
          expect(rig.root.children, act.name).toHaveLength(length);
        }
      }
    });
  });

  it.each(ACTS.map((act) => [act.name, act] as const))('moves without jumps: %s', (_, act) => {
    for (const height of [0, 6]) {
      const { rig, show } = crashSite(0, height);
      show.start(act);
      const last = new Vector3();
      const middle = new Vector3();
      const focus = show.focus(new Vector3());
      const lastFocus = focus.clone();
      let seen = false;
      for (let t = 0; t < show.duration - STEP; t += STEP) {
        show.update(STEP);
        rig.body.localToWorld(middle.set(0, 0.85, 0));
        expect(middle.toArray().every(Number.isFinite)).toBe(true);
        if (seen && rig.body.visible) {
          // Whoever flies off to space is allowed to be fast.
          const limit = ['space', 'cannon', 'golf'].includes(act.name) ? 3.2 : 1.6;
          expect(middle.distanceTo(last), `at ${t.toFixed(2)}, from ${height}`).toBeLessThan(limit);
        }
        expect(show.focus(focus).distanceTo(lastFocus)).toBeLessThan(3.2);
        lastFocus.copy(focus);
        last.copy(middle);
        seen = rig.body.visible;
      }
    }
  });
});
