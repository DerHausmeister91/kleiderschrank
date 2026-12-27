export function zeige(ziel, app, daten) {
  const text = document.createElement('p');
  text.textContent = 'Hier erscheinen bald deine Outfits.';
  ziel.replaceChildren(text);
}
