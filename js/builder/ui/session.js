// shares the active preview and controls while the builder is open
let renderer, customUI, composer;

function connectViewer(viewer) { renderer = viewer; }

function connectUI(controls) { customUI = controls; }

function connectComposer(panel) { composer = panel; }
export { renderer, customUI, composer, connectUI, connectComposer, connectViewer };
