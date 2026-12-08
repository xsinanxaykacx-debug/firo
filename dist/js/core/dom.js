// EXOR DOM yardımcıları — Faz 1
export const byId = (id, root = document) => root.getElementById(id);
export const setText = (id, value, root = document) => {
  const element = byId(id, root);
  if (element) element.textContent = value == null ? "" : String(value);
  return element;
};
export const clear = (element) => {
  if (element) element.replaceChildren();
  return element;
};
export const create = (tag, className = "", text = "") => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== "") element.textContent = String(text);
  return element;
};
