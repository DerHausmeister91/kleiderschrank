export function zeige(ziel, app, daten) {
  const text = document.createElement('p');
  text.textContent = 'Hier siehst du bald deine Kleidungsstücke.';
  ziel.replaceChildren(text);
}
