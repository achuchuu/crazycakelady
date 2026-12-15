let renderer, customUI, composer;
function connectViewer(viewer) { renderer = viewer; }
function connectUI(controls) { customUI = controls; }
function connectComposer(panel) { composer = panel; }

export { renderer, customUI, composer, connectUI, connectComposer, connectViewer };
