import { genieWithoutGl, initGenieLab } from "./genie-lab";
import { initQuantumLab } from "./quantum-lab";
import { engine } from "./wasm";
import { GenieScreen } from "./gl/GeniePass";

void engine.then(initQuantumLab);
try { initGenieLab(new GenieScreen()); } catch (e) { console.warn("WebGL unavailable, the Genie exhibit stays still.", e); genieWithoutGl(); }
