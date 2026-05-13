const graph = {
  A: ['D', 'O', 'G'],
  D: ['B', 'J'],
  O: ['C', 'E'],
  G: [],
  B: [],
  J: ['H', 'K'],
  H: [],
  K: ['L'],
  L: [],
  C: ['W', 'P'],
  W: [],
  P: [],
  E: ['Z', 'F'],
  Z: [],
  F: [],
};

const heuristic = {
  A: 1, B: 3, C: 6, D: 1, E: 4, F: 6, G: 2, H: 4, J: 4,
  K: 5, L: Infinity, O: 3, P: 4, W: 8, Z: Infinity
};

const positions = {
  A: { x: 600, y: 60 },
  D: { x: 290, y: 165 },
  O: { x: 600, y: 165 },
  G: { x: 910, y: 165 },
  B: { x: 150, y: 290 },
  J: { x: 430, y: 290 },
  C: { x: 600, y: 290 },
  E: { x: 900, y: 290 },
  H: { x: 150, y: 430 },
  K: { x: 430, y: 430 },
  W: { x: 520, y: 430 },
  P: { x: 700, y: 430 },
  Z: { x: 820, y: 430 },
  F: { x: 1020, y: 430 },
  L: { x: 430, y: 560 }
};

const solutions = new Set(['L', 'Z']);

const svg = document.getElementById('graph');
const logEl = document.getElementById('log');
const runSimpleBtn = document.getElementById('runSimple');
const runSteepBtn = document.getElementById('runSteep');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const autoBtn = document.getElementById('autoBtn');
const resetBtn = document.getElementById('resetBtn');
const simpleVisitedEl = document.getElementById('simpleVisited');
const simpleGeneratedEl = document.getElementById('simpleGenerated');
const simplePathEl = document.getElementById('simplePath');
const steepVisitedEl = document.getElementById('steepVisited');
const steepGeneratedEl = document.getElementById('steepGenerated');
const steepPathEl = document.getElementById('steepPath');
const codeMode = document.getElementById('codeMode');
const simpleCodeTitle = document.getElementById('simpleCodeTitle');
const steepCodeTitle = document.getElementById('steepCodeTitle');
const simpleCodeBlock = document.getElementById('simpleCodeBlock');
const steepCodeBlock = document.getElementById('steepCodeBlock');

const nodeEls = {};
const edgeEls = {};

let activeMode = null;
let activeSteps = [];
let activeStepIndex = 0;
let autoTimer = null;
let currentState = null;

const codeSnippets = {
  pseudo: {
    simple: {
      title: 'Escalada Simple - Pseudocódigo',
      content: `Inicio
1. Nodo actual = inicio
2. Mientras el nodo actual no sea solución hacer:
   2.1. Generar los hijos de izquierda a derecha.
   2.2. Elegir el primer hijo mejor que el actual.
   2.3. Si existe, moverme a ese hijo.
   2.4. Si no existe, detenerse.

Fin`
    },
    steep: {
      title: 'Máxima Pendiente - Pseudocódigo',
      content: `Inicio
1. Nodo actual = inicio
2. Mientras el nodo actual no sea solución hacer:
   2.1. Generar todos los hijos de izquierda a derecha.
   2.2. Elegir el hijo con mayor heurística.
   2.3. Si el hijo elegido mejora al actual, moverme a ese hijo.
   2.4. Si no mejora, detenerse.

Fin`
    }
  },
  js: {
    simple: {
      title: 'Escalada Simple - JavaScript',
      content: `Inicio
1. function runSimple() {
2.   let current = 'A';
3.   while (current && !solutions.has(current)) {
4.     const children = graph[current] || [];
 5.     const next = children.find((child) => heuristic[child] > heuristic[current]);
6.     if (!next) break;
7.     current = next;
8.   }
9. }

Fin`
    },
    steep: {
      title: 'Máxima Pendiente - JavaScript',
      content: `Inicio
1. function runSteepest() {
2.   let current = 'A';
3.   while (current && !solutions.has(current)) {
4.     const children = graph[current] || [];
5.     const best = children.reduce((acc, child) =>
6.       acc === null || heuristic[child] > heuristic[acc] ? child : acc, null);
7.     if (!best || heuristic[best] < heuristic[current]) break;
8.     current = best;
9.   }
10. }

Fin`
    }
  }
};

function el(tag, attrs = {}) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function buildGraph() {
  svg.innerHTML = '';
  const seen = new Set();

  Object.entries(graph).forEach(([u, neighbors]) => {
    neighbors.forEach((v) => {
      const key = `${u}-${v}`;
      if (seen.has(key)) return;
      seen.add(key);

      const p1 = positions[u];
      const p2 = positions[v];
      const line = el('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, class: 'edge', 'data-edge': key });
      const label = el('text', { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 - 8, class: 'edge-label', 'text-anchor': 'middle' });
      label.textContent = '';
      svg.append(line, label);
      edgeEls[key] = line;
    });
  });

  Object.entries(positions).forEach(([id, p]) => {
    const g = el('g', { class: 'node unvisited', 'data-node': id });
    g.appendChild(el('circle', { cx: p.x, cy: p.y, r: 28 }));
    const t = el('text', { x: p.x, y: p.y + 7, 'text-anchor': 'middle' });
    t.textContent = id;
    const h = el('text', { x: p.x, y: p.y + 46, 'text-anchor': 'middle', class: 'small' });
    h.textContent = `h=${heuristic[id]}`;
    g.append(t, h);
    svg.appendChild(g);
    nodeEls[id] = g;
  });
}

function clearClasses() {
  Object.values(nodeEls).forEach((node) => node.classList.remove('generated', 'current', 'solution'));
  Object.values(edgeEls).forEach((edge) => edge.classList.remove('active', 'final'));
}

function setActiveButton(mode) {
  runSimpleBtn.classList.toggle('active', mode === 'simple');
  runSteepBtn.classList.toggle('active', mode === 'steep');
}

function stopAuto() {
  if (autoTimer) clearInterval(autoTimer);
  autoTimer = null;
  autoBtn.textContent = 'Auto';
}

function syncControls() {
  prevBtn.disabled = !activeMode || activeStepIndex <= 1;
  nextBtn.disabled = !activeMode || activeStepIndex >= activeSteps.length;
  autoBtn.disabled = !activeMode || activeSteps.length === 0;
}

function markPath(path) {
  path.forEach((id) => nodeEls[id].classList.add('solution'));
  for (let i = 0; i < path.length - 1; i += 1) {
    const key = `${path[i]}-${path[i + 1]}`;
    if (edgeEls[key]) edgeEls[key].classList.add('final');
  }
}

function buildSimpleSteps() {
  const steps = [];
  let current = 'A';
  const path = [];
  const visited = [];
  const generated = [];

  while (current && !solutions.has(current)) {
    const children = graph[current] || [];
    steps.push({ type: 'visit', node: current, log: `Visitado: ${current}`, visited: [...visited, current], generated: [...generated], path: [...path, current] });
    visited.push(current);
    path.push(current);

    let next = null;
    for (const child of children) {
      if (!generated.includes(child)) generated.push(child);
      steps.push({ type: 'generate', node: child, log: `Generado: ${child} desde ${current}`, visited: [...visited], generated: [...generated], path: [...path] });
      if (heuristic[child] > heuristic[current]) {
        next = child;
        break;
      }
    }

    if (!next) {
      steps.push({ type: 'stop', log: `Sin mejora desde ${current}, se detiene.`, visited: [...visited], generated: [...generated], path: [...path] });
      break;
    }

    steps.push({ type: 'choose', node: next, log: `Se elige ${next} como mejor hijo de ${current}.`, visited: [...visited], generated: [...generated], path: [...path] });
    current = next;
  }

  if (current && solutions.has(current)) {
    steps.push({ type: 'goal', node: current, log: `Solución alcanzada en ${current}.`, visited: [...visited, current], generated: [...generated], path: [...path, current] });
  }

  return steps;
}

function buildSteepSteps() {
  const steps = [];
  let current = 'A';
  const path = [];
  const visited = [];
  const generated = [];

  while (current && !solutions.has(current)) {
    const children = graph[current] || [];
    steps.push({ type: 'visit', node: current, log: `Visitado: ${current}`, visited: [...visited, current], generated: [...generated], path: [...path, current] });
    visited.push(current);
    path.push(current);

    children.forEach((child) => {
      if (!generated.includes(child)) generated.push(child);
      steps.push({ type: 'generate', node: child, log: `Generado: ${child} desde ${current}`, visited: [...visited], generated: [...generated], path: [...path] });
    });

    const best = children.reduce((acc, child) => {
      if (acc === null) return child;
      return heuristic[child] > heuristic[acc] ? child : acc;
    }, null);

    if (!best || heuristic[best] < heuristic[current]) {
      steps.push({ type: 'stop', log: `No hay hijo mejor que ${current}, se detiene.`, visited: [...visited], generated: [...generated], path: [...path] });
      break;
    }

    steps.push({ type: 'choose', node: best, log: `Se elige ${best} por máxima pendiente.`, visited: [...visited], generated: [...generated], path: [...path] });
    current = best;
  }

  if (current && solutions.has(current)) {
    steps.push({ type: 'goal', node: current, log: `Solución alcanzada en ${current}.`, visited: [...visited, current], generated: [...generated], path: [...path, current] });
  }

  return steps;
}

function applyStep(step, prefix) {
  currentState = step;
  clearClasses();
  if (step.path) {
    step.path.forEach((id) => nodeEls[id].classList.add('current'));
  }
  if (step.node && nodeEls[step.node]) {
    nodeEls[step.node].classList.add(step.type === 'goal' ? 'solution' : 'current');
  }
  if (step.generated) {
    step.generated.forEach((id) => {
      if (nodeEls[id] && !nodeEls[id].classList.contains('current') && !nodeEls[id].classList.contains('solution')) {
        nodeEls[id].classList.add('generated');
      }
    });
  }
  if (step.path && step.path.length > 1) {
    for (let i = 0; i < step.path.length - 1; i += 1) {
      const key = `${step.path[i]}-${step.path[i + 1]}`;
      if (edgeEls[key]) edgeEls[key].classList.add('active');
    }
  }
  if (step.type === 'goal' && step.path) markPath(step.path);

  if (prefix === 'simple') {
    simpleVisitedEl.textContent = step.visited.join(' -> ') || '-';
    simpleGeneratedEl.textContent = step.generated.join(' -> ') || '-';
    simplePathEl.textContent = step.path.join(' -> ') || '-';
  } else {
    steepVisitedEl.textContent = step.visited.join(' -> ') || '-';
    steepGeneratedEl.textContent = step.generated.join(' -> ') || '-';
    steepPathEl.textContent = step.path.join(' -> ') || '-';
  }
  logEl.textContent = step.log;
}

function applyCurrentState() {
  if (!currentState || !activeMode) return;
  applyStep(currentState, activeMode);
}

function startMode(mode) {
  stopAuto();
  activeMode = mode;
  setActiveButton(mode);
  activeSteps = mode === 'simple' ? buildSimpleSteps() : buildSteepSteps();
  activeStepIndex = 0;
  autoBtn.textContent = 'Auto';
  if (activeSteps.length) {
    currentState = null;
    advanceStep();
  }
  syncControls();
}

function advanceStep() {
  if (!activeMode || activeStepIndex >= activeSteps.length) return;
  applyStep(activeSteps[activeStepIndex], activeMode);
  activeStepIndex += 1;
  syncControls();
}

function previousStep() {
  if (!activeMode || activeStepIndex <= 1) return;
  activeStepIndex -= 1;
  applyStep(activeSteps[activeStepIndex - 1], activeMode);
  syncControls();
}

function resetAll() {
  stopAuto();
  activeMode = null;
  setActiveButton(null);
  activeSteps = [];
  activeStepIndex = 0;
  currentState = null;
  clearClasses();
  simpleVisitedEl.textContent = '-';
  simpleGeneratedEl.textContent = '-';
  simplePathEl.textContent = '-';
  steepVisitedEl.textContent = '-';
  steepGeneratedEl.textContent = '-';
  steepPathEl.textContent = '-';
  logEl.textContent = '';
  syncControls();
}

function renderCode(mode) {
  const snippets = codeSnippets[mode] || codeSnippets.pseudo;
  simpleCodeTitle.textContent = snippets.simple.title;
  steepCodeTitle.textContent = snippets.steep.title;
  simpleCodeBlock.textContent = snippets.simple.content;
  steepCodeBlock.textContent = snippets.steep.content;
}

buildGraph();
resetAll();
renderCode(codeMode.value);

runSimpleBtn.addEventListener('click', () => startMode('simple'));
runSteepBtn.addEventListener('click', () => startMode('steep'));
prevBtn.addEventListener('click', previousStep);
nextBtn.addEventListener('click', advanceStep);
autoBtn.addEventListener('click', () => {
  if (!activeMode || autoBtn.disabled) return;
  if (autoTimer) {
    stopAuto();
    return;
  }
  autoBtn.textContent = 'Pausar';
  autoTimer = setInterval(() => {
    if (activeStepIndex >= activeSteps.length) {
      stopAuto();
      return;
    }
    advanceStep();
  }, 900);
});
resetBtn.addEventListener('click', resetAll);
codeMode.addEventListener('change', () => renderCode(codeMode.value));
