/**
 * @import {PDFLib} from  "../external/_types/pdf-lib.d.ts"
 **/

async function createPdf(kind) {
  const url = `lang/eng/${kind}-team-list.pdf`;
  const existingPdfBytes = await fetch(url).then(res => res.arrayBuffer());
  const pdfDoc = await PDFLib.PDFDocument.load(existingPdfBytes);
  const helveticaFont = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);
  const isStaff = kind === 'staff';

  const page = pdfDoc.getPage(0);
  const pageHeight = page.getHeight();

  const PAGE_POSITIONS = {
    pName: {x: 142, y: 73},
    tName: {x: 142, y: 94},
    bName: {x: 142, y: 115},
    sName: {x: 142, y: 139},
    pID: {x: 435, y: 94},
    sID: {x: 435, y: 139},
    bDayY: {x: 441, y: 115},
    bDayM: {x: 498, y: 115},
    bDayD: {x: 550, y: 115},
    junior: {x: 473, y: 76},
    senior: {x: 528, y: 76},
    master: {x: 578, y: 75},

    r0: 160,
    r1: 362,
    r2: 562,
    c0: 17,
    c1: 309,

    pokemon: {
      c0: 72,
      c1: 236,
      name: 9,
      nature: 37,
      ability: 59,
      item: 82,
      m0: 105,
      m1: 128,
      m2: 151,
      m3: 174,
    },
  };

  const posToOptions = (pos, size = 15) => {
    return {
      x: pos.x, y: pageHeight - (pos.y + size * .75 + (isStaff ? 2 : 0)), size, font: helveticaFont,
        color: PDFLib.rgb(0, 0, 0)
    }
  };

  const drawText = (value, pos, size) => {
    if (value === undefined || value === null) return;
    page.drawText(value.toString(), posToOptions(pos, size));
  };

  const addToHeader = (id) => {
    const input = document.getElementById(id);
    drawText(input.value, PAGE_POSITIONS[id]);
  };

  const addPokemon = (pokemon, index) => {
    const x = PAGE_POSITIONS['c' + index % 2];
    const y = PAGE_POSITIONS['r' + Math.floor(index / 2)];
    const pos = PAGE_POSITIONS.pokemon;

    drawText(pokemon.name, {x: x + pos.c0, y: y + pos.name}, 18);
    drawText(pokemon.nature, {x: x + pos.c0, y: y + pos.nature}, 18);
    drawText(pokemon.ability, {x: x + pos.c0, y: y + pos.ability}, 18);
    drawText(pokemon.item, {x: x + pos.c0, y: y + pos.item}, 18);

    for (let i = 0; i < 4; i++) {
      const move = pokemon.moves[i];
      const moveY = pos['m' + i];
      drawText(move, {x: x + pos.c0, y: y + moveY});
    }

    if (isStaff) {
      const statYs = Object.values(pos).slice(4);
      const statValues = Object.values(pokemon.stats);
      for (let i = 0; i < statValues.length; i++) {
        drawText(statValues[i], {x: x + pos.c1, y: 3 + y + statYs[i]});
      }
    }
  };

  ['pName', 'tName', 'bName', 'sName'].map(addToHeader);
  if (isStaff) {
    ['pID', 'sID'].map(addToHeader);
    const bDay = document.getElementById('bDay').value;
    if (bDay) {
      const [year, month, day] = bDay.split('-');
      drawText(year, PAGE_POSITIONS.bDayY);
      drawText(month, PAGE_POSITIONS.bDayM);
      drawText(day, PAGE_POSITIONS.bDayD);
    }
  }

  switch (document.getElementById('division').value) {
    case 'Junior': drawText('X', PAGE_POSITIONS.junior); break;
    case 'Senior': drawText('X', PAGE_POSITIONS.senior); break;
    case 'Master': drawText('X', PAGE_POSITIONS.master); break;
  }
  TEAM.forEach(addPokemon);

  const pdfBytes = await pdfDoc.save();
  const a = document.createElement('a');
  document.body.appendChild(a);
  const blob = new Blob([pdfBytes], {type: 'octet/stream'});
  a.href = window.URL.createObjectURL(blob);
  a.download = `${kind}-team-list.pdf`;
  a.click();
}

document.getElementById('print-opponent').onclick = () => createPdf('opponent');
document.getElementById('print-staff').onclick = () => createPdf('staff');
