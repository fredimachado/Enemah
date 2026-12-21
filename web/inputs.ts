// Use Soundor's browser entry point to install the tab icon alongside the default inputs.
import { audioFile, microphone, oscillator } from '@soundor/web-runtime/input';

const icon = document.createElement('link');
icon.rel = 'icon';
icon.type = 'image/svg+xml';
icon.href = new URL('../assets/enemah.svg', import.meta.url).href;
document.head.append(icon);

export default [oscillator(), audioFile(), microphone()];
