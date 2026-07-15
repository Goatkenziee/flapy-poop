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
const SPEED_INCREASE_PER_SCORE = 0.06;
const MAX_EXTRA_SPEED = 3.0;
const BEST_SCORE_KEY = "flappy-poop-best";
const GROUND_H = 20;

/* ── types ──────────────────────────────────────────────────── */
interface Pipe {
  x: number;
  topH: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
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

/* ── yellow poop bird drawing ────────────────────────────────── */
function drawPoopBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // main body — a bright yellow lumpy oval (like corn)
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#f5d442";
  ctx.fill();
  ctx.strokeStyle = "#c9a820";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // lumpy bump on top
  ctx.beginPath();
  ctx.ellipse(-4, -10, 8, 6, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#f0c830";
  ctx.fill();
  ctx.strokeStyle = "#c9a820";
  ctx.lineWidth = 1;
  ctx.stroke();

  // second bump
  ctx.beginPath();
  ctx.ellipse(6, -9, 6, 5, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "#e0b820";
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

  // tiny orange beak
  ctx.beginPath();
  ctx.moveTo(16, -2);
  ctx.lineTo(24, 0);
  ctx.lineTo(16, 3);
  ctx.closePath();
  ctx.fillStyle = "#e8741a";
  ctx.fill();

  // little wing nub (darker yellow)
  ctx.beginPath();
  ctx.ellipse(-6, 4, 7, 4, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = "#d4a820";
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
    particles: [] as Particle[],
    frame: 0,
    score: 0,
    started: false,
    dead: false,
    groundOffset: 0,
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
    g.particles = [];
    g.frame = 0;
    g.score = 0;
    g.started = false;
    g.dead = false;
    g.groundOffset = 0;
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
    // Snap up immediately for responsive feel
    g.birdV = JUMP_VEL;
    g.birdY += JUMP_VEL * 0.3;
    soundsRef.current?.jump();

    // Spawn flap particles
    for (let i = 0; i < 6; i++) {
      g.particles.push({
        x: 60 - 10 + Math.random() * 10,
        y: g.birdY + (Math.random() - 0.5) * 16,
        vx: -(1 + Math.random() * 1.5),
        vy: (Math.random() - 0.5) * 1.5,
        life: 1.0,
        maxLife: 0.4 + Math.random() * 0.3,
        size: 2 + Math.random() * 3,
      });
    }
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
        g.groundOffset = (g.groundOffset + currentSpeed) % 24;

        // Update particles
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const p = g.particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.02;
          p.life -= 1 / 60 / p.maxLife;
          if (p.life <= 0) {
            g.particles.splice(i, 1);
          }
        }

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
        if (g.birdY > CANVAS_H - GROUND_H || g.birdY < -10) {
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
      skyGrad.addColorStop(0, "#1a3a5c");
      skyGrad.addColorStop(0.5, "#2d6a8a");
      skyGrad.addColorStop(1, "#4a8a5a");
      ctxNonNull.fillStyle = skyGrad;
      ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // clouds
      ctxNonNull.fillStyle = "rgba(255,255,255,0.08)";
      for (let i = 0; i < 3; i++) {
        const cx = (g.frame * 0.5 + i * 150) % (CANVAS_W + 100) - 50;
        const cy = 60 + i * 50;
        ctxNonNull.beginPath();
        ctxNonNull.ellipse(cx, cy, 40, 12, 0, 0, Math.PI * 2);
        ctxNonNull.fill();
        ctxNonNull.beginPath();
        ctxNonNull.ellipse(cx + 30, cy + 5, 30, 10, 0, 0, Math.PI * 2);
        ctxNonNull.fill();
      }

      // pipes
      for (const p of g.pipes) {
        drawPipe(ctxNonNull, p);
      }

      // particles (behind bird)
      for (const p of g.particles) {
        ctxNonNull.globalAlpha = p.life * 0.6;
        ctxNonNull.fillStyle = "#f5d442";
        ctxNonNull.beginPath();
        ctxNonNull.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctxNonNull.fill();
      }
      ctxNonNull.globalAlpha = 1;

      // bird — compute rotation from velocity
      // Clamp angle between -25° (flap up) and +70° (falling fast)
      const targetAngle = g.dead
        ? Math.PI * 0.5 // face-plant on death
        : Math.max(-0.45, Math.min(1.22, g.birdV * 0.12));
      drawPoopBird(ctxNonNull, 60, g.birdY, targetAngle);

      // ground
      ctxNonNull.fillStyle = "#2d4a1a";
      ctxNonNull.fillRect(0, CANVAS_H - GROUND_H, CANVAS_W, GROUND_H);
      ctxNonNull.fillStyle = "#3d5e2a";
      ctxNonNull.fillRect(0, CANVAS_H - GROUND_H, CANVAS_W, 3);

      // ground stripe pattern
      ctxNonNull.fillStyle = "#4a6a30";
      for (let x = -g.groundOffset; x < CANVAS_W; x += 24) {
        ctxNonNull.fillRect(x, CANVAS_H - GROUND_H + 5, 12, 3);
      }

      // score
      if (g.started) {
        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "bold 32px 'Courier New', monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.strokeStyle = "#000";
        ctxNonNull.lineWidth = 3;
        ctxNonNull.strokeText(String(g.score), CANVAS_W / 2, 50);
        ctxNonNull.fillText(String(g.score), CANVAS_W / 2, 50);
      }

      // speed indicator
      if (g.started && !g.dead && extraSpeed > 0.1) {
        ctxNonNull.fillStyle = "rgba(255,255,255,0.5)";
        ctxNonNull.font = "11px 'Courier New', monospace";
        ctxNonNull.textAlign = "right";
        ctxNonNull.fillText(`SPEED x${(1 + extraSpeed / BASE_PIPE_SPEED).toFixed(1)}`, CANVAS_W - 8, 20);
      }

      // start screen
      if (!g.started && !g.dead) {
        ctxNonNull.fillStyle = "rgba(0,0,0,0.4)";
        ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctxNonNull.fillStyle = "#d4a34a";
        ctxNonNull.font = "bold 24px 'Courier New', monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.fillText("FLAPY POOP", CANVAS_W / 2, CANVAS_H / 2 - 60);

        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "14px 'Courier New', monospace";
        ctxNonNull.fillText("Tap / Space / Click to start", CANVAS_W / 2, CANVAS_H / 2 - 20);

        ctxNonNull.fillStyle = "#ffd700";
        ctxNonNull.font = "bold 16px 'Courier New', monospace";
        if (best > 0) {
          ctxNonNull.fillText(`🏆 Best: ${best}`, CANVAS_W / 2, CANVAS_H / 2 + 20);
        }

        ctxNonNull.fillStyle = "rgba(255,255,255,0.4)";
        ctxNonNull.font = "10px 'Courier New', monospace";
        ctxNonNull.fillText("The bird is poop. The dream is real.", CANVAS_W / 2, CANVAS_H / 2 + 55);
      }

      // game over overlay
      if (g.dead) {
        ctxNonNull.fillStyle = "rgba(0,0,0,0.55)";
        ctxNonNull.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctxNonNull.fillStyle = "#e74c3c";
        ctxNonNull.font = "bold 28px 'Courier New', monospace";
        ctxNonNull.textAlign = "center";
        ctxNonNull.fillText("💀 POOP SPLAT", CANVAS_W / 2, CANVAS_H / 2 - 50);

        ctxNonNull.fillStyle = "#fff";
        ctxNonNull.font = "bold 18px 'Courier New', monospace";
        ctxNonNull.fillText(`Score: ${g.score}`, CANVAS_W / 2, CANVAS_H / 2);

        ctxNonNull.fillStyle = "#ffd700";
        ctxNonNull.font = "14px 'Courier New', monospace";
        ctxNonNull.fillText(`Best: ${best}`, CANVAS_W / 2, CANVAS_H / 2 + 30);

        if (g.score > 0 && g.score >= best) {
          ctxNonNull.fillStyle = "#ffd700";
          ctxNonNull.font = "bold 12px 'Courier New', monospace";
          ctxNonNull.fillText("🎉 NEW BEST!", CANVAS_W / 2, CANVAS_H / 2 + 58);
        }

        ctxNonNull.fillStyle = "#aaa";
        ctxNonNull.font = "12px 'Courier New', monospace";
        ctxNonNull.fillText("Tap / Space / Click to retry", CANVAS_W / 2, CANVAS_H / 2 + 90);
      }

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [best]);

  /* ── input handlers ─────────────────────────────────────── */
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      jump();
    },
    [jump],
  );

  const handleTouch = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      jump();
    },
    [jump],
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [jump]);

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        onClick={handleClick}
        onTouchStart={handleTouch}
        className="block rounded-xl shadow-2xl cursor-pointer touch-none select-none"
        style={{ imageRendering: "pixelated", maxWidth: "100%", height: "auto" }}
      />
    </div>
  );
}
