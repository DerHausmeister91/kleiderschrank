export function zeige(ziel, app, daten) {
  const text = document.createElement('p');
  text.textContent = 'Hier fügst du bald ein neues Teil hinzu.';
  ziel.replaceChildren(text);
}
