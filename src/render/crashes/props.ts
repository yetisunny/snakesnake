import { ADVENTURE_PROPS } from './adventureProps';
import { ANIMAL_PROPS } from './animalProps';
import { CLASSIC_PROPS } from './classicProps';
import { FAIR_PROPS } from './fairProps';
import { FOOD_PROPS } from './foodProps';
import { GADGET_PROPS } from './gadgetProps';
import { GARDEN_PROPS } from './gardenProps';
import { HOUSE_PROPS } from './houseProps';
import { KITCHEN_PROPS } from './kitchenProps';
import { MAGIC_PROPS } from './magicProps';
import { OFFICE_PROPS } from './officeProps';
import { PARTY_PROPS } from './partyProps';
import { SPORT_PROPS } from './sportProps';
import { TOY_PROPS } from './toyProps';
import { ZOO_PROPS } from './zooProps';

const BUILDERS = {
  ...ADVENTURE_PROPS,
  ...ANIMAL_PROPS,
  ...CLASSIC_PROPS,
  ...FAIR_PROPS,
  ...FOOD_PROPS,
  ...GADGET_PROPS,
  ...GARDEN_PROPS,
  ...HOUSE_PROPS,
  ...KITCHEN_PROPS,
  ...MAGIC_PROPS,
  ...OFFICE_PROPS,
  ...PARTY_PROPS,
  ...SPORT_PROPS,
  ...TOY_PROPS,
  ...ZOO_PROPS,
};

export type PropName = keyof typeof BUILDERS;
export type Props = { [K in PropName]: ReturnType<(typeof BUILDERS)[K]> };

/** What isn't in use now. Shared by all riders and rounds, so nothing waits in the scene. */
const shelf = new Map<PropName, Props[PropName][]>();

/** Makes one of everything, so that nothing has to be made during a round. */
export function stockShelf(): void {
  for (const name of Object.keys(BUILDERS) as PropName[]) {
    if (!shelf.has(name)) shelf.set(name, [BUILDERS[name]()]);
  }
}

export function takeProp<K extends PropName>(name: K): Props[K] {
  const prop = (shelf.get(name)?.pop() ?? BUILDERS[name]()) as Props[K];
  const { object } = prop;
  object.visible = true;
  object.position.set(0, 0, 0);
  object.rotation.set(0, 0, 0);
  object.scale.setScalar(1);
  return prop;
}

export function giveBack(name: PropName, prop: Props[PropName]): void {
  prop.object.removeFromParent();
  shelf.get(name)?.push(prop);
}
