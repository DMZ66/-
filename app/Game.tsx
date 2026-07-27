"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SIZE = 7;
const TILE_TYPES = 8;
const STARTING_MOVES = 26;
const TARGET_SCORE = 2200;
const COLORS = [
  "#ff3b6b", "#2166f3", "#13a86b", "#7c3aed",
  "#f06a13", "#0097a7", "#db2aa5", "#d6a600",
];
const LABELS = ["比心", "OK", "耶", "拜拜", "晚安", "惊讶", "调皮", "飞吻"];

type Tile = { id: number; type: number };
type GameState = "playing" | "won" | "lost";

let nextTileId = 1;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const randomType = () => Math.floor(Math.random() * TILE_TYPES);
const makeTile = (type = randomType()): Tile => ({ id: nextTileId++, type });

function findMatches(board: Tile[]): Set<number> {
  const matched = new Set<number>();
  for (let row = 0; row < SIZE; row++) {
    let start = 0;
    for (let col = 1; col <= SIZE; col++) {
      const same = col < SIZE && board[row * SIZE + col]?.type === board[row * SIZE + start]?.type;
      if (!same) {
        if (col - start >= 3) {
          for (let x = start; x < col; x++) matched.add(row * SIZE + x);
        }
        start = col;
      }
    }
  }
  for (let col = 0; col < SIZE; col++) {
    let start = 0;
    for (let row = 1; row <= SIZE; row++) {
      const same = row < SIZE && board[row * SIZE + col]?.type === board[start * SIZE + col]?.type;
      if (!same) {
        if (row - start >= 3) {
          for (let y = start; y < row; y++) matched.add(y * SIZE + col);
        }
        start = row;
      }
    }
  }
  return matched;
}

function areAdjacent(a: number, b: number) {
  const ar = Math.floor(a / SIZE);
  const ac = a % SIZE;
  const br = Math.floor(b / SIZE);
  const bc = b % SIZE;
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
}

function swapped(board: Tile[], a: number, b: number) {
  const next = [...board];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

function hasPossibleMove(board: Tile[]) {
  for (let i = 0; i < board.length; i++) {
    const right = i % SIZE < SIZE - 1 ? i + 1 : -1;
    const down = i + SIZE < board.length ? i + SIZE : -1;
    if (right >= 0 && findMatches(swapped(board, i, right)).size) return true;
    if (down >= 0 && findMatches(swapped(board, i, down)).size) return true;
  }
  return false;
}

function createBoard(): Tile[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const board: Tile[] = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        let type = randomType();
        while (
          (col >= 2 && board[row * SIZE + col - 1]?.type === type && board[row * SIZE + col - 2]?.type === type) ||
          (row >= 2 && board[(row - 1) * SIZE + col]?.type === type && board[(row - 2) * SIZE + col]?.type === type)
        ) {
          type = randomType();
        }
        board.push(makeTile(type));
      }
    }
    if (hasPossibleMove(board)) return board;
  }
  return Array.from({ length: SIZE * SIZE }, () => makeTile());
}

function collapse(board: Array<Tile | null>): Tile[] {
  const next = Array<Tile | null>(SIZE * SIZE).fill(null);
  for (let col = 0; col < SIZE; col++) {
    let writeRow = SIZE - 1;
    for (let row = SIZE - 1; row >= 0; row--) {
      const tile = board[row * SIZE + col];
      if (tile) next[writeRow-- * SIZE + col] = tile;
    }
    while (writeRow >= 0) next[writeRow-- * SIZE + col] = makeTile();
  }
  return next as Tile[];
}

export default function Game() {
  const [board, setBoard] = useState<Tile[]>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(STARTING_MOVES);
  const [best, setBest] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [clearing, setClearing] = useState<Set<number>>(new Set());
  const [invalid, setInvalid] = useState<Set<number>>(new Set());
  const [combo, setCombo] = useState(0);
  const [state, setState] = useState<GameState>("playing");
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ index: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  const resetGame = useCallback(() => {
    setBoard(createBoard());
    setScore(0);
    setMoves(STARTING_MOVES);
    setSelected(null);
    setClearing(new Set());
    setInvalid(new Set());
    setCombo(0);
    setState("playing");
    setBusy(false);
  }, []);

  useEffect(() => {
    setBoard(createBoard());
    setBest(Number(localStorage.getItem("girlfriend-match-best") || 0));
  }, []);

  useEffect(() => {
    if (score > best) {
      setBest(score);
      localStorage.setItem("girlfriend-match-best", String(score));
    }
    if (!busy && score >= TARGET_SCORE) setState("won");
    else if (!busy && moves === 0 && score < TARGET_SCORE) setState("lost");
  }, [score, moves, busy, best]);

  const resolveMatches = useCallback(async (startBoard: Tile[]) => {
    let working = startBoard;
    let chain = 1;
    let matches = findMatches(working);
    while (matches.size > 0) {
      setCombo(chain);
      setClearing(matches);
      await wait(260);
      const withHoles: Array<Tile | null> = [...working];
      matches.forEach((index) => { withHoles[index] = null; });
      setScore((value) => value + matches.size * 100 * chain);
      working = collapse(withHoles);
      setClearing(new Set());
      setBoard(working);
      await wait(280);
      chain += 1;
      matches = findMatches(working);
    }
    if (!hasPossibleMove(working)) {
      setCombo(-1);
      await wait(420);
      working = createBoard();
      setBoard(working);
    }
    await wait(120);
    setCombo(0);
    setBusy(false);
  }, []);

  const trySwap = useCallback(async (from: number, to: number) => {
    if (busy || state !== "playing" || !areAdjacent(from, to) || !board[from] || !board[to]) return;
    setSelected(null);
    const next = swapped(board, from, to);
    setBoard(next);
    setBusy(true);
    if (findMatches(next).size === 0) {
      setInvalid(new Set([from, to]));
      await wait(260);
      setBoard(board);
      setInvalid(new Set());
      setBusy(false);
      return;
    }
    setMoves((value) => Math.max(0, value - 1));
    await wait(160);
    await resolveMatches(next);
  }, [board, busy, resolveMatches, state]);

  const chooseTile = (index: number) => {
    if (busy || state !== "playing" || suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (selected === null) setSelected(index);
    else if (selected === index) setSelected(null);
    else if (areAdjacent(selected, index)) void trySwap(selected, index);
    else setSelected(index);
  };

  const finishDrag = (index: number, x: number, y: number) => {
    if (!drag.current || drag.current.index !== index) return;
    const dx = x - drag.current.x;
    const dy = y - drag.current.y;
    drag.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
    suppressClick.current = true;
    let target = index;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0 && index % SIZE < SIZE - 1) target = index + 1;
      if (dx < 0 && index % SIZE > 0) target = index - 1;
    } else {
      if (dy > 0 && index + SIZE < board.length) target = index + SIZE;
      if (dy < 0 && index - SIZE >= 0) target = index - SIZE;
    }
    if (target !== index) void trySwap(index, target);
  };

  const handleKey = (event: React.KeyboardEvent, index: number) => {
    const directions: Record<string, number> = {
      ArrowLeft: index % SIZE > 0 ? index - 1 : index,
      ArrowRight: index % SIZE < SIZE - 1 ? index + 1 : index,
      ArrowUp: index - SIZE >= 0 ? index - SIZE : index,
      ArrowDown: index + SIZE < board.length ? index + SIZE : index,
    };
    if (event.key in directions) {
      event.preventDefault();
      void trySwap(index, directions[event.key]);
    }
  };

  const progress = Math.min(100, (score / TARGET_SCORE) * 100);
  return (
    <main className="game-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <section className="game-card" aria-label="国民女友消消乐游戏">
        <header className="game-header">
          <div>
            <p className="eyebrow">心动挑战 · LEVEL 01</p>
            <h1>国民女友<span>消消乐</span></h1>
          </div>
          <button className="reset-button" onClick={resetGame}><span aria-hidden="true">↻</span> 重新开始</button>
        </header>

        <div className="content-grid">
          <aside className="mission-panel">
            <div className="mission-title">
              <span className="heart-icon">♥</span>
              <div><small>今日任务</small><strong>收集心动值</strong></div>
            </div>
            <div className="target-score"><span>目标分数</span><strong>{TARGET_SCORE.toLocaleString()}</strong></div>
            <div className="progress-track" aria-label={`任务进度 ${Math.round(progress)}%`}><div style={{ width: `${progress}%` }} /></div>
            <p className="progress-copy">还差 <strong>{Math.max(0, TARGET_SCORE - score).toLocaleString()}</strong> 分</p>
            <div className="how-to">
              <strong>怎么玩？</strong>
              <p>拖动头像，与相邻头像交换位置。</p>
              <p>横向或竖向连成 3 个即可消除。</p>
            </div>
            <div className="palette-key" aria-label="八种头像边框颜色">
              {COLORS.map((color, index) => <span key={color} style={{ background: color }} title={LABELS[index]} />)}
            </div>
          </aside>

          <section className="play-area">
            <div className="stats">
              <div className="stat"><small>当前得分</small><strong>{score.toLocaleString()}</strong></div>
              <div className="moves"><div className="move-orb">{moves}</div><span>剩余步数</span></div>
              <div className="stat stat-right"><small>最高纪录</small><strong>{best.toLocaleString()}</strong></div>
            </div>
            <div className="board-wrap">
              {combo > 1 && <div className="combo-banner">{combo} 连击！</div>}
              {combo === -1 && <div className="combo-banner shuffle">重新洗牌</div>}
              <div className={`game-board ${busy ? "is-busy" : ""}`} role="grid" aria-label="7乘7消消乐棋盘">
                {board.map((tile, index) => (
                  <button
                    key={tile.id}
                    className={["tile", selected === index ? "selected" : "", clearing.has(index) ? "clearing" : "", invalid.has(index) ? "invalid" : ""].join(" ")}
                    style={{ "--tile-color": COLORS[tile.type] } as React.CSSProperties}
                    onClick={() => chooseTile(index)}
                    onKeyDown={(event) => handleKey(event, index)}
                    onPointerDown={(event) => {
                      drag.current = { index, x: event.clientX, y: event.clientY };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerUp={(event) => finishDrag(index, event.clientX, event.clientY)}
                    onPointerCancel={() => { drag.current = null; }}
                    role="gridcell"
                    aria-label={`${LABELS[tile.type]}头像，第${Math.floor(index / SIZE) + 1}行第${(index % SIZE) + 1}列`}
                  >
                    <img src={`/game/xh${tile.type + 1}.jpg`} alt="" draggable={false} />
                    <span className="tile-shine" />
                  </button>
                ))}
              </div>
            </div>
            <p className="tip"><span>↔</span> 拖动交换 · 三个相连 · 自动连消</p>
          </section>
        </div>
      </section>

      {state !== "playing" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="result-card">
            <div className="result-badge">{state === "won" ? "♥" : "再来"}</div>
            <p>{state === "won" ? "任务完成" : "步数用完啦"}</p>
            <h2>{state === "won" ? "心动通关！" : "差一点点！"}</h2>
            <div className="final-score">本局得分 <strong>{score.toLocaleString()}</strong></div>
            <button onClick={resetGame}>{state === "won" ? "挑战下一局" : "重新挑战"}</button>
          </div>
        </div>
      )}
    </main>
  );
}
