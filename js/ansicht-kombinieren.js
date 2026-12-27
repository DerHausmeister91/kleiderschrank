export function zeige(ziel, app, daten) {
  const text = document.createElement('p');
  text.textContent = 'Hier kannst du bald Teile kombinieren.';
  ziel.replaceChildren(text);
}
