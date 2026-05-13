const graph = {
  1: { 2: 200 },
  2: { 1: 200, 3: 150, 4: 350, 5: 450 },
  3: { 2: 150, 5: 400, 6: 225 },
  4: { 2: 350, 5: 300 },
  5: { 2: 450, 3: 400, 4: 300, 7: 250 },
  6: { 3: 225, 7: 450 },
  7: { 5: 250, 6: 450, 8: 125 },
  8: { 7: 125 }
};

const heuristic = { 1: 800, 2: 650, 3: 500, 4: 650, 5: 325, 6: 375, 7: 125, 8: 0 };

const positions = {
  1: { x: 90, y: 260 },
  2: { x: 250, y: 260 },
  3: { x: 380, y: 140 },
  4: { x: 380, y: 380 },
  5: { x: 530, y: 260 },
  6: { x: 540, y: 95 },
  7: { x: 700, y: 260 },
  8: { x: 840, y: 260 }
};

const svg = document.getElementById('graph');
const logEl = document.getElementById('log');
const resultEl = document.getElementById('result');
const currentEl = document.getElementById('currentNode');
const openEl = document.getElementById('openSet');
const closedEl = document.getElementById('closedSet');
const summaryEl = document.getElementById('summary');
const startBtn = document.getElementById('startBtn');
const prevBtn = document.getElementById('prevBtn');
const stepBtn = document.getElementById('stepBtn');
const autoBtn = document.getElementById('autoBtn');
const resetBtn = document.getElementById('resetBtn');
const codeMode = document.getElementById('codeMode');
const codeTitle = document.getElementById('codeTitle');
const codeBlock = document.getElementById('codeBlock');

let steps = [];
let stepIndex = 0;
let running = false;
let autoTimer = null;
let currentSnapshots = [];
const nodeEls = {};
const edgeEls = {};

const codeSnippets = {
  pseudo: {
    title: 'Pseudocódigo',
    content: `Inicio
// Se inicializan las estructuras principales.
1. Abrir = {inicio}
2. Cerrar = { }
3. g[inicio] = 0
4. f[inicio] = h[inicio]

Proceso
// Se repite mientras existan nodos por evaluar.
5. Mientras Abrir no esté vacío hacer:
   5.1. Tomar como actual el nodo con menor f en Abrir.
   5.2. Si actual = meta, entonces:
        - Reconstruir el camino.
        - Terminar.
   5.3. Quitar actual de Abrir.
   5.4. Agregar actual a Cerrar.
   5.5. Para cada vecino de actual hacer:
        // Se calcula un costo tentativo para el vecino.
        - Si vecino no está en Cerrar:
          * costo = g[actual] + peso(actual, vecino)
          * Si costo < g[vecino], entonces:
            - padre[vecino] = actual
            - g[vecino] = costo
            - f[vecino] = g[vecino] + h[vecino]
            - Agregar vecino a Abrir

Fin`
  },
  js: {
    title: 'Versión en JavaScript',
    content: `Inicio
// Se inicializan las estructuras equivalentes en JavaScript.
1. function aStar(start, goal) {
2.   const openSet = new Set([start]);
3.   const closedSet = new Set();
4.   const cameFrom = {};
5.   const gScore = {};
6.   const fScore = {};

Proceso
// Se asignan los costos iniciales y se inicia la búsqueda.
7.   gScore[start] = 0;
8.   fScore[start] = heuristic[start];

9.   while (openSet.size) {
10.    let current = null;
11.    let bestF = Infinity;

12.    for (const node of openSet) {
13.      if (fScore[node] < bestF) {
14.        bestF = fScore[node];
15.        current = node;
16.      }
17.    }

18.    if (current === goal) {
19.      return buildPath(cameFrom, current);
20.    }

21.    openSet.delete(current);
22.    closedSet.add(current);

23.    for (const [neighbor, cost] of Object.entries(graph[current])) {
24.      const tentativeG = gScore[current] + cost;
25.      if (tentativeG < gScore[neighbor]) {
26.        cameFrom[neighbor] = current;
27.        gScore[neighbor] = tentativeG;
28.        fScore[neighbor] = tentativeG + heuristic[neighbor];
29.        openSet.add(Number(neighbor));
30.      }
31.    }
32.  }
33. }

Fin`
  }
};

function createEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function buildEdges() {
  const seen = new Set();
  for (const [u, neighbors] of Object.entries(graph)) {
    for (const [v, weight] of Object.entries(neighbors)) {
      const key = [Math.min(+u, +v), Math.max(+u, +v)].join('-');
      if (seen.has(key)) continue;
      seen.add(key);

      const p1 = positions[u];
      const p2 = positions[v];
      const line = createEl('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, class: 'edge', 'data-edge': key });
      const label = createEl('text', {
        x: (p1.x + p2.x) / 2,
        y: (p1.y + p2.y) / 2 - 8,
        class: 'edge-label',
        'text-anchor': 'middle'
      });
      label.textContent = weight;
      svg.append(line, label);
      edgeEls[key] = line;
    }
  }
}

function buildNodes() {
  for (const [id, p] of Object.entries(positions)) {
    const g = createEl('g', { class: 'node unvisited', 'data-node': id });
    g.appendChild(createEl('circle', { cx: p.x, cy: p.y, r: 28 }));

    const num = createEl('text', { x: p.x, y: p.y + 7, 'text-anchor': 'middle' });
    num.textContent = id;
    g.appendChild(num);

    const h = createEl('text', { x: p.x, y: p.y + 46, 'text-anchor': 'middle', class: 'small' });
    h.textContent = `h=${heuristic[id]}`;
    g.appendChild(h);

    svg.appendChild(g);
    nodeEls[id] = g;
  }
}

function buildGraph() {
  svg.innerHTML = '';
  buildEdges();
  buildNodes();
}

function renderCode(mode) {
  const snippet = codeSnippets[mode] || codeSnippets.pseudo;
  codeTitle.textContent = snippet.title;
  codeBlock.textContent = snippet.content;
}

function aStar(start, goal) {
  const openSet = new Set([start]);
  const closedSet = new Set();
  const cameFrom = {};
  const gScore = {};
  const fScore = {};
  const snapshots = [];

  for (let i = 1; i <= 8; i += 1) {
    gScore[i] = Infinity;
    fScore[i] = Infinity;
  }
  gScore[start] = 0;
  fScore[start] = heuristic[start];

  snapshots.push({ message: `Inicio en ciudad ${start}.`, openSet: [...openSet], closedSet: [...closedSet], current: start, path: null });

  while (openSet.size) {
    let current = null;
    let bestF = Infinity;

    for (const node of openSet) {
      if (fScore[node] < bestF) {
        bestF = fScore[node];
        current = node;
      }
    }

    if (current === goal) {
      const path = [current];
      let cursor = current;
      while (cameFrom[cursor] != null) {
        cursor = cameFrom[cursor];
        path.push(cursor);
      }
      path.reverse();

      snapshots.push({
        message: `Meta alcanzada. Camino: ${path.join(' -> ')}. Costo total: ${gScore[goal]}.`,
        openSet: [...openSet],
        closedSet: [...closedSet],
        current,
        path
      });
      return snapshots;
    }

    openSet.delete(current);
    closedSet.add(current);

    snapshots.push({
      message: `Evaluando ciudad ${current} con f=${fScore[current]}.`,
      openSet: [...openSet],
      closedSet: [...closedSet],
      current,
      path: null
    });

    for (const [neighborStr, cost] of Object.entries(graph[current])) {
      const neighbor = Number(neighborStr);
      if (closedSet.has(neighbor)) continue;

      const tentativeG = gScore[current] + cost;
      if (tentativeG < gScore[neighbor]) {
        cameFrom[neighbor] = current;
        gScore[neighbor] = tentativeG;
        fScore[neighbor] = tentativeG + heuristic[neighbor];
        openSet.add(neighbor);

        snapshots.push({
          message: `Se actualiza ${neighbor}: g=${tentativeG}, h=${heuristic[neighbor]}, f=${fScore[neighbor]}.`,
          openSet: [...openSet],
          closedSet: [...closedSet],
          current: neighbor,
          path: null
        });
      }
    }
  }

  snapshots.push({ message: 'No se encontró camino.', openSet: [], closedSet: [...closedSet], current: null, path: null });
  return snapshots;
}

function setNodeClass(id, className) {
  const node = nodeEls[id];
  if (!node) return;
  node.classList.remove('unvisited', 'open', 'closed', 'current', 'path');
  node.classList.add(className);
}

function clearNodeClasses() {
  for (const id of Object.keys(positions)) setNodeClass(id, 'unvisited');
}

function clearEdgeClasses() {
  Object.values(edgeEls).forEach((edge) => edge.classList.remove('final', 'active'));
}

function markPath(path) {
  if (!path || path.length < 2) return;
  for (let i = 0; i < path.length - 1; i += 1) {
    const key = [Math.min(path[i], path[i + 1]), Math.max(path[i], path[i + 1])].join('-');
    const edge = edgeEls[key];
    if (edge) edge.classList.add('final');
  }
}

function render(state) {
  clearNodeClasses();
  clearEdgeClasses();

  for (const id of state.closedSet) setNodeClass(id, 'closed');
  for (const id of state.openSet) setNodeClass(id, 'open');
  if (state.current != null) setNodeClass(state.current, 'current');
  if (state.path) {
    for (const id of state.path) setNodeClass(id, 'path');
    markPath(state.path);
  }

  currentEl.textContent = state.current ?? '-';
  openEl.textContent = state.openSet.length ? state.openSet.join(', ') : '-';
  closedEl.textContent = state.closedSet.length ? state.closedSet.join(', ') : '-';
  logEl.textContent = state.message;

  if (state.path) {
    const totalCost = state.path.reduce((sum, node, index) => {
      if (index === 0) return 0;
      const prev = state.path[index - 1];
      return sum + graph[prev][node];
    }, 0);
    resultEl.textContent = `Ruta final: ${state.path.join(' -> ')}\nCosto total: ${totalCost}`;
    summaryEl.textContent = 'La ruta óptima hallada por A* es 1 -> 2 -> 5 -> 7 -> 8 con costo 1025.';
  }
}

function syncControls() {
  prevBtn.disabled = !running || stepIndex <= 1;
  stepBtn.disabled = !running || stepIndex >= steps.length;
  autoBtn.disabled = !running || steps.length === 0;
}

function showCurrentStep() {
  if (stepIndex >= steps.length) return;
  render(steps[stepIndex]);
  stepIndex += 1;
  syncControls();
}

function showPreviousStep() {
  if (!running || stepIndex <= 1) return;
  stepIndex -= 1;
  render(steps[stepIndex - 1]);
  syncControls();
}

function stopAuto() {
  if (autoTimer) clearInterval(autoTimer);
  autoTimer = null;
  autoBtn.textContent = 'Ejecución automática';
}

startBtn.addEventListener('click', () => {
  steps = aStar(1, 8);
  stepIndex = 0;
  running = true;
  resultEl.textContent = 'A* iniciado.';
  showCurrentStep();
});

prevBtn.addEventListener('click', showPreviousStep);
stepBtn.addEventListener('click', () => showCurrentStep());

autoBtn.addEventListener('click', () => {
  if (!running) return;
  if (autoTimer) {
    stopAuto();
    return;
  }

  autoBtn.textContent = 'Pausar';
  autoTimer = setInterval(() => {
    if (stepIndex >= steps.length) {
      stopAuto();
      return;
    }
    showCurrentStep();
  }, 900);
});

resetBtn.addEventListener('click', () => {
  stopAuto();
  steps = [];
  stepIndex = 0;
  running = false;
  syncControls();
  currentEl.textContent = '-';
  openEl.textContent = '-';
  closedEl.textContent = '-';
  logEl.textContent = '';
  resultEl.textContent = 'Aún no calculado.';
  summaryEl.textContent = 'Presiona Iniciar para ver la ejecución paso a paso.';
  clearNodeClasses();
  clearEdgeClasses();
});

buildGraph();
clearNodeClasses();
resultEl.textContent = 'Aún no calculado.';
renderCode(codeMode.value);
syncControls();

codeMode.addEventListener('change', () => {
  renderCode(codeMode.value);
});
