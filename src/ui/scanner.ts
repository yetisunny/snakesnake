import type jsQR from 'jsqr';
import { byId, onClick } from './dom';

const SCAN_INTERVAL_MS = 140;
/** Size to which camera pictures are reduced before looking for a code. */
const LIVE_SIZE = 520;
/** Photos are searched at several sizes, because a code can be too large as well as too small. */
const PHOTO_SIZES = [1024, 640, 1800];

type Decoder = typeof jsQR;
type Picture = HTMLVideoElement | ImageBitmap;

/** Reads a QR code with the camera or from a photo. */
export class Scanner {
  private readonly dialog = byId('scan-dialog', HTMLDialogElement);
  private readonly view = byId('scan-view');
  private readonly video = byId('scan-video', HTMLVideoElement);
  private readonly screen = byId('scan-canvas', HTMLCanvasElement);
  private readonly text = byId('scan-text');
  private readonly retry = byId('btn-scan-retry');
  private readonly switchButton = byId('btn-scan-switch');
  private readonly photo = byId('scan-photo', HTMLInputElement);
  private readonly buffer = document.createElement('canvas');
  private cameras: string[] = [];
  /** Changes whenever the camera stops, so that work begun before that knows to give up. */
  private session = 0;
  private stream: MediaStream | null = null;

  /** `onText` returns whether it could use the text. If not, scanning goes on. */
  constructor(private readonly onText: (text: string) => boolean) {
    onClick('btn-scan-close', () => {
      this.dialog.close();
    });
    onClick('btn-scan-retry', () => void this.startCamera());
    onClick('btn-scan-switch', () => void this.startCamera(this.nextCamera()));
    this.dialog.addEventListener('close', () => {
      this.stopCamera();
    });
    this.photo.addEventListener('change', () => void this.readPhoto());
  }

  /** Call this directly from a tap, so that the browser shows its camera question. */
  open(): void {
    this.dialog.showModal();
    void this.startCamera();
  }

  private async startCamera(deviceId?: string): Promise<void> {
    this.stopCamera();
    const session = ++this.session;
    this.show('Starting the camera. Allow it if your browser asks.');
    this.retry.hidden = true;
    this.view.hidden = false;
    let stream: MediaStream;
    try {
      stream = await requestCamera(deviceId);
    } catch (error) {
      if (session !== this.session) return;
      this.view.hidden = true;
      this.retry.hidden = false;
      this.show(explainCameraError(error));
      return;
    }
    if (session !== this.session || !this.dialog.open) {
      stopStream(stream);
      return;
    }
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play().catch(() => undefined);
    await this.listCameras();
    const decode = await loadDecoder();
    this.show('Point the camera at the QR code on the other device.');
    this.scan(decode, session);
  }

  private scan(decode: Decoder, session: number): void {
    if (session !== this.session) return;
    const { videoWidth: width, videoHeight: height } = this.video;
    if (width > 0) {
      this.mirror(width, height);
      const text = this.read(decode, this.video, width, height, LIVE_SIZE);
      if (text !== null && this.use(text)) return;
    }
    setTimeout(() => {
      this.scan(decode, session);
    }, SCAN_INTERVAL_MS);
  }

  /** Repeats the camera picture on the canvas above the video. */
  private mirror(width: number, height: number): void {
    const side = Math.min(width, height);
    this.screen
      .getContext('2d')
      ?.drawImage(
        this.video,
        (width - side) / 2,
        (height - side) / 2,
        side,
        side,
        0,
        0,
        this.screen.width,
        this.screen.height,
      );
  }

  private async readPhoto(): Promise<void> {
    const file = this.photo.files?.[0];
    if (!file) return;
    this.photo.value = '';
    this.show('Looking for a code in the photo…');
    try {
      const [picture, decode] = await Promise.all([createImageBitmap(file), loadDecoder()]);
      for (const size of PHOTO_SIZES) {
        const text = this.read(decode, picture, picture.width, picture.height, size);
        if (text !== null && this.use(text)) return;
      }
      this.show('No code found in that photo. Try again closer up, sharp and without glare.');
    } catch {
      this.show("That file can't be read as a photo.");
    }
  }

  private read(
    decode: Decoder,
    picture: Picture,
    width: number,
    height: number,
    size: number,
  ): string | null {
    const scale = Math.min(1, size / Math.max(width, height));
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    this.buffer.width = w;
    this.buffer.height = h;
    const context = this.buffer.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(picture, 0, 0, w, h);
    return decode(context.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
  }

  private use(text: string): boolean {
    if (!this.onText(text)) {
      this.show("That's a QR code, but not one from Orbital Trail.");
      return false;
    }
    this.dialog.close();
    return true;
  }

  /** Phones with several lenses don't always pick the one that can focus up close. */
  private async listCameras(): Promise<void> {
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    this.cameras = devices.filter(({ kind }) => kind === 'videoinput').map((d) => d.deviceId);
    this.switchButton.hidden = this.cameras.length < 2;
  }

  private nextCamera(): string {
    const current = this.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? '';
    return this.cameras[(this.cameras.indexOf(current) + 1) % this.cameras.length];
  }

  private stopCamera(): void {
    this.session++;
    if (this.stream) stopStream(this.stream);
    this.stream = null;
    this.video.srcObject = null;
    this.switchButton.hidden = true;
    this.screen.getContext('2d')?.clearRect(0, 0, this.screen.width, this.screen.height);
  }

  private show(text: string): void {
    this.text.textContent = text;
  }
}

/** The decoder is only downloaded by people who scan something. */
async function loadDecoder(): Promise<Decoder> {
  return (await import('jsqr')).default;
}

function requestCamera(deviceId?: string): Promise<MediaStream> {
  const { mediaDevices } = navigator as { mediaDevices?: MediaDevices };
  if (!mediaDevices) return Promise.reject(new DOMException('', 'NotSupportedError'));
  return mediaDevices.getUserMedia({
    audio: false,
    video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } },
  });
}

/** Browsers report a refusal by the person and one by the surrounding app the same way. */
function explainCameraError(error: unknown): string {
  const other = 'You can also use a photo of the code, or type the room code instead.';
  switch (error instanceof DOMException ? error.name : '') {
    case 'NotAllowedError':
      return window.self === window.top
        ? `The camera is blocked for this page. Allow it in your browser's settings for this website. If you opened the page inside another app, open it in Safari or Chrome instead. ${other}`
        : `This page is shown inside another app, which doesn't let it use the camera. Open the page directly in your browser to scan. ${other}`;
    case 'NotSupportedError':
      return `Browsers only allow the camera on pages with an https address. ${other}`;
    case 'NotFoundError':
      return `This device has no camera. ${other}`;
    case 'NotReadableError':
      return `Another app is using the camera. Close it and try again. ${other}`;
    default:
      return `The camera didn't start. ${other}`;
  }
}

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}
