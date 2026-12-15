// handles browsers that block access to local storage
export function withStorage(action, explain) {
  try {
    return action(window.localStorage);
  } catch (error) {
    if (explain) throw explain(error);
    return null;
  }
}
