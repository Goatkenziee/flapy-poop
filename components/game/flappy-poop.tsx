"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/* ── constants ─────────────────────────────────────────────── */
const CANVAS_W = 400;
const CANVAS_H = 600;
const GRAVITY = 0.28;
const JUMP_VEL = -5.8;
const PIPE_W = 52;
const PIPE_GAP = 170;
const PIPE_SPEED = 1.8;
const PIPE_SPAWN_INTERVAL = 120; // frames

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
          g.pipes[i].x -= PIPE_SPEED;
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
            if (g.score > best) {
              const b = g.score;
              setBest(b);
            }
          }
        }

        /* ── collision ────────────────── */
        // ground / ceiling
        if (g.birdY > CANVAS_H - 20 || g.birdY < -10) {
          if (!g.dead) snd?.die();
          g.dead = true;
          setDead(true);
        }

        // pipes
        const bx = 40; // bird x (fixed)
        const by = g.birdY;
        const br = 14; // bird radius approx
        for (const p of g.pipes) {
          if (
            bx + br > p.x &&
            bx - br < p.x + PIPE_W
          ) {
            if (by - br < p.topH || by + br > p.topH + PIPE_GAP) {
              if (!g.dead) snd?.die();
              g.dead = true;
              setDead(true);
            }
          }
        }
      }

      /* ── draw ──────────────────────── */
      ctxNonNull.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // sky gradient
      const sky = ctxNonNull.createLinearGradient(0, 0, 0, CANVAS_H);
      sky.addColorStop(0, "#87ceeb");
      sky.addColorStop(1, "#c8e6c9");
      ctxNonNull.fillStyle = sky;
      ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // clouds
      ctxNonNull.fillStyle = "rgba(255,255,255,0.6)";
      for (let i = 0; i < 3; i++) {
        const cx = ((g.frame * 0.2 + i * 150) % (CANVAS_W + 80)) - 40;
        const cy = 60 + i * 40;
        ctxNonNull.beginPath();
        ctxNonNull.ellipse(cx, cy, 30, 14, 0, 0, Math.PI * 2);
        ctxNonNull.fill();
        ctxNonNull.beginPath();
        ctxNonNull.ellipse(cx + 20, cy - 4, 22, 12, 0, 0, Math.PI * 2);
        ctxNonNull.fill();
      }

      // pipes
      for (const p of g.pipes) {
        drawPipe(ctxNonNull, p);
      }

      // bird — smooth rotation
      const birdAngle = g.dead
        ? Math.PI / 2
        : Math.min(Math.max(g.birdV * 0.05, -0.4), 0.5);
      drawPoopBird(ctxNonNull, 40, g.birdY, birdAngle);

      // score
      ctxNonNull.fillStyle = "#fff";
      ctxNonNull.font = "bold 28px monospace";
      ctxNonNull.textAlign = "center";
      ctxNonNull.strokeStyle = "#000";
      ctxNonNull.lineWidth = 3;
      ctxNonNull.strokeText(String(g.score), CANVAS_W / 2, 50);
      ctxNonNull.fillText(String(g.score), CANVAS_W / 2, 50);

      // start / dead overlay
      if (!g.started) {
        ctxNonNull.fillStyle = "rgba(0,0,0,0.35)";
        ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "bold 18px monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.strokeStyle = "#000";
        ctxNonNull.lineWidth = 3;
        ctxNonNull.strokeText("FLAPY POOP", CANVAS_W / 2, CANVAS_H / 2 - 40);
        ctxNonNull.fillText("FLAPY POOP", CANVAS_W / 2, CANVAS_H / 2 - 40);
        ctxNonNull.font = "14px monospace";
        ctxNonNull.strokeText("tap / click to start", CANVAS_W / 2, CANVAS_H / 2 + 10);
        ctxNonNull.fillText("tap / click to start", CANVAS_W / 2, CANVAS_H / 2 + 10);
      }

      if (g.dead) {
        ctxNonNull.fillStyle = "rgba(0,0,0,0.45)";
        ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "bold 22px monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.strokeStyle = "#000";
        ctxNonNull.lineWidth = 3;
        ctxNonNull.strokeText("💩 SPLAT!", CANVAS_W / 2, CANVAS_H / 2 - 30);
        ctxNonNull.fillText("💩 SPLAT!", CANVAS_W / 2, CANVAS_H / 2 - 30);
        ctxNonNull.font = "14px monospace";
        ctxNonNull.strokeText("tap to retry", CANVAS_W / 2, CANVAS_H / 2 + 15);
        ctxNonNull.fillText("tap to retry", CANVAS_W / 2, CANVAS_H / 2 + 15);
      }

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [best]);

  /* ── input handlers ──────────────────── */
  const handleKey = useCallback(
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
      className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-[#1a3a1a] to-[#0d260d] select-none"
      onKeyDown={handleKey}
      tabIndex={0}
      autoFocus
    >
      {/* score board */}
      <div className="mb-3 flex gap-6 font-mono text-sm text-[#c8a96e]">
        <span>SCORE: {score}</span>
        <span>BEST: {best}</span>
      </div>

      {/* canvas wrapper */}
      <div className="rounded-xl border-2 border-[#8b6f3a] shadow-[0_0_30px_rgba(200,169,110,0.3)] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={jump}
          className="cursor-pointer block"
        />
      </div>

      {/* instructions */}
      <p className="mt-4 text-xs font-mono text-[#8b7a5a]">
        SPACE / CLICK / TAP to flap
      </p>
    </div>
  );
}
