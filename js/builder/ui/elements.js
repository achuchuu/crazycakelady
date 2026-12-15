// finds the shared parts of the cake workspace
const viewport = document.getElementById('cake-viewport');
const cake = document.getElementById('cake-scene');
const root = document.querySelector('.cake-builder');
const status = document.getElementById('cake-status');
const fallback = document.getElementById('cake-fallback');
const cameraActions = document.getElementById('cake-camera-actions');
const interactiveLabel = viewport.getAttribute('aria-label');
export { root, viewport, status, fallback, cake, cameraActions, interactiveLabel };
