// browsers can block access before a read or write even starts
export function withStorage(action, explain) {
  try {
    return action(window.localStorage);
  } catch (error) {
    if (explain) throw explain(error);
    return null;
  }
}
