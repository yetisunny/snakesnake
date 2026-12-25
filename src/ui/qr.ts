import qrcode from 'qrcode-generator';
import { byId, onClick } from './dom';

/** Empty modules around a QR code, which scanners need to find it. */
const MARGIN = 4;

export function drawQr(canvas: HTMLCanvasElement, text: string): void {
  // Short texts have room for more error correction.
  const code = qrcode(0, text.length < 180 ? 'M' : 'L');
  code.addData(text);
  code.make();
  const count = code.getModuleCount();
  const scale = Math.max(2, Math.floor(400 / (count + MARGIN * 2)));
  canvas.width = (count + MARGIN * 2) * scale;
  canvas.height = canvas.width;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#080c15';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!code.isDark(row, col)) continue;
      context.fillRect((col + MARGIN) * scale, (row + MARGIN) * scale, scale, scale);
    }
  }
}

/** Shows a QR code as large as the screen allows. */
export class QrDialog {
  private readonly dialog = byId('qr-dialog', HTMLDialogElement);

  constructor() {
    onClick('btn-qr-close', () => {
      this.dialog.close();
    });
  }

  open(content: string, title: string, text: string): void {
    byId('qr-title').textContent = title;
    byId('qr-text').textContent = text;
    drawQr(byId('qr-large-canvas', HTMLCanvasElement), content);
    this.dialog.showModal();
  }
}
