import './styles/index.css';
import { Game } from './game';

// Only Safari has this event: the start of a pinch, which would zoom in on the page.
document.addEventListener('gesturestart', (event) => {
  event.preventDefault();
});

new Game();
