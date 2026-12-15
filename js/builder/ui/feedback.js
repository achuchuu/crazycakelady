function setText(element, value) {
  if (element && element.textContent !== value)
    element.textContent = value;
}
// Keep separate live-region destinations for existing consumers, but only
// one current action. Async completions can only replace their own message.
let feedbackVersion = 0;
function feedback(message, destination = 'cake-tools-status') {
  const version = ++feedbackVersion;
  for (const id of ['cake-tools-status', 'tools-status', 'cake-decoration-placement-status'])
    setText(document.getElementById(id), id === destination ? message : '');
  return text => { if (version === feedbackVersion) setText(document.getElementById(destination), text); };
}

export { feedback, setText };
