(() => {
  const ATLAS_PATH = "atlas.png";
  const TILE = 16;
  const CHUNK_SIZE = 16;
  const TEXT_COLS_PER_CHUNK = CHUNK_SIZE - 1;

  const WORLD_RADIUS_X = 2;
  const WORLD_RADIUS_Y = 2;

  const VIEW_CHUNKS_X = 5;
  const VIEW_CHUNKS_Y = 5;

  const FPS = 60;
  const DRAG_PAN_SPEED = 1.0;
  const ZOOM_MIN = 0.5;
  const ZOOM_MAX = 2.5;
  const ZOOM_STEP = 0.1;

  const SNAKE_LENGTH = 5;
  const SNAKE_STEP_INTERVAL = 0.16;
  const LETTER_RESPAWN_DELAY_SEC = 10.0;
  const LETTER_RESPAWN_ANIM_SEC = 0.8;

  const WHITE = "#ffffff";
  const SNAKE_COLOR = "rgb(220, 30, 30)";

  const CHUNK_PX = CHUNK_SIZE * TILE;
  const WORLD_CHUNKS_X = WORLD_RADIUS_X * 2 + 1;
  const WORLD_CHUNKS_Y = WORLD_RADIUS_Y * 2 + 1;
  const WORLD_TILES_X = WORLD_CHUNKS_X * CHUNK_SIZE;
  const WORLD_TILES_Y = WORLD_CHUNKS_Y * CHUNK_SIZE;

  const canvas = document.getElementById("world");
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;
  document.title = "temiralinov";

  let screenWidth = 0;
  let screenHeight = 0;

  function resize() {
    screenWidth = window.innerWidth;
    screenHeight = window.innerHeight;
    canvas.width = screenWidth;
    canvas.height = screenHeight;
  }

  resize();
  window.addEventListener("resize", resize);

  function wrapCentered(value, radius) {
    const size = radius * 2 + 1;
    return ((value + radius) % size + size) % size - radius;
  }

  function centeredToIndex(value, radius) {
    return value + radius;
  }

  function indexToCentered(value, radius) {
    return value - radius;
  }

  function wrapFloat(value, size) {
    return ((value % size) + size) % size;
  }

  function chunkKey(cx, cy) {
    return `${cx}:${cy}`;
  }

  function cellKey(x, y) {
    return `${x}:${y}`;
  }

  const chunkText = new Map();
  const dirtyChunks = new Set();

  function markChunkAndNeighborsDirty(cx, cy) {
    dirtyChunks.add(chunkKey(cx, cy));
    dirtyChunks.add(chunkKey(wrapCentered(cx - 1, WORLD_RADIUS_X), cy));
    dirtyChunks.add(chunkKey(wrapCentered(cx + 1, WORLD_RADIUS_X), cy));
    dirtyChunks.add(chunkKey(cx, wrapCentered(cy - 1, WORLD_RADIUS_Y)));
    dirtyChunks.add(chunkKey(cx, wrapCentered(cy + 1, WORLD_RADIUS_Y)));
  }

  function setCell(cx, cy, x, y, symbol) {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_SIZE) return;
    if (symbol === " ") return;

    const ck = chunkKey(cx, cy);
    const vk = cellKey(x, y);
    if (!chunkText.has(ck)) chunkText.set(ck, new Map());
    const chunk = chunkText.get(ck);
    const existing = chunk.get(vk);
    if (existing && existing.symbol === symbol) return;

    chunk.set(vk, { x, y, symbol });
    markChunkAndNeighborsDirty(cx, cy);
  }

  function popCell(cx, cy, x, y) {
    const ck = chunkKey(cx, cy);
    const chunk = chunkText.get(ck);
    if (!chunk) return null;

    const vk = cellKey(x, y);
    const cell = chunk.get(vk);
    if (!cell) return null;

    chunk.delete(vk);
    if (chunk.size === 0) chunkText.delete(ck);
    markChunkAndNeighborsDirty(cx, cy);
    return cell;
  }

  function wrapTextLines(text, lineWidth) {
    if (lineWidth <= 0) return [];

    const wrapped = [];
    const paragraphs = text.split("\n");

    for (const paragraph of paragraphs) {
      if (!paragraph.trim()) {
        wrapped.push("");
        continue;
      }

      const words = paragraph.trim().split(/\s+/);
      let line = "";

      for (let word of words) {
        while (word.length > lineWidth) {
          if (line) {
            wrapped.push(line);
            line = "";
          }
          wrapped.push(word.slice(0, lineWidth));
          word = word.slice(lineWidth);
        }

        if (!line) {
          line = word;
        } else if (line.length + 1 + word.length <= lineWidth) {
          line += ` ${word}`;
        } else {
          wrapped.push(line);
          line = word;
        }
      }

      if (line) wrapped.push(line);
    }

    return wrapped;
  }

  function rowHasConflict(cx, cy, x, y, line) {
    if (y < 0 || y >= CHUNK_SIZE) return true;
    const chunk = chunkText.get(chunkKey(cx, cy));
    if (!chunk) return false;

    for (let i = 0; i < line.length; i++) {
      if (line[i] === " ") continue;
      const cellX = x + i;
      if (cellX >= CHUNK_SIZE) break;
      if (chunk.has(cellKey(cellX, y))) return true;
    }

    return false;
  }

  function writeTextToChunk(cx, cy, startX, startY, text) {
    if (startX >= TEXT_COLS_PER_CHUNK || startY >= CHUNK_SIZE) return;

    const lineWidth = TEXT_COLS_PER_CHUNK - startX;
    const lines = wrapTextLines(text, lineWidth);
    let y = startY;

    for (const line of lines) {
      while (y < CHUNK_SIZE && rowHasConflict(cx, cy, startX, y, line)) {
        y += 1;
      }
      if (y >= CHUNK_SIZE) break;

      for (let i = 0; i < line.length; i++) {
        if (line[i] !== " ") setCell(cx, cy, startX + i, y, line[i]);
      }
      y += 1;
    }
  }

  function addChunkText(cx, cy, rows) {
    for (const [y, text] of rows) {
      writeTextToChunk(cx, cy, 0, y, text);
    }
  }

  function buildDemoWorld() {
    addChunkText(0, 0, [
      [0, "Yeskendir studies"],
      [1, "Software"],
      [2, "Engineering"],
      [3, "at AITU"],
      [5, "He builds"],
      [6, "projects from"],
      [7, "idea to launch"],
      [9, "student"],
      [10, "builder"],
      [11, "creator"],
    ]);

    addChunkText(0, -1, [
      [0, "He moved from"],
      [1, "Pavlodar to"],
      [2, "Astana for"],
      [3, "university"],
      [5, "He keeps"],
      [6, "pushing"],
      [7, "forward"],
    ]);

    addChunkText(0, 1, [
      [0, "He likes making"],
      [1, "systems that"],
      [2, "feel alive"],
      [4, "small ideas"],
      [5, "can become"],
      [6, "real products"],
      [8, "future first"],
    ]);

    addChunkText(1, 0, [
      [0, "Backend is"],
      [1, "his main zone"],
      [3, "PostgreSQL"],
      [4, "schemas"],
      [5, "APIs"],
      [6, "logic"],
      [7, "deploy"],
      [9, "Docker"],
      [10, "Redis"],
    ]);

    addChunkText(-1, 0, [
      [0, "Code is not"],
      [1, "the only thing"],
      [3, "He also cares"],
      [4, "about visual"],
      [5, "style"],
      [6, "product feel"],
      [8, "minimal design"],
    ]);

    addChunkText(1, -1, [
      [0, "ClownGram is"],
      [1, "one of his"],
      [2, "big ideas"],
      [4, "words are"],
      [5, "tokens"],
      [6, "social game"],
      [8, "weird but real"],
    ]);

    addChunkText(-1, -1, [
      [0, "He likes"],
      [1, "thinking about"],
      [2, "the future"],
      [4, "new systems"],
      [5, "new formats"],
      [7, "new products"],
    ]);

    addChunkText(1, 1, [
      [0, "He experiments"],
      [1, "with games"],
      [2, "tools"],
      [3, "interfaces"],
      [5, "AI models"],
      [6, "local LLM"],
      [7, "datasets"],
    ]);

    addChunkText(-1, 1, [
      [0, "He is a"],
      [1, "student who"],
      [2, "builds a lot"],
      [4, "iterates fast"],
      [5, "tests ideas"],
      [6, "keeps going"],
    ]);

    addChunkText(0, -2, [
      [0, "He works with"],
      [1, "Java"],
      [2, "TypeScript"],
      [3, "SQL"],
      [5, "engineering"],
      [6, "mindset"],
    ]);

    addChunkText(0, 2, [
      [0, "He also builds"],
      [1, "game ideas"],
      [2, "pixel assets"],
      [3, "interfaces"],
      [5, "from concept"],
      [6, "to prototype"],
    ]);

    addChunkText(2, 0, [
      [0, "He explores"],
      [1, "automation"],
      [2, "agents"],
      [3, "pipelines"],
      [5, "GitHub"],
      [6, "Actions"],
    ]);

    addChunkText(-2, 0, [
      [0, "He likes"],
      [1, "clear structure"],
      [2, "clean logic"],
      [4, "details matter"],
      [5, "format matters"],
    ]);

    addChunkText(2, -1, [
      [0, "Monochrome"],
      [1, "minimalism"],
      [2, "black white"],
    ]);

    addChunkText(-2, -1, [
      [0, "He refines"],
      [1, "prompts"],
      [2, "systems"],
      [3, "workflows"],
    ]);

    addChunkText(2, 1, [
      [0, "He learns"],
      [1, "by building"],
      [2, "real things"],
    ]);

    addChunkText(-2, 1, [
      [0, "He wants"],
      [1, "projects that"],
      [2, "people use"],
    ]);

    addChunkText(3, 0, [[7, "keep moving"]]);
    addChunkText(-3, 0, [[7, "more to see"]]);
    addChunkText(0, -3, [[7, "same road"]]);
    addChunkText(0, 3, [[7, "new side"]]);
  }

  function getWrappedCell(cx, cy, x, y) {
    while (x < 0) {
      x += CHUNK_SIZE;
      cx = wrapCentered(cx - 1, WORLD_RADIUS_X);
    }
    while (x >= CHUNK_SIZE) {
      x -= CHUNK_SIZE;
      cx = wrapCentered(cx + 1, WORLD_RADIUS_X);
    }

    while (y < 0) {
      y += CHUNK_SIZE;
      cy = wrapCentered(cy - 1, WORLD_RADIUS_Y);
    }
    while (y >= CHUNK_SIZE) {
      y -= CHUNK_SIZE;
      cy = wrapCentered(cy + 1, WORLD_RADIUS_Y);
    }

    const chunk = chunkText.get(chunkKey(cx, cy));
    return chunk ? chunk.get(cellKey(x, y)) || null : null;
  }

  function hasSymbolAt(cx, cy, x, y) {
    return getWrappedCell(cx, cy, x, y) !== null;
  }

  function resolveJoinTile(cx, cy, x, y) {
    const east = hasSymbolAt(cx, cy, x + 1, y);
    const north = hasSymbolAt(cx, cy, x, y - 1);
    const west = hasSymbolAt(cx, cy, x - 1, y);
    const south = hasSymbolAt(cx, cy, x, y + 1);

    const count = (east ? 1 : 0) + (north ? 1 : 0) + (west ? 1 : 0) + (south ? 1 : 0);

    if (count === 0) return "join_none";
    if (count >= 3) return "join_cross";
    if (east && west) return "join_cross";
    if (north && south) return "join_cross";
    if (east && north) return "join_ne";
    if (north && west) return "join_nw";
    if (west && south) return "join_ws";
    if (south && east) return "join_se";
    if (east) return "join_east";
    if (north) return "join_north";
    if (west) return "join_west";
    return "join_south";
  }

  function resolveCurveTile(cx, cy, x, y) {
    if (hasSymbolAt(cx, cy, x, y)) return null;

    const north = hasSymbolAt(cx, cy, x, y - 1);
    const east = hasSymbolAt(cx, cy, x + 1, y);
    const west = hasSymbolAt(cx, cy, x - 1, y);
    const south = hasSymbolAt(cx, cy, x, y + 1);

    const cornerNW = north && west;
    const cornerNE = north && east;
    const cornerSE = south && east;
    const cornerSW = south && west;

    if (cornerNW && cornerNE && cornerSE && cornerSW) return "curve_all";
    if (cornerNW && cornerNE) return "curve_top";
    if (cornerNE && cornerSE) return "curve_right";
    if (cornerSE && cornerSW) return "curve_bottom";
    if (cornerSW && cornerNW) return "curve_left";
    if (cornerNW) return "curve_nw";
    if (cornerNE) return "curve_ne";
    if (cornerSE) return "curve_se";
    if (cornerSW) return "curve_sw";
    return null;
  }

  const atlasTiles = {
    join_none: { x: 0, y: 0, w: 16, h: 16 },
    join_east: { x: 16, y: 0, w: 16, h: 16 },
    join_north: { x: 32, y: 0, w: 16, h: 16 },
    join_west: { x: 48, y: 0, w: 16, h: 16 },
    join_south: { x: 64, y: 0, w: 16, h: 16 },
    join_ne: { x: 80, y: 0, w: 16, h: 16 },
    join_nw: { x: 96, y: 0, w: 16, h: 16 },
    join_ws: { x: 112, y: 0, w: 16, h: 16 },
    join_se: { x: 0, y: 16, w: 16, h: 16 },
    join_cross: { x: 16, y: 16, w: 16, h: 16 },

    curve_nw: { x: 0, y: 160, w: 16, h: 16 },
    curve_ne: { x: 16, y: 160, w: 16, h: 16 },
    curve_se: { x: 32, y: 160, w: 16, h: 16 },
    curve_sw: { x: 48, y: 160, w: 16, h: 16 },
    curve_top: { x: 64, y: 160, w: 16, h: 16 },
    curve_right: { x: 80, y: 160, w: 16, h: 16 },
    curve_bottom: { x: 96, y: 160, w: 16, h: 16 },
    curve_left: { x: 112, y: 160, w: 16, h: 16 },
    curve_all: { x: 0, y: 176, w: 16, h: 16 },
  };

  const charsOrder = "1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  for (let i = 0; i < charsOrder.length; i++) {
    const ch = charsOrder[i];
    const col = i % 8;
    const row = Math.floor(i / 8);
    atlasTiles[ch] = { x: col * 16, y: 32 + row * 16, w: 16, h: 16 };
  }

  const atlasImage = new Image();
  const tileCache = new Map();

  function getAtlasTile(name) {
    if (tileCache.has(name)) return tileCache.get(name);
    const rect = atlasTiles[name];
    if (!rect) return null;

    const tileCanvas = document.createElement("canvas");
    tileCanvas.width = TILE;
    tileCanvas.height = TILE;
    const tileCtx = tileCanvas.getContext("2d");
    tileCtx.imageSmoothingEnabled = false;
    tileCtx.drawImage(
      atlasImage,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      0,
      0,
      TILE,
      TILE
    );

    tileCache.set(name, tileCanvas);
    return tileCanvas;
  }

  function drawTile(targetCtx, tileName, x, y, size, alpha = 1) {
    const tile = getAtlasTile(tileName);
    if (!tile) return;

    targetCtx.save();
    targetCtx.globalAlpha = alpha;
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.drawImage(tile, x, y, size, size);
    targetCtx.restore();
  }

  function drawChunkToCanvas(targetCtx, cx, cy) {
    for (let localY = 0; localY < CHUNK_SIZE; localY++) {
      for (let localX = 0; localX < CHUNK_SIZE; localX++) {
        const x = localX * TILE;
        const y = localY * TILE;
        const chunk = chunkText.get(chunkKey(cx, cy));
        const cell = chunk ? chunk.get(cellKey(localX, localY)) : null;

        if (!cell) {
          const curveTile = resolveCurveTile(cx, cy, localX, localY);
          if (curveTile) drawTile(targetCtx, curveTile, x, y, TILE);
          continue;
        }

        const joinTile = resolveJoinTile(cx, cy, localX, localY);
        drawTile(targetCtx, joinTile, x, y, TILE);
        drawTile(targetCtx, cell.symbol, x, y, TILE);
      }
    }
  }

  const chunkSurfaceCache = new Map();
  const chunkVersions = new Map();
  const scaledChunkSurfaceCache = new Map();

  function getChunkSurface(cx, cy, chunkPxScaled) {
    const ck = chunkKey(cx, cy);

    if (!chunkSurfaceCache.has(ck) || dirtyChunks.has(ck)) {
      const base = document.createElement("canvas");
      base.width = CHUNK_PX;
      base.height = CHUNK_PX;
      const bctx = base.getContext("2d");
      bctx.imageSmoothingEnabled = false;
      drawChunkToCanvas(bctx, cx, cy);
      chunkSurfaceCache.set(ck, base);
      chunkVersions.set(ck, (chunkVersions.get(ck) || 0) + 1);
      dirtyChunks.delete(ck);
    }

    const base = chunkSurfaceCache.get(ck);
    if (chunkPxScaled === CHUNK_PX) return base;

    const version = chunkVersions.get(ck) || 0;
    const scaledKey = `${ck}|${version}|${chunkPxScaled}`;
    if (!scaledChunkSurfaceCache.has(scaledKey)) {
      const scaled = document.createElement("canvas");
      scaled.width = chunkPxScaled;
      scaled.height = chunkPxScaled;
      const sctx = scaled.getContext("2d");
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(base, 0, 0, chunkPxScaled, chunkPxScaled);
      scaledChunkSurfaceCache.set(scaledKey, scaled);
    }

    return scaledChunkSurfaceCache.get(scaledKey);
  }

  function getPlayerChunkAndTile(worldPos, radius) {
    const chunkIndex = Math.floor(worldPos / CHUNK_SIZE);
    const localTile = worldPos - chunkIndex * CHUNK_SIZE;
    return [indexToCentered(chunkIndex, radius), localTile, Math.floor(localTile)];
  }

  function shortestWrappedDelta(current, target, size) {
    let delta = (target - current) % size;
    if (delta < 0) delta += size;
    if (delta > size / 2) delta -= size;
    return delta;
  }

  function pickRandomWorldTile(exclude) {
    while (true) {
      const candidate = [
        Math.floor(Math.random() * WORLD_TILES_X),
        Math.floor(Math.random() * WORLD_TILES_Y),
      ];
      if (candidate[0] !== exclude[0] || candidate[1] !== exclude[1]) return candidate;
    }
  }

  function createSnake() {
    const start = [
      centeredToIndex(0, WORLD_RADIUS_X) * CHUNK_SIZE + Math.floor(CHUNK_SIZE / 2),
      centeredToIndex(0, WORLD_RADIUS_Y) * CHUNK_SIZE + Math.floor(CHUNK_SIZE / 2),
    ];

    const body = [];
    for (let i = 0; i < SNAKE_LENGTH; i++) {
      body.push([(start[0] - i + WORLD_TILES_X) % WORLD_TILES_X, start[1]]);
    }

    return {
      body,
      dir: [1, 0],
      target: pickRandomWorldTile(start),
    };
  }

  function getSafeSnakeDirections(body) {
    const [headX, headY] = body[0];
    const occupied = new Set(body.slice(0, -1).map(([x, y]) => `${x}:${y}`));
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const safe = [];

    for (const [dx, dy] of dirs) {
      const nx = (headX + dx + WORLD_TILES_X) % WORLD_TILES_X;
      const ny = (headY + dy + WORLD_TILES_Y) % WORLD_TILES_Y;
      if (!occupied.has(`${nx}:${ny}`)) safe.push([dx, dy]);
    }

    return safe;
  }

  function countFutureSafeMoves(nextHead, body) {
    const simulated = [nextHead, ...body.slice(0, -1)];
    const occupied = new Set(simulated.slice(0, -1).map(([x, y]) => `${x}:${y}`));

    let freeMoves = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = (nextHead[0] + dx + WORLD_TILES_X) % WORLD_TILES_X;
      const ny = (nextHead[1] + dy + WORLD_TILES_Y) % WORLD_TILES_Y;
      if (!occupied.has(`${nx}:${ny}`)) freeMoves += 1;
    }
    return freeMoves;
  }

  function chooseSnakeDirection(body, target, currentDir) {
    const safeDirs = getSafeSnakeDirections(body);
    if (safeDirs.length === 0) return [0, 0];

    const [headX, headY] = body[0];
    const dx = shortestWrappedDelta(headX, target[0], WORLD_TILES_X);
    const dy = shortestWrappedDelta(headY, target[1], WORLD_TILES_Y);
    const reverse = [-currentDir[0], -currentDir[1]];

    const weights = safeDirs.map(([mx, my]) => {
      let w = 1 + Math.random() * 0.5;

      if (mx === reverse[0] && my === reverse[1]) w *= 0.35;
      if (mx !== 0 && dx !== 0 && mx === (dx > 0 ? 1 : -1)) w += 3;
      if (my !== 0 && dy !== 0 && my === (dy > 0 ? 1 : -1)) w += 3;
      if (mx !== 0 && dy !== 0) w += 0.7;
      if (my !== 0 && dx !== 0) w += 0.7;

      const nextHead = [(headX + mx + WORLD_TILES_X) % WORLD_TILES_X, (headY + my + WORLD_TILES_Y) % WORLD_TILES_Y];
      const future = countFutureSafeMoves(nextHead, body);
      w += future * 0.9;
      if (future <= 1) w *= 0.5;

      return Math.max(0.01, w);
    });

    const total = weights.reduce((a, b) => a + b, 0);
    let pick = Math.random() * total;
    for (let i = 0; i < safeDirs.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return safeDirs[i];
    }
    return safeDirs[safeDirs.length - 1];
  }

  function stepSnake(snake) {
    const head = snake.body[0];
    if (head[0] === snake.target[0] && head[1] === snake.target[1]) {
      snake.target = pickRandomWorldTile(head);
    }

    const dir = chooseSnakeDirection(snake.body, snake.target, snake.dir);
    if (dir[0] === 0 && dir[1] === 0) return head;

    snake.dir = dir;
    const nextHead = [
      (head[0] + dir[0] + WORLD_TILES_X) % WORLD_TILES_X,
      (head[1] + dir[1] + WORLD_TILES_Y) % WORLD_TILES_Y,
    ];

    snake.body.unshift(nextHead);
    snake.body = snake.body.slice(0, SNAKE_LENGTH);

    if (nextHead[0] === snake.target[0] && nextHead[1] === snake.target[1]) {
      snake.target = pickRandomWorldTile(nextHead);
    }

    return nextHead;
  }

  function worldTileToChunkCell(tileX, tileY) {
    const chunkIdxX = Math.floor(tileX / CHUNK_SIZE);
    const chunkIdxY = Math.floor(tileY / CHUNK_SIZE);
    const localX = tileX % CHUNK_SIZE;
    const localY = tileY % CHUNK_SIZE;

    return [
      indexToCentered(chunkIdxX, WORLD_RADIUS_X),
      indexToCentered(chunkIdxY, WORLD_RADIUS_Y),
      localX,
      localY,
    ];
  }

  function tryEatSymbol(tileX, tileY, respawnCells, nowSec) {
    const [cx, cy, localX, localY] = worldTileToChunkCell(tileX, tileY);
    const cell = popCell(cx, cy, localX, localY);
    if (!cell) return;

    respawnCells.set(`${tileX}:${tileY}`, {
      cx,
      cy,
      x: localX,
      y: localY,
      symbol: cell.symbol,
      eatenAt: nowSec,
    });
  }

  function updateRespawnCells(nowSec, respawnCells) {
    const byChunk = new Map();
    const finished = [];

    for (const [key, entry] of respawnCells) {
      const elapsed = nowSec - entry.eatenAt;
      if (elapsed < LETTER_RESPAWN_DELAY_SEC) continue;

      const progress = (elapsed - LETTER_RESPAWN_DELAY_SEC) / LETTER_RESPAWN_ANIM_SEC;
      if (progress >= 1) {
        setCell(entry.cx, entry.cy, entry.x, entry.y, entry.symbol);
        finished.push(key);
        continue;
      }

      const ck = chunkKey(entry.cx, entry.cy);
      if (!byChunk.has(ck)) byChunk.set(ck, []);
      byChunk.get(ck).push([entry, Math.max(0, progress)]);
    }

    for (const key of finished) {
      respawnCells.delete(key);
    }

    return byChunk;
  }

  function drawRespawnAnimation(targetCtx, screenX, screenY, entries, tilePx) {
    for (const [entry, progress] of entries) {
      const x = screenX + entry.x * tilePx;
      const y = screenY + entry.y * tilePx;
      drawTile(targetCtx, "join_none", x, y, tilePx, 0.5 * progress);
      drawTile(targetCtx, entry.symbol, x, y, tilePx, progress);
    }
  }

  function drawSnake(targetCtx, snake, worldX, worldY, tilePx) {
    const worldPxW = WORLD_TILES_X * tilePx;
    const worldPxH = WORLD_TILES_Y * tilePx;
    const repeatX = Math.floor(screenWidth / worldPxW) + 2;
    const repeatY = Math.floor(screenHeight / worldPxH) + 2;
    const ordered = [...snake.body].reverse();

    targetCtx.fillStyle = SNAKE_COLOR;

    for (const [tileX, tileY] of ordered) {
      for (let wx = -repeatX; wx <= repeatX; wx++) {
        for (let wy = -repeatY; wy <= repeatY; wy++) {
          const sampleX = tileX + wx * WORLD_TILES_X;
          const sampleY = tileY + wy * WORLD_TILES_Y;
          const dx = sampleX - worldX;
          const dy = sampleY - worldY;

          const sx = Math.floor(screenWidth * 0.5 + dx * tilePx);
          const sy = Math.floor(screenHeight * 0.5 + dy * tilePx);
          if (sx + tilePx <= 0 || sy + tilePx <= 0 || sx >= screenWidth || sy >= screenHeight) continue;
          targetCtx.fillRect(sx, sy, tilePx, tilePx);
        }
      }
    }
  }

  let worldX = centeredToIndex(0, WORLD_RADIUS_X) * CHUNK_SIZE + CHUNK_SIZE / 2;
  let worldY = centeredToIndex(0, WORLD_RADIUS_Y) * CHUNK_SIZE + CHUNK_SIZE / 2;
  let zoom = 1.0;

  let snake;
  const respawnCells = new Map();
  let snakeStepAccumulator = 0;

  let dragging = false;
  let dragPointerId = null;
  const activePointers = new Map();
  let pinchStartDistance = 0;
  let pinchStartZoom = 1;

  function getPointerDistance(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  function currentTilePx() {
    return Math.max(1, Math.round(TILE * zoom));
  }

  function setZoom(nextZoom) {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, nextZoom));
    if (Math.abs(clamped - zoom) < 1e-9) return;
    zoom = clamped;
    scaledChunkSurfaceCache.clear();
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      dragging = true;
      dragPointerId = e.pointerId;
      document.body.classList.add("dragging");
      return;
    }

    if (activePointers.size === 2) {
      dragging = false;
      dragPointerId = null;
      document.body.classList.remove("dragging");
      const [a, b] = [...activePointers.values()];
      pinchStartDistance = getPointerDistance(a, b);
      pinchStartZoom = zoom;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const previous = activePointers.get(e.pointerId);
    if (!previous) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2) {
      const [a, b] = [...activePointers.values()];
      const distance = getPointerDistance(a, b);
      if (pinchStartDistance > 0) {
        setZoom(pinchStartZoom * (distance / pinchStartDistance));
      }
      return;
    }

    if (!dragging || dragPointerId !== e.pointerId) return;
    const relX = e.clientX - previous.x;
    const relY = e.clientY - previous.y;
    const tilePx = currentTilePx();
    worldX = wrapFloat(worldX - (relX / tilePx) * DRAG_PAN_SPEED, WORLD_TILES_X);
    worldY = wrapFloat(worldY - (relY / tilePx) * DRAG_PAN_SPEED, WORLD_TILES_Y);
  });

  function handlePointerEnd(pointerId) {
    activePointers.delete(pointerId);
    pinchStartDistance = 0;

    if (activePointers.size === 0) {
      dragging = false;
      dragPointerId = null;
      document.body.classList.remove("dragging");
      return;
    }

    if (activePointers.size === 1) {
      const [remainingId] = activePointers.keys();
      dragging = true;
      dragPointerId = remainingId;
      document.body.classList.add("dragging");
      return;
    }

    if (activePointers.size >= 2) {
      dragging = false;
      dragPointerId = null;
      document.body.classList.remove("dragging");
      const [a, b] = [...activePointers.values()];
      pinchStartDistance = getPointerDistance(a, b);
      pinchStartZoom = zoom;
    }
  }

  canvas.addEventListener("pointerup", (e) => handlePointerEnd(e.pointerId));
  canvas.addEventListener("pointercancel", (e) => handlePointerEnd(e.pointerId));

  window.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const direction = e.deltaY < 0 ? 1 : -1;
      setZoom(zoom + direction * ZOOM_STEP);
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.key === "+" || e.key === "=") {
      setZoom(zoom + ZOOM_STEP);
    } else if (e.key === "-" || e.key === "_") {
      setZoom(zoom - ZOOM_STEP);
    }
  });

  function render(nowSec) {
    const tilePx = currentTilePx();
    const chunkPxZoom = CHUNK_SIZE * tilePx;

    let viewChunksX = Math.max(VIEW_CHUNKS_X, Math.ceil(screenWidth / chunkPxZoom) + 2);
    let viewChunksY = Math.max(VIEW_CHUNKS_Y, Math.ceil(screenHeight / chunkPxZoom) + 2);
    if (viewChunksX % 2 === 0) viewChunksX += 1;
    if (viewChunksY % 2 === 0) viewChunksY += 1;

    const viewRadiusX = Math.floor(viewChunksX / 2);
    const viewRadiusY = Math.floor(viewChunksY / 2);

    const [playerChunkX, playerLocalX, playerTileX] = getPlayerChunkAndTile(worldX, WORLD_RADIUS_X);
    const [playerChunkY, playerLocalY, playerTileY] = getPlayerChunkAndTile(worldY, WORLD_RADIUS_Y);
    const centerChunkIdxX = centeredToIndex(playerChunkX, WORLD_RADIUS_X);
    const centerChunkIdxY = centeredToIndex(playerChunkY, WORLD_RADIUS_Y);

    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, screenWidth, screenHeight);

    const originX = screenWidth * 0.5 - playerLocalX * tilePx;
    const originY = screenHeight * 0.5 - playerLocalY * tilePx;

    const respawnAnimation = updateRespawnCells(nowSec, respawnCells);

    for (let offsetY = -viewRadiusY; offsetY <= viewRadiusY; offsetY++) {
      for (let offsetX = -viewRadiusX; offsetX <= viewRadiusX; offsetX++) {
        const worldChunkIdxX = ((centerChunkIdxX + offsetX) % WORLD_CHUNKS_X + WORLD_CHUNKS_X) % WORLD_CHUNKS_X;
        const worldChunkIdxY = ((centerChunkIdxY + offsetY) % WORLD_CHUNKS_Y + WORLD_CHUNKS_Y) % WORLD_CHUNKS_Y;
        const worldCx = indexToCentered(worldChunkIdxX, WORLD_RADIUS_X);
        const worldCy = indexToCentered(worldChunkIdxY, WORLD_RADIUS_Y);

        const drawX = Math.floor(originX + offsetX * chunkPxZoom);
        const drawY = Math.floor(originY + offsetY * chunkPxZoom);

        if (drawX >= screenWidth || drawY >= screenHeight) continue;
        if (drawX + chunkPxZoom <= 0 || drawY + chunkPxZoom <= 0) continue;

        const chunkSurface = getChunkSurface(worldCx, worldCy, chunkPxZoom);
        ctx.drawImage(chunkSurface, drawX, drawY);

        const entries = respawnAnimation.get(chunkKey(worldCx, worldCy));
        if (entries) drawRespawnAnimation(ctx, drawX, drawY, entries, tilePx);
      }
    }

    drawSnake(ctx, snake, worldX, worldY, tilePx);

    return;
  }

  let lastTime = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    snakeStepAccumulator += dt;
    const nowSec = now / 1000;
    while (snakeStepAccumulator >= SNAKE_STEP_INTERVAL) {
      const [headX, headY] = stepSnake(snake);
      tryEatSymbol(headX, headY, respawnCells, nowSec);
      snakeStepAccumulator -= SNAKE_STEP_INTERVAL;
    }

    render(nowSec);

    window.requestAnimationFrame(tick);
  }

  atlasImage.onload = () => {
    buildDemoWorld();
    snake = createSnake();
    window.requestAnimationFrame((t) => {
      lastTime = t;
      tick(t);
    });
  };

  atlasImage.onerror = () => {
    console.error("Failed to load atlas.png");
  };

  atlasImage.src = ATLAS_PATH;
})();
