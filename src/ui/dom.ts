/** Finds an element that index.html must contain, and checks its type. */
export function byId(id: string): HTMLElement;
export function byId<T extends HTMLElement>(id: string, type: new () => T): T;
export function byId(id: string, type: new () => HTMLElement = HTMLElement): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`index.html has no ${type.name} #${id}`);
  return element;
}

export function find(root: ParentNode, selector: string): HTMLElement;
export function find<T extends HTMLElement>(
  root: ParentNode,
  selector: string,
  type: new () => T,
): T;
export function find(
  root: ParentNode,
  selector: string,
  type: new () => HTMLElement = HTMLElement,
): HTMLElement {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`Missing ${selector}`);
  return element;
}

/** Copies the first element of a <template> in index.html. */
export function fromTemplate(id: string): HTMLElement {
  const copy = byId(id, HTMLTemplateElement).content.firstElementChild?.cloneNode(true);
  if (!(copy instanceof HTMLElement)) throw new Error(`Template #${id} is empty`);
  return copy;
}

export function onClick(id: string, handler: () => void): void {
  byId(id).addEventListener('click', handler);
}

/** Leaves the page alone when nothing changed, which matters for text updated every frame. */
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

export function cssColor(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}
