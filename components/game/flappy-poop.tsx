"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/* ── constants ─────────────────────────────────────────────── */
const CANVAS_W = 400;
const CANVAS_H = 600;
const GRAVITY = 0.28;
const JUMP_VEL = -5.8;
const PIPE_W = 52;
const PIPE_GAP = 170;
const BASE_PIPE_SPEED = 1.8;
const PIPE_SPAWN_INTERVAL = 120; // frames
const SPEED_INCREASE_PER_SCORE = 0.06; // speed increases by this per point
const MAX_EXTRA_SPEED = 3.0; // cap the speed bonus
const BEST_SCORE_KEY = "flappy-poop-best";

/* ── types ──────────────────────────────────────────────────── */
interface Pipe {
  x: number;
  topH: number; // height of top pipe (0..CANVAS_H-PIPE_GAP)
}

/* ── sound manager (Web Audio API, no files needed) ────────── */
function createSounds() {
  let audioCtx: AudioContext | null = null;

  function getCtx() {
    if (!audioCtx) audioCtx = new AudioContext();
    return audioCtx;
  }

  function playTone(freq: number, duration: number, type: OscillatorType = "square", volume = 0.15) {
    try {
      const ctx = getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch {
      // audio not available — silently skip
    }
  }

  return {
    jump: () => {
      playTone(520, 0.1, "square", 0.1);
      setTimeout(() => playTone(620, 0.08, "square", 0.08), 50);
    },
    score: () => playTone(880, 0.12, "sine", 0.12),
    die: () => {
      playTone(200, 0.3, "sawtooth", 0.12);
      setTimeout(() => playTone(120, 0.4, "sawtooth", 0.1), 150);
    },
  };
}

type SoundFx = ReturnType<typeof createSounds>;

/* ── poop bird drawing ──────────────────────────────────────── */
function drawPoopBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // main body — a dark brown lumpy oval
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#4a2c1a";
  ctx.fill();
  ctx.strokeStyle = "#2e1a0e";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // lumpy bump on top
  ctx.beginPath();
  ctx.ellipse(-4, -10, 8, 6, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#5c3a22";
  ctx.fill();
  ctx.strokeStyle = "#2e1a0e";
  ctx.lineWidth = 1;
  ctx.stroke();

  // second bump
  ctx.beginPath();
  ctx.ellipse(6, -9, 6, 5, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "#3d2413";
  ctx.fill();
  ctx.stroke();

  // eye — small, beady, looking forward
  ctx.beginPath();
  ctx.arc(10, -4, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(11.5, -4.5, 2, 0, Math.PI * 2);
  ctx.fillStyle = "#111";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(12.5, -5.5, 0.8, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();

  // tiny beak
  ctx.beginPath();
  ctx.moveTo(16, -2);
  ctx.lineTo(24, 0);
  ctx.lineTo(16, 3);
  ctx.closePath();
  ctx.fillStyle = "#d4a34a";
  ctx.fill();

  // little wing nub
  ctx.beginPath();
  ctx.ellipse(-6, 4, 7, 4, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = "#3d2413";
  ctx.fill();

  ctx.restore();
}

/* ── pipe drawing ───────────────────────────────────────────── */
function drawPipe(ctx: CanvasRenderingContext2D, p: Pipe) {
  const botY = p.topH + PIPE_GAP;

  // top pipe
  ctx.fillStyle = "#3a7a3a";
  ctx.fillRect(p.x, 0, PIPE_W, p.topH);
  ctx.fillStyle = "#2d5e2d";
  ctx.fillRect(p.x - 4, p.topH - 20, PIPE_W + 8, 20);

  // bottom pipe
  ctx.fillStyle = "#3a7a3a";
  ctx.fillRect(p.x, botY, PIPE_W, CANVAS_H - botY);
  ctx.fillStyle = "#2d5e2d";
  ctx.fillRect(p.x - 4, botY, PIPE_W + 8, 20);
}

/* ── main game component ────────────────────────────────────── */
export default function FlappyPoop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [started, setStarted] = useState(false);
  const [dead, setDead] = useState(false);

  const soundsRef = useRef<SoundFx | null>(null);
  const gameRef = useRef({
    birdY: CANVAS_H / 2,
    birdV: 0,
    pipes: [] as Pipe[],
    frame: 0,
    score: 0,
    started: false,
    dead: false,
  });

  // Load best score from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      if (saved) setBest(parseInt(saved, 10) || 0);
    } catch { /* localStorage not available */ }
  }, []);

  const resetGame = useCallback(() => {
    const g = gameRef.current;
    g.birdY = CANVAS_H / 2;
    g.birdV = 0;
    g.pipes = [];
    g.frame = 0;
    g.score = 0;
    g.started = false;
    g.dead = false;
    setScore(0);
    setDead(false);
    setStarted(false);
  }, []);

  const jump = useCallback(() => {
    const g = gameRef.current;
    if (g.dead) {
      resetGame();
      return;
    }
    if (!g.started) {
      g.started = true;
      setStarted(true);
    }
    g.birdV = JUMP_VEL;
    soundsRef.current?.jump();
  }, [resetGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    soundsRef.current = createSounds();
    const snd = soundsRef.current;
    const ctxNonNull = ctx;
    let rafId: number;

    function loop() {
      const g = gameRef.current;

      /* ── compute current speed from score ── */
      const extraSpeed = Math.min(g.score * SPEED_INCREASE_PER_SCORE, MAX_EXTRA_SPEED);
      const currentSpeed = BASE_PIPE_SPEED + extraSpeed;

      /* ── update ──────────────────────── */
      if (g.started && !g.dead) {
        g.birdV += GRAVITY;
        g.birdY += g.birdV;
        g.frame++;

        // spawn pipes
        if (g.frame % PIPE_SPAWN_INTERVAL === 0) {
          const minH = 60;
          const maxH = CANVAS_H - PIPE_GAP - 60;
          const topH = minH + Math.random() * (maxH - minH);
          g.pipes.push({ x: CANVAS_W, topH });
        }

        // move pipes
        for (let i = g.pipes.length - 1; i >= 0; i--) {
          g.pipes[i].x -= currentSpeed;
          if (g.pipes[i].x + PIPE_W < 0) {
            g.pipes.splice(i, 1);
          }
        }

        // score
        for (const p of g.pipes) {
          if (p.x + PIPE_W < 0 && !(p as any).scored) {
            (p as any).scored = true;
            g.score++;
            setScore(g.score);
            snd?.score();
            if (g.score > (best || 0)) {
              const b = g.score;
              setBest(b);
              try { localStorage.setItem(BEST_SCORE_KEY, String(b)); } catch {}
            }
          }
        }

        /* ── collision ────────────────── */
        // ground / ceiling
        if (g.birdY > CANVAS_H - 20 || g.birdY < -10) {
          g.dead = true;
          setDead(true);
          snd?.die();
        }

        // pipe collision
        const bx = 60;
        const by = g.birdY;
        const br = 14;
        for (const p of g.pipes) {
          if (bx + br > p.x && bx - br < p.x + PIPE_W) {
            const botY = p.topH + PIPE_GAP;
            if (by - br < p.topH || by + br > botY) {
              g.dead = true;
              setDead(true);
              snd?.die();
              break;
            }
          }
        }
      }

      /* ── draw ────────────────────────── */
      ctxNonNull.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // sky gradient
      const skyGrad = ctxNonNull.createLinearGradient(0, 0, 0, CANVAS_H);
      skyGrad.addColorStop(0, "#70c5ce");
      skyGrad.addColorStop(1, "#b8e6f0");
      ctxNonNull.fillStyle = skyGrad;
      ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // clouds
      ctxNonNull.fillStyle = "rgba(255,255,255,0.5)";
      ctxNonNull.beginPath();
      ctxNonNull.arc(80, 80, 30, 0, Math.PI * 2);
      ctxNonNull.arc(110, 70, 25, 0, Math.PI * 2);
      ctxNonNull.arc(50, 75, 22, 0, Math.PI * 2);
      ctxNonNull.fill();
      ctxNonNull.beginPath();
      ctxNonNull.arc(300, 130, 25, 0, Math.PI * 2);
      ctxNonNull.arc(330, 120, 20, 0, Math.PI * 2);
      ctxNonNull.arc(280, 125, 18, 0, Math.PI * 2);
      ctxNonNull.fill();

      // pipes
      for (const p of g.pipes) drawPipe(ctxNonNull, p);

      // bird
      const angle = Math.min(Math.max(g.birdV * 0.08, -0.5), 1.2);
      drawPoopBird(ctxNonNull, 60, g.birdY, angle);

      // ground strip
      ctxNonNull.fillStyle = "#5a3a1a";
      ctxNonNull.fillRect(0, CANVAS_H - 20, CANVAS_W, 20);
      ctxNonNull.fillStyle = "#7a5a2a";
      ctxNonNull.fillRect(0, CANVAS_H - 18, CANVAS_W, 4);

      // score display
      ctxNonNull.fillStyle = "#fff";
      ctxNonNull.font = "bold 36px 'Press Start 2P', monospace";
      ctxNonNull.textAlign = "center";
      ctxNonNull.shadowColor = "rgba(0,0,0,0.3)";
      ctxNonNull.shadowBlur = 4;
      ctxNonNull.fillText(String(g.score), CANVAS_W / 2, 60);
      ctxNonNull.shadowBlur = 0;

      // speed indicator (difficulty level)
      if (g.started && !g.dead && extraSpeed > 0.1) {
        ctxNonNull.fillStyle = "rgba(255,255,255,0.6)";
        ctxNonNull.font = "10px 'Press Start 2P', monospace";
        ctxNonNull.fillText(`SPD ${(BASE_PIPE_SPEED + extraSpeed).toFixed(1)}`, CANVAS_W / 2, 85);
      }

      // start screen
      if (!g.started && !g.dead) {
        ctxNonNull.fillStyle = "rgba(0,0,0,0.4)";
        ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "bold 20px 'Press Start 2P', monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.fillText("FLAPY POOP", CANVAS_W / 2, CANVAS_H / 2 - 50);
        ctxNonNull.font = "12px 'Press Start 2P', monospace";
        ctxNonNull.fillText("CLICK / TAP TO START", CANVAS_W / 2, CANVAS_H / 2 + 10);
        ctxNonNull.font = "10px 'Press Start 2P', monospace";
        ctxNonNull.fillStyle = "#ddd";
        ctxNonNull.fillText("BEST: " + (best || 0), CANVAS_W / 2, CANVAS_H / 2 + 50);
      }

      // game over overlay
      if (g.dead) {
        ctxNonNull.fillStyle = "rgba(0,0,0,0.55)";
        ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctxNonNull.fillStyle = "#e74c3c";
        ctxNonNull.font = "bold 24px 'Press Start 2P', monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.fillText("POOP SPLAT", CANVAS_W / 2, CANVAS_H / 2 - 50);
        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "14px 'Press Start 2P', monospace";
        ctxNonNull.fillText(`SCORE: ${g.score}`, CANVAS_W / 2, CANVAS_H / 2);
        ctxNonNull.fillStyle = "#f1c40f";
        ctxNonNull.fillText(`BEST: ${best || 0}`, CANVAS_W / 2, CANVAS_H / 2 + 35);
        ctxNonNull.fillStyle = "#ccc";
        ctxNonNull.font = "11px 'Press Start 2P', monospace";
        ctxNonNull.fillText("CLICK / TAP TO RETRY", CANVAS_W / 2, CANVAS_H / 2 + 80);
      }

      rafId = requestAnimationFrame(loop);
    }

    loop();

    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [best]);

  /* ── event handlers ──────────────────── */
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      jump();
    },
    [jump],
  );

  const handleTouch = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      jump();
    },
    [jump],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        jump();
      }
    },
    [jump],
  );

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#1a1a2e] to-[#16213e] select-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className="relative rounded-2xl shadow-2xl overflow-hidden border-4 border-[#4a2c1a]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="block cursor-pointer"
          onClick={handleClick}
          onTouchStart={handleTouch}
          style={{ touchAction: "none" }}
        />
        {/* decorative title bar */}
        <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-r from-[#4a2c1a]/80 to-[#3a2c1a]/80 flex items-center justify-center pointer-events-none">
          <span className="text-[10px] text-[#d4a34a] font-['Press_Start_2P'] tracking-wider">
            🐦 FLAPY POOP 🐦
          </span>
        </div>
      </div>
    </div>
  );
}
