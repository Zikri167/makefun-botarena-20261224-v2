// BotArena entry point: wire tabs, honour ?shot= screenshot mode, first render.
import { initTabs, render } from './arena-ui-screens.js';
import { applyShotMode } from './screenshot-shots.js';
initTabs();
if (!applyShotMode()) render();
