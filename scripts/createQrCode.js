const BIT_LENGTHS = {
  SPECIES: 16,
  NATURE: 5,
  ITEM: 12,
  OTHER: 11,
};
BIT_LENGTHS.POKEMON = BIT_LENGTHS.SPECIES + BIT_LENGTHS.OTHER * 5 + BIT_LENGTHS.ITEM + BIT_LENGTHS.NATURE;

function teamToBytes() {
  const bytes = new Array(Math.ceil(BIT_LENGTHS.POKEMON * TEAM.length / 8)).fill(0);

  let currentBit = 0;
  const addToBits = (value, length = BIT_LENGTHS.OTHER) => {
    value = value ?? -1;
    for (let i = 0; i < length;) {
      const bitIndex = currentBit + i;
      const byteIndex = Math.floor(bitIndex / 8);
      const bitInByte = bitIndex % 8;
      const bitsToWrite = Math.min(8, length - i + bitInByte);
      bytes[byteIndex] += (value << bitInByte) & ((2 ** bitsToWrite) - 1);

      const bitsRemaining = 8 - bitInByte;
      value >>= bitsRemaining;
      i += bitsRemaining;
    }

    currentBit += length;
  };

  for (const pokemon of TEAM) {
    addToBits(SPECIES_TABLE[pokemon.name], BIT_LENGTHS.SPECIES);
    addToBits(NATURE_NAMES.indexOf(pokemon.nature), BIT_LENGTHS.NATURE);
    addToBits(ABILITY_TABLE[pokemon.ability]);
    addToBits(ITEM_TABLE[pokemon.item], BIT_LENGTHS.ITEM);
    pokemon.moves.forEach(move => addToBits(MOVE_TABLE[move]));
  }

  return bytes;
}

function bytesToTeam(bytes) {
  let currentBit = 0;
  const readBits = (assign, length = BIT_LENGTHS.OTHER) => {
    let value = 0;

    for (let i = 0; i < length;) {
      const bitIndex = currentBit + i;
      const byteIndex = Math.floor(bitIndex / 8);
      const bitInByte = bitIndex % 8;
      const bitsToRead = Math.min(8, length - i + bitInByte);
      let partialValue = (bytes[byteIndex] >> bitInByte) & ((2 ** bitsToRead) - 1);

      value += partialValue << i;

      const bitsRemaining = 8 - bitInByte;
      i += bitsRemaining;
    }

    currentBit += length;
    assign(value);
  };

  class Assign {
    constructor(pokemon) {
      this.pokemon = pokemon;
    }

    findValueFromId = (id, names, table) => names.find(name => table[name] === id) ?? null;
    species = (id) => this.pokemon.name = this.findValueFromId(id, SPECIES_NAMES, SPECIES_TABLE);
    nature = (id) => this.pokemon.nature = NATURE_NAMES[id] ?? null;
    ability = (id) => this.pokemon.ability = this.findValueFromId(id, ABILITY_NAMES, ABILITY_TABLE);
    item = (id) => this.pokemon.item = this.findValueFromId(id, ITEM_NAMES, ITEM_TABLE);
    move = (moveIndex) => (id) => this.pokemon.moves[moveIndex] = this.findValueFromId(id, MOVE_NAMES, MOVE_TABLE);
  }

  for (const pokemon of TEAM) {
    const assign = new Assign(pokemon);
    readBits(assign.species, BIT_LENGTHS.SPECIES);
    readBits(assign.nature, BIT_LENGTHS.NATURE);
    readBits(assign.ability);
    readBits(assign.item, BIT_LENGTHS.ITEM);
    for (let i = 0; i < 4; i++) {
      readBits(assign.move(i));
    }
  }
}

function createTeamLink() {
  const teamBytes = teamToBytes();
  const base64 = new Uint8Array(teamBytes).toBase64({ alphabet: 'base64url' });
  const url = new URL(location.origin + location.pathname);
  url.searchParams.append('view', base64);
  return url.href;
}

let qrCode = null;
function setQrCodeAndLink() {
  const url = createTeamLink();
  document.getElementById('link').value = url;

  if (!qrCode) {
    qrCode = new QRCode(document.getElementById('qrcode'), url);
  }
  else {
    qrCode.makeCode(url);
  }
}

document.querySelector('#share button').onclick = () => {
  navigator.clipboard.writeText(createTeamLink());
}

const URL_TEAM_DATA = new URL(location.href).searchParams.get('view');
if (URL_TEAM_DATA) {
  document.body.classList.value = 'stage-3';
  createPokemonElements(3);

  bytesToTeam(Uint8Array.fromBase64(URL_TEAM_DATA, { alphabet: 'base64url' }));
  for (let i = 0; i < 6; i++) {
    const pokemon = TEAM[i];
    const pokemonElement = document.querySelector(`main.stage-3 .pokemon.t${i}`);

    pokemonElement.querySelector('.pokemon-name').innerHTML = pokemon.name ?? '';
    pokemonElement.querySelector('.pokemon-nature').innerHTML = pokemon.nature ?? '';
    pokemonElement.querySelector('.pokemon-item').innerHTML = pokemon.item ?? '';
    pokemonElement.querySelector('.pokemon-ability').innerHTML = pokemon.ability ?? '';

    for (let m = 0; m < 4; m++) {
      pokemonElement.querySelector(`.pokemon-move.m${m}`).innerHTML = pokemon.moves[m] ?? '';
    }
  }

  document.querySelector('#open-sheet button').onclick = () => modal.classList.value = 'stage-3 hidden';
  modal.classList.value = 'stage-3';
}
else {
  document.body.classList.value = 'stage-0';
}
