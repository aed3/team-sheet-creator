function createPasteText() {
  const lines = [];
  for (const pokemon of TEAM) {
    if (!pokemon.name) continue;
    let header = PASTE_SPECIES_FORMAT[pokemon.name] ?? pokemon.name;
    if (pokemon.item) {
      header += ' @ ' + pokemon.item;
    }
    lines.push(header);
    if (pokemon.ability) {
      lines.push('Ability: ' + pokemon.ability);
    }
    lines.push('Level: 50');

    const evs = [];
    for (const key in pokemon.evs) {
      const ev = pokemon.evs[key];
      if (!ev) continue;
      evs.push(`${ev} ${{ 'hp': 'HP', 'atk': 'Atk', 'def': 'Def', 'spa': 'SpA', 'spd': 'SpD', 'spe': 'Spe' }[key]}`);
    }

    if (evs.length) {
      lines.push('EVs: ' + evs.join(' / '))
    }
    if (pokemon.nature) {
      lines.push(pokemon.nature + ' Nature');
    }
    for (const move of pokemon.moves) {
      if (!move) continue;
      lines.push('- ' + move);
    }

    lines.push('');
  }

  return lines.join('\n').trim();
}

function setPasteText() {
  document.querySelector('#copy textarea').value = createPasteText();
}

document.querySelector('#copy button').onclick = () => {
  navigator.clipboard.writeText(createPasteText());
}
