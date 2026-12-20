/**
 * @import * from  "../external/_types/tesseract.d.ts"
 * @import {cv} from "../external/_types/opencv.d.ts"
 **/

const IMG_HEIGHT = 1080;
const IMG_WIDTH = 1920;

const INFO_BOX_DIMS = {
  width: 756,
  height: 240,
  r0: 250,
  r1: 490,
  r2: 729,
  c0: 181,
  c1: 985,
  sprite: { width: 82, height: 82, top: 0, left: 0 },
  name: { width: 240, height: 67, top: 15, left: 75 },
  ability: { width: 300, height: 60, top: 81, left: 90 },
  item: { width: 300, height: 60, top: 127, left: 90 },
  moves: { width: 210, height: 216, top: 25, left: 495, rows: 4 },
  statsLeft: { width: 81, height: 147, top: 77, left: 214, rows: 3 },
  statsRight: { width: 81, height: 147, top: 77, left: 565, rows: 3 },
  evsLeft: { width: 91, height: 147, top: 77, left: 285, rows: 3 },
  evsRight: { width: 91, height: 147, top: 77, left: 636, rows: 3 },

  nature: {
    width: 60,
    height: 49,
    atk: { top: 131, left: 138 },
    def: { top: 180, left: 156 },
    spa: { top: 82, left: 504 },
    spd: { top: 131, left: 506 },
    spe: { top: 180, left: 498 },
  },
};

async function createScheduler(whitelist) {
  const scheduler = Tesseract.createScheduler();
  await Promise.all(Array(4).fill(0).map(async () => {
    const worker = await Tesseract.createWorker('eng', undefined, {
      workerPath: './external/tesseract-core/tesseract.worker.min.js',
      corePath: './external/tesseract-core',
    }, {
      load_system_dawg: '0',
      load_number_dawg: '0',
      load_punc_dawg: '0',
      load_bigram_dawg: '0',
      load_freq_dawg: '0',
      load_unambig_dawg: '1',
    });
    await worker.setParameters({ tessedit_char_whitelist: whitelist, tessedit_pageseg_mode: Tesseract.PSM.SINGLE_LINE });
    scheduler.addWorker(worker);
  }));

  return scheduler;
}

/** @type {Tesseract.Scheduler} **/
let textScheduler = createScheduler('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-& ');
/** @type {Tesseract.Scheduler} **/
let numberScheduler = createScheduler('0123456789');
let speciesMatchNames, itemMatchNames, abilityMatchNames, moveMatchNames;

/** @param {cv.Mat} mat **/
function findContours(mat) {
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(mat, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);

  hierarchy.delete();
  return contours;
}

/**
 * @param {cv.Mat} src
 * @param {cv.Mat} dst
 * @param {[number, number, number]} low
 * @param {[number, number, number]} high
 **/
function inRangeThreshold(src, dst, low, high) {
  const lowMat = new cv.Mat(src.rows, src.cols, src.type(), low.concat(255));
  const highMat = new cv.Mat(src.rows, src.cols, src.type(), high.concat(255));
  cv.inRange(src, lowMat, highMat, dst);
  lowMat.delete();
  highMat.delete();
}

/** @param {cv.Mat} screen **/
function findWhichPage(screen) {
  const filtered = new cv.Mat();
  inRangeThreshold(screen, filtered, [100, 140, 20], [200, 255, 90]);
  const contours = findContours(filtered);

  let pageSelectRect;
  for (let i = 0; i < contours.size(); ++i) {
    const contour = contours.get(i);
    const rect = cv.boundingRect(contour);
    if (rect.y > IMG_HEIGHT / 5) {
      continue;
    }

    if (!pageSelectRect || pageSelectRect.width < rect.width) {
      pageSelectRect = rect;
    }
  }

  filtered.delete();
  contours.delete();
  if (!pageSelectRect) {
    return {};
  }

  return {
    page: pageSelectRect.x < (screen.cols / 2 - 150) ? 'MOVES' : 'STATS',
    pageSelectRect,
  };
}

/**
 * @param {cv.Mat} screen
 * @param {cv.Rect} pageSelectRect
 **/
function findInfoBoxes(screen, pageSelectRect) {
  const filtered = new cv.Mat();
  cv.cvtColor(screen, filtered, cv.COLOR_RGB2HSV);
  inRangeThreshold(filtered, filtered, [110, 65, 120], [135, 180, 255]);

  const contours = findContours(filtered);
  const infoBoxBounds = { top: screen.rows, left: screen.cols, right: 0, bottom: 0 };
  for (let i = 0; i < contours.size(); i++) {
    const contour = contours.get(i);
    const rect = cv.boundingRect(contour);

    if (Math.abs(rect.width - pageSelectRect.width * 2) < pageSelectRect.width / 5) {
      if (infoBoxBounds.top > rect.y) infoBoxBounds.top = rect.y;
      if (infoBoxBounds.left > rect.x) infoBoxBounds.left = rect.x;
      if (infoBoxBounds.bottom < rect.y + rect.height) infoBoxBounds.bottom = rect.y + rect.height;
      if (infoBoxBounds.right < rect.x + rect.width) infoBoxBounds.right = rect.x + rect.width;
    }
  }

  filtered.delete();
  contours.delete();
  if (infoBoxBounds.top === screen.rows) {
    return false;
  }

  const idealSelectionTop = 199;
  const trueSelection = [
    [infoBoxBounds.left, pageSelectRect.y],
    [infoBoxBounds.left, infoBoxBounds.bottom],
    [infoBoxBounds.right, infoBoxBounds.bottom],
    [infoBoxBounds.right, pageSelectRect.y],
  ].flat();
  const idealSelection = [
    [INFO_BOX_DIMS.c0, idealSelectionTop],
    [INFO_BOX_DIMS.c0, INFO_BOX_DIMS.r2 + INFO_BOX_DIMS.height],
    [INFO_BOX_DIMS.c1 + INFO_BOX_DIMS.width, INFO_BOX_DIMS.r2 + INFO_BOX_DIMS.height],
    [INFO_BOX_DIMS.c1 + INFO_BOX_DIMS.width, idealSelectionTop],
  ].flat();

  const M = cv.getPerspectiveTransform(
    cv.matFromArray(4, 1, cv.CV_32FC2, trueSelection), cv.matFromArray(4, 1, cv.CV_32FC2, idealSelection));
  cv.warpPerspective(screen, screen, M, screen.size(), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());

  return true;
}

/** @param {cv.Mat} mat **/
function scaleToImgSize(mat) {
  const scale = IMG_HEIGHT / mat.rows;
  cv.resize(mat, mat, new cv.Size(), scale, scale, cv.INTER_AREA);
  return mat;
}

/** @param {cv.Mat} mat **/
function findScreen(mat) {
  const gray = new cv.Mat();
  cv.cvtColor(mat, gray, cv.COLOR_RGB2GRAY);
  cv.threshold(gray, gray, 60, 255, cv.THRESH_BINARY);

  const contours = findContours(gray);
  let largestRect;
  let largestArea;
  for (let i = 0; i < contours.size(); i++) {
    const approx = new cv.Mat();
    const contour = contours.get(i);

    cv.approxPolyDP(contour, approx, 0.01 * cv.arcLength(contour, true), true);
    if (4 !== approx.rows * approx.cols) {
      approx.delete();
      continue;
    }

    const area = cv.contourArea(contour);
    if (!largestArea || largestArea < area) {
      largestArea = area;
      largestRect = approx;
    }
    else {
      approx.delete();
    }
  }

  if (!largestRect) {
    return;
  }

  const vertices = [];
  for (let i = 0; i < 4; i++) {
    const vertex = { x: largestRect.data32S[i * 2], y: largestRect.data32S[i * 2 + 1] };
    vertices.push(vertex);
  }

  const lines = vertices
    .map((vertex, i) => {
      const adjacent = vertices[(i + 1) % 4];
      return {
        length: Math.sqrt(Math.pow(vertex.x - adjacent.x, 2) + Math.pow(vertex.y - adjacent.y, 2)),
        a: vertex,
        b: adjacent,
      };
    })
    .sort((a, b) => b.length - a.length);

  const maxY = (line) => Math.max(line.a.y, line.b.y);
  const maxX = (line) => Math.max(line.a.x, line.b.x);
  const lineHasVertex = (line, vertex) => line.a === vertex || line.b === vertex;

  const horizontal = lines.slice(0, 2);
  const vertical = lines.slice(2);
  const bottom = maxY(horizontal[0]) > maxY(horizontal[1]) ? horizontal[0] : horizontal[1];
  const right = maxX(vertical[0]) > maxX(vertical[1]) ? vertical[0] : vertical[1];
  const adjustedVertices = vertices.flatMap(vertex => {
    return [
      lineHasVertex(right, vertex) ? IMG_WIDTH : 0,
      lineHasVertex(bottom, vertex) ? IMG_HEIGHT : 0,
    ]
  });

  const screen = cv.Mat.zeros(IMG_HEIGHT, IMG_WIDTH, cv.CV_8UC3);
  const M = cv.getPerspectiveTransform(
    cv.matFromArray(4, 1, cv.CV_32FC2, largestRect.data32S), cv.matFromArray(4, 1, cv.CV_32FC2, adjustedVertices));
  cv.warpPerspective(mat, screen, M, screen.size(), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());

  gray.delete();
  contours.delete();
  largestRect.delete();

  return screen;
}

function preprocessImage(imageIndex) {
  const src = cv.imread(document.getElementById(`i${imageIndex}-src`));
  const useFindScreen =
    document.getElementById(imageIndex ? 'upload-stats' : 'upload-moves').files.item(0).type !== 'image/png';
  const screen = useFindScreen ? findScreen(src) : scaleToImgSize(src);

  const onReturn = () => {
    src.delete();
    if (src !== screen) screen?.delete();
  };

  if (!screen) {
    console.warn('No game screen found', imageIndex);
    onReturn();
    return;
  }

  const { page, pageSelectRect } = findWhichPage(screen);
  if (!page) {
    console.warn('No page selection found', imageIndex);
    onReturn();
    return;
  }

  if (!findInfoBoxes(screen, pageSelectRect)) {
    console.warn('No info boxes found', imageIndex);
    onReturn();
    return;
  }

  cv.imshow(`i${imageIndex}-processed`, screen);
  onReturn();
  return page;
}

function getNatures(page, imageIndex) {
  if (page === 'MOVES') return;
  const src = cv.imread(document.getElementById(`i${imageIndex}-processed`));
  const natureUp = cv.imread(document.getElementById('nature-up'));
  const natureDown = cv.imread(document.getElementById('nature-down'));
  cv.cvtColor(src, src, cv.COLOR_RGB2HSV);
  cv.cvtColor(natureUp, natureUp, cv.COLOR_RGB2HSV);
  cv.cvtColor(natureDown, natureDown, cv.COLOR_RGB2HSV);

  const getMaxLocVal = (template, roi) => {
    const result = new cv.Mat();
    cv.matchTemplate(roi, template, result, cv.TM_CCORR_NORMED);
    const minMaxLoc = cv.minMaxLoc(result);
    result.delete();
    return minMaxLoc.maxVal;
  };

  const stats = ['atk', 'def', 'spa', 'spd', 'spe'].map(statName => ({
    statName,
    pos: INFO_BOX_DIMS.nature[statName],
  }));

  const { width, height } = INFO_BOX_DIMS.nature;
  for (let i = 0; i < 6; i++) {
    let maxPlus = 0, maxMinus = 0, statMaxPlus, statMaxMinus;
    const top = INFO_BOX_DIMS['r' + Math.floor(i / 2)];
    const left = INFO_BOX_DIMS['c' + (i % 2)];

    for (const { statName, pos } of stats) {
      const roi = src.roi(new cv.Rect(pos.left + left, pos.top + top, width, height));

      const plus = getMaxLocVal(natureUp, roi);
      const minus = getMaxLocVal(natureDown, roi);

      if (plus > maxPlus) {
        maxPlus = plus;
        statMaxPlus = statName;
      }

      if (minus > maxMinus) {
        maxMinus = minus;
        statMaxMinus = statName;
      }
      roi.delete();
    }

    const nature = NATURE_TABLE[statMaxPlus][statMaxMinus];
    const selector = `.pokemon.t${i} .pokemon-nature`;
    TEAM[i].nature = nature;
    document.querySelector('#loading-symbols ' + selector).classList.add('good');
    document.querySelector(`.team-display ${selector} input`).value = nature;
  }


  src.delete();
  natureUp.delete();
  natureDown.delete();
}

// https://github.com/gustf/js-levenshtein/blob/master/index.js
function stringDistance(a, b) {
  function min(d0, d1, d2, bx, ay) {
    return d0 < d1 || d2 < d1 ? d0 > d2 ? d2 + 1 : d0 + 1 : bx === ay ? d1 : d1 + 1;
  }

  if (a === b) {
    return 0;
  }

  if (a.length > b.length) {
    let tmp = a;
    a = b;
    b = tmp;
  }

  let la = a.length;
  let lb = b.length;

  while (la > 0 && (a.charCodeAt(la - 1) === b.charCodeAt(lb - 1))) {
    la--;
    lb--;
  }

  let offset = 0;

  while (offset < la && (a.charCodeAt(offset) === b.charCodeAt(offset))) {
    offset++;
  }

  la -= offset;
  lb -= offset;

  if (la === 0 || lb < 3) {
    return lb;
  }

  let x = 0, y, d0, d1, d2, d3, dd, dy, ay, bx0, bx1, bx2, bx3;
  let vector = [];

  for (y = 0; y < la; y++) {
    vector.push(y + 1);
    vector.push(a.charCodeAt(offset + y));
  }

  let len = vector.length - 1;

  for (; x < lb - 3;) {
    bx0 = b.charCodeAt(offset + (d0 = x));
    bx1 = b.charCodeAt(offset + (d1 = x + 1));
    bx2 = b.charCodeAt(offset + (d2 = x + 2));
    bx3 = b.charCodeAt(offset + (d3 = x + 3));
    dd = (x += 4);
    for (y = 0; y < len; y += 2) {
      dy = vector[y];
      ay = vector[y + 1];
      d0 = min(dy, d0, d1, bx0, ay);
      d1 = min(d0, d1, d2, bx1, ay);
      d2 = min(d1, d2, d3, bx2, ay);
      dd = min(d2, d3, dd, bx3, ay);
      vector[y] = dd;
      d3 = d2;
      d2 = d1;
      d1 = d0;
      d0 = dy;
    }
  }

  for (; x < lb;) {
    bx0 = b.charCodeAt(offset + (d0 = x));
    dd = ++x;
    for (y = 0; y < len; y += 2) {
      dy = vector[y];
      vector[y] = dd = min(dy, d0, dd, bx0, vector[y + 1]);
      d0 = dy;
    }
  }

  return dd;
}

function findClosest(word, options) {
  word = word?.trim().toLowerCase();
  if (!word) {
    return -1;
  }

  let lowestDistance = Infinity;
  let closestIndex;
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    const distance = stringDistance(word, option);
    if (!distance) {
      return i;
    }
    if (distance < lowestDistance) {
      lowestDistance = distance;
      closestIndex = i;
    }
  }

  if (options[closestIndex]?.length / 3 > lowestDistance) {
    return closestIndex;
  }
  return -1;
}

/** @param {Tesseract.Line[]} lines **/
function processOneRowOCR(lines, action, options, realNames) {
  const match = realNames[findClosest(lines?.[0]?.text, options)];
  const selector = `.pokemon.t${action.teamIndex} .pokemon-${action.kind}`;
  if (match) {
    TEAM[action.teamIndex][action.kind] = match;
  }

  return { found: !!match, selector, value: match };
}

/** @param {Tesseract.Line[]} lines **/
function processNameOCR(lines, action) {
  return processOneRowOCR(lines, action, speciesMatchNames, SPECIES_NAMES);
}

/** @param {Tesseract.Line[]} lines **/
function processItemOCR(lines, action) {
  return processOneRowOCR(lines, action, itemMatchNames, ITEM_NAMES);
}

/** @param {Tesseract.Line[]} lines **/
function processAbilityOCR(lines, action) {
  return processOneRowOCR(lines, action, abilityMatchNames, ABILITY_NAMES);
}

/** @param {Tesseract.Line[]} lines **/
function processMovesOCR(lines, action) {
  const match = MOVE_NAMES[findClosest(lines?.[0]?.text, moveMatchNames)];
  const selector = `.pokemon.t${action.teamIndex} .pokemon-move.m${action.index}`;

  if (match) {
    TEAM[action.teamIndex].moves[action.index] = match;
  }

  return { found: !!match, selector, value: match };
}

/** @param {Tesseract.Line[]} lines **/
function processStatsOCR(lines, action) {
  const stat = parseInt(lines?.[0]?.text, 10);
  const { statName, teamIndex } = action;

  const selector = `.pokemon.t${teamIndex} .pokemon-stat.${statName}`;
  const found = !(isNaN(stat) || stat < 10 || stat > 362);
  if (found) {
    TEAM[teamIndex].stats[statName] = stat;
  }

  return { found, selector, value: stat };
}

/** @param {Tesseract.Line[]} lines **/
function processEvsOCR(lines, action) {
  const ev = parseInt(lines?.[0]?.text, 10);
  const { statName, teamIndex } = action;

  const selector = `.pokemon.t${teamIndex} .pokemon-ev.${statName}`;
  const found = !(isNaN(ev) || ev < 0 || ev > 32);
  if (found) {
    TEAM[teamIndex].evs[statName] = ev;
  }

  return { found, selector, ev, value: ev };
}

function getMovesInfoBoxActions() {
  return [
    { kind: 'name', workerKind: 'text', callback: processNameOCR },
    { kind: 'ability', workerKind: 'text', callback: processAbilityOCR },
    { kind: 'item', workerKind: 'text', callback: processItemOCR },
    { kind: 'moves', workerKind: 'text', index: 0, callback: processMovesOCR },
    { kind: 'moves', workerKind: 'text', index: 1, callback: processMovesOCR },
    { kind: 'moves', workerKind: 'text', index: 2, callback: processMovesOCR },
    { kind: 'moves', workerKind: 'text', index: 3, callback: processMovesOCR },
  ];
}

function getStatsInfoBoxActions() {
  return [
    { kind: 'statsLeft', workerKind: 'numbers', index: 0, statName: 'hp', callback: processStatsOCR },
    { kind: 'statsLeft', workerKind: 'numbers', index: 1, statName: 'atk', callback: processStatsOCR },
    { kind: 'statsLeft', workerKind: 'numbers', index: 2, statName: 'def', callback: processStatsOCR },
    { kind: 'statsRight', workerKind: 'numbers', index: 0, statName: 'spa', callback: processStatsOCR },
    { kind: 'statsRight', workerKind: 'numbers', index: 1, statName: 'spd', callback: processStatsOCR },
    { kind: 'statsRight', workerKind: 'numbers', index: 2, statName: 'spe', callback: processStatsOCR },
    { kind: 'evsLeft', workerKind: 'numbers', index: 0, statName: 'hp', callback: processEvsOCR },
    { kind: 'evsLeft', workerKind: 'numbers', index: 1, statName: 'atk', callback: processEvsOCR },
    { kind: 'evsLeft', workerKind: 'numbers', index: 2, statName: 'def', callback: processEvsOCR },
    { kind: 'evsRight', workerKind: 'numbers', index: 0, statName: 'spa', callback: processEvsOCR },
    { kind: 'evsRight', workerKind: 'numbers', index: 1, statName: 'spd', callback: processEvsOCR },
    { kind: 'evsRight', workerKind: 'numbers', index: 2, statName: 'spe', callback: processEvsOCR },
  ];
}

function getPageReadingActions(page, imageIndex) {
  const getActions = page === 'STATS' ? getStatsInfoBoxActions : getMovesInfoBoxActions;
  const actions = [];
  for (let i = 0; i < 6; i++) {
    const top = INFO_BOX_DIMS['r' + Math.floor(i / 2)];
    const left = INFO_BOX_DIMS['c' + (i % 2)];
    const pokemonActions = getActions();

    pokemonActions.forEach(action => {
      action.teamIndex = i;
      action.imageIndex = imageIndex;
      const box = INFO_BOX_DIMS[action.kind];
      action.rectangle = {
        top: top + box.top,
        left: left + box.left,
        width: box.width,
        height: box.height,
      };

      if (box.rows) {
        action.rectangle.height /= box.rows;
        action.rectangle.top += action.index * action.rectangle.height;
      }

      actions.push(action);
    });
  }

  return actions;
}

async function parseImages() {
  cv = (cv instanceof Promise) ? await cv : cv;
  textScheduler = (textScheduler instanceof Promise) ? await textScheduler : textScheduler;
  numberScheduler = (numberScheduler instanceof Promise) ? await numberScheduler : numberScheduler;
  speciesMatchNames = SPECIES_NAMES.map(species => species.split('-')[0].toLowerCase());
  itemMatchNames = ITEM_NAMES.map(item => item.toLowerCase());
  abilityMatchNames = ABILITY_NAMES.map(ability => ability.toLowerCase());
  moveMatchNames = MOVE_NAMES.map(move => move.toLowerCase());

  const indexes = [0, 1];

  const pages = indexes.map(preprocessImage);

  if (pages.some(page => !page)) {
    return;
  }

  if (pages[0] === pages[1]) {
    console.warn('Both images are of the same selection page', pages[0]);
    return;
  }

  pages.forEach(getNatures);

  let actions = pages.flatMap(getPageReadingActions);
  const attemptedFilters = [null, { low: [0, 0, 0], high: [255, 52, 255] }, { low: [106, 62, 152], high: [125, 111, 255] }];
  const evTotals = new Array(6).fill(0);
  for (const attemptedFilter of attemptedFilters) {
    let canvasSuffix = '-processed';
    if (attemptedFilter) {
      canvasSuffix += '-alt';

      indexes.forEach(index => {
        const image = cv.imread(document.getElementById(`i${index}-processed`));
        cv.cvtColor(image, image, cv.COLOR_RGB2HSV);
        inRangeThreshold(image, image, attemptedFilter.low, attemptedFilter.high);
        cv.imshow(document.getElementById(`i${index}${canvasSuffix}`), image);
        image.delete();
      });
    }

    const failedClass = attemptedFilters === attemptedFilters.at(-1) ? 'bad' : 'maybe';
    const canvases = indexes.map(index => document.getElementById(`i${index}${canvasSuffix}`));
    const actionResults = await Promise.all(actions.map(async (action) => {
      const scheduler = action.workerKind === 'numbers' ? numberScheduler : textScheduler;
      return scheduler
        .addJob('recognize',
          canvases[action.imageIndex],
          { rectangle: action.rectangle },
          { text: false, blocks: true, hocr: false, tsv: false })
        .then(result => {
          const lines = result.data.blocks?.[0]?.paragraphs?.[0].lines.sort((a, b) => b.confidence - a.confidence);
          const { found, selector, value, ev } = action.callback(lines, action);
          const loading = document.querySelector('#loading-symbols ' + selector);

          if (found) {
            loading.classList.remove('maybe');
            loading.classList.add('good');

            if (ev !== undefined) {
              evTotals[action.teamIndex] += ev;
            }

            document.querySelector(`.team-display ${selector} input`).value = value;
            return true;
          }
          else {
            loading.classList.add(failedClass);
            return false;
          }
        })
        .catch((e) => (console.error(e, action), false));
    }));

    actions = actions.filter((action, i) => {
      if (!action.kind.startsWith('evs')) {
        return !actionResults[i];
      }
      if (evTotals[action.index] === 66) {
        return false;
      }
      const ev = TEAM[action.teamIndex].evs[action.statName];
      if (ev === 0 || ev === 2 || ev === 32) {
        return false;
      }
      evTotals[action.index] -= ev;
      return true;
    });

    if (!actions.length) {
      break;
    }
  }

  textScheduler.terminate();
  numberScheduler.terminate();
}

const startButton = document.getElementById('start-create');

['upload-moves', 'upload-stats'].forEach((id, i) => {
  const inputElement = document.getElementById(id);
  const uploadButton = document.querySelector(`[for=${id}] .upload-button`);
  const imageSource = document.getElementById(`i${i}-src`);
  inputElement.addEventListener('change', (e) => imageSource.src = URL.createObjectURL(e.target.files[0]));

  imageSource.onload = () => {
    startButton.classList.add(`i${i}-ready`);
    uploadButton.src = imageSource.src;
    uploadButton.classList.add('ready');
  };
});

startButton.onclick = () => {
  if (!(startButton.classList.contains('i0-ready') && startButton.classList.contains('i1-ready'))) {
    return;
  }

  createPokemonElements(1);
  createPokemonElements(2);
  for (const warning of document.getElementsByClassName('warning')) {
    warning.innerHTML =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#000">
<path d="M11,17h2V11H11v6Zm1.71-8.29Q13,8.42 13,8q0-0.43-0.29-0.71T12,7T11.29,7.29T11,8q0,0.42 0.29,0.71T12,9t0.71-0.29ZM12,22q-2.07,0-3.9-0.79q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22Zm0-2q3.35,0 5.68-2.32T20,12T17.68,6.32T12,4T6.33,6.32T4,12t2.33,5.68T12,20Zm0-8Z"/>
</svg>` +
      warning.innerHTML;
  }
  document.body.classList.value = 'stage-1';

  setTimeout(() => parseImages().finally(() => {
    const changeEvent = new CustomEvent('change');
    for (const inputElement of document.getElementsByTagName('input')) {
      inputElement.dispatchEvent(changeEvent);
    }
    document.body.classList.value = 'stage-2';
  }),
    10);
};

startButton.ondblclick = () => {
  createPokemonElements(2);
  document.body.classList.value = 'stage-2';
};
