const TEAM = Array.from({length: 6}, () => {
  const statsTable = {hp: null, atk: null, def: null, spa: null, spd: null, spe: null};
  return {
    name: null,
    item: null,
    ability: null,
    nature: null,
    moves: new Array(4).fill(null),
    stats: statsTable,
    evs: {...statsTable},
  };
});

const FUSE_INSTANCES = {};
let currentInput = null;

/** @param {HTMLInputElement} input **/
function autocomplete(input, kind) {
  if (!FUSE_INSTANCES[kind]) {
    let list = [];
    switch (kind) {
      case 'moves': list = MOVE_NAMES; break;
      case 'items': list = ITEM_NAMES; break;
      case 'abilities': list = ABILITY_NAMES; break;
      case 'species': list = SPECIES_NAMES; break;
      case 'natures': list = NATURE_NAMES; break;
    }

    FUSE_INSTANCES[kind] = {list: list.map(name => name.toLowerCase()), fuse: new Fuse(list)};
  }

  let currentFocus;
  input.value = '';
  const options = FUSE_INSTANCES[kind];
  const parent = input.parentElement;
  const directClasses = parent.classList.toString();
  const parentClasses = parent.parentElement.classList.toString();
  const id = [directClasses, parentClasses, 'autocomplete-list'].map(classes => classes.replaceAll(' ', '_')).join('_');

  const pokemon = TEAM[parentClasses.at(-1)];
  let updateTeam;
  switch (kind) {
    case 'moves': updateTeam = () => pokemon.moves[directClasses.at(-1)] = input.value; break;
    case 'items': updateTeam = () => pokemon.item = input.value; break;
    case 'abilities': updateTeam = () => pokemon.ability = input.value; break;
    case 'species': updateTeam = () => pokemon.name = input.value; break;
    case 'natures': updateTeam = () => pokemon.nature = input.value; break;
  }

  function openList() {
    closeAllLists();

    currentInput = input;
    currentFocus = -1;
    const listEle = document.createElement('div');
    listEle.id = id;
    listEle.classList.add('autocomplete-items');
    input.parentElement.appendChild(listEle);

    const suggestions = options.fuse.search(input.value).slice(0, 10);
    for (const {item} of suggestions) {
      const suggestionEle = document.createElement('div');
      suggestionEle.innerHTML = item;
      suggestionEle.innerHTML += `<input type='hidden' value='${item}'>`;
      suggestionEle.addEventListener('click', () => {
        input.value = suggestionEle.getElementsByTagName('input')[0].value;
        changeValue();
      });
      listEle.appendChild(suggestionEle);
    }
  }

  input.addEventListener('focusin', openList);
  input.addEventListener('input', openList);

  input.addEventListener('keydown', (e) => {
    const listEle = document.getElementById(id);
    const listItems = listEle?.getElementsByTagName('div');

    switch (e.key) {
      case 'ArrowDown': {
        currentFocus++;
        addActive(listItems);
        break;
      }
      case 'ArrowUp': {
        currentFocus--;
        addActive(listItems);
        break;
      }
      case 'Escape': {
        closeAllLists();
        break;
      }
      case 'Enter': {
        e.preventDefault();
        if (currentFocus > -1) {
          if (listItems) listItems[currentFocus].click();
        }
        break;
      }
    }
  });

  function changeValue() {
    const value = input.value?.toLowerCase?.();
    const match = options.list.find(option => option === value);
    updateTeam();

    if (match) {
      input.classList.remove('bad', 'maybe');
    }
    else if (kind === 'species' && SPECIES_WITH_FORMS_ONLY.find(option => option === value)) {
      input.classList.remove('bad');
      input.classList.add('maybe');
    }
    else {
      input.classList.remove('maybe');
      input.classList.add('bad');
    }
  }

  input.addEventListener('change', changeValue);

  function addActive(listItems) {
    if (!listItems) return;
    removeActive(listItems);
    if (currentFocus >= listItems.length) currentFocus = 0;
    if (currentFocus < 0) currentFocus = (listItems.length - 1);
    listItems[currentFocus].classList.add('autocomplete-active');
  }

  function removeActive(listItems) {
    for (const item of listItems) {
      item.classList.remove('autocomplete-active');
    }
  }
}

function closeAllLists() {
  for (const item of document.getElementsByClassName('autocomplete-items')) {
    item.parentNode.removeChild(item);
  }
  currentInput = null;
}

/** @param {HTMLInputElement} input **/
function setStateChangeEvent(input, kind) {
  input.value = '';
  const teamIndex = input.parentElement.parentElement.classList.toString().at(-1);
  const statName = input.parentElement.classList.toString().split(' ').at(-1);
  input.addEventListener('change', () => {
    let value = parseInt(input.value, 10);
    if (isNaN(value)) {
      value = null;
      input.classList.remove('maybe');
      input.classList.add('bad');
    }
    else if (value < input.min || value > input.max) {
      input.classList.remove('bad');
      input.classList.add('maybe');
    }
    else {
      input.classList.remove('bad', 'maybe');
    }
    TEAM[teamIndex][kind][statName] = value;
  });

  input.addEventListener('focusin', closeAllLists);
}

function createPokemonElements(stage) {
  const pokemon = document.querySelectorAll(`main.stage-${stage} .pokemon`);
  const base = pokemon.item(0);
  let previous = base;
  for (let i = pokemon.length; i < 6; i++) {
    const newLoadingPokemon = base.cloneNode(true);
    newLoadingPokemon.classList.replace('t0', 't' + i);
    previous.after(newLoadingPokemon);
    previous = newLoadingPokemon;
  }

  if (stage === 2) {
    const moveInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-move input`);
    const itemInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-item input`);
    const abilityInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-ability input`);
    const nameInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-name input`);
    const natureInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-nature input`);
    const statInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-stat input`);
    const evInputs = document.querySelectorAll(`main.stage-${stage} .pokemon .pokemon-ev input`);

    moveInputs.forEach(input => autocomplete(input, 'moves'));
    itemInputs.forEach(input => autocomplete(input, 'items'));
    abilityInputs.forEach(input => autocomplete(input, 'abilities'));
    nameInputs.forEach(input => autocomplete(input, 'species'));
    natureInputs.forEach(input => autocomplete(input, 'natures'));

    statInputs.forEach(input => setStateChangeEvent(input, 'stats'));
    evInputs.forEach(input => setStateChangeEvent(input, 'evs'));
  }
}

const modal = document.getElementById('modal');
document.getElementById('open-share').onclick = () => {
  setQrCodeAndLink();
  modal.classList.value = 'stage-2 share';
};
document.getElementById('open-print').onclick = () => modal.classList.value = 'stage-2 print';
document.getElementById('open-copy').onclick = () => {
  setPasteText();
  modal.classList.value = 'stage-2 copy';
};

window.addEventListener('click', event => {
  if (event.target === modal) {
    modal.classList.value = 'stage-2 hidden';
  }
  if (!event.target.classList.contains('autocomplete-items') && currentInput !== event.target) {
    closeAllLists();
  }
});
