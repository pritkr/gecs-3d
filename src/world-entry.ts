import './standalone.css';
import { createWorldUI } from './world/ui';

const el = document.getElementById('world') as HTMLDivElement;
const ui = createWorldUI(el, {
  openSection: () => {},
  onClose: () => { location.href = '/?campus=tps'; },
  isSoundEnabled: () => false,
  onToggleSound: () => false,
  onClickSound: () => {},
  onTickSound: () => {},
  standalone: true,
});
ui.open();