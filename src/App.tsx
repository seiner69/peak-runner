"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { freshState, terrain } from "./game-model";
import type { GameMode, GameState } from "./game-model";

const controls = { gas: false, brake: false };

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(freshState());
  const frameRef = useRef<number | null>(null);
  const [mode, setMode] = useState<GameMode>("ready");
  const [hud, setHud] = useState({ distance: 0, coins: 0, fuel: 100 });
  const [best, setBest] = useState(0);

  const reset = useCallback((start = false) => {
    const next = freshState();
    next.mode = start ? "playing" : "ready";
    stateRef.current = next;
    controls.gas = false;
    controls.brake = false;
    setHud({ distance: 0, coins: 0, fuel: 100 });
    setMode(next.mode);
  }, []);

  const start = useCallback(() => {
    if (stateRef.current.mode === "over") reset(true);
    else {
      stateRef.current.mode = "playing";
      stateRef.current.lastTime = performance.now();
      setMode("playing");
    }
  }, [reset]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.mode === "playing") {
      s.mode = "paused";
      setMode("paused");
    } else if (s.mode === "paused") {
      s.mode = "playing";
      s.lastTime = performance.now();
      setMode("playing");
    }
  }, []);

  useEffect(() => {
    const stored = Number(localStorage.getItem("peak-runner-best") || 0);
    setBest(stored);
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
        event.preventDefault();
      }
      if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "ArrowRight" || event.code === "KeyD") controls.gas = true;
      if (event.code === "ArrowDown" || event.code === "KeyS" || event.code === "ArrowLeft" || event.code === "KeyA") controls.brake = true;
      if (event.code === "Space") togglePause();
      if (event.code === "KeyR") reset(true);
      if (event.code === "Enter" && stateRef.current.mode !== "playing") start();
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "ArrowRight" || event.code === "KeyD") controls.gas = false;
      if (event.code === "ArrowDown" || event.code === "KeyS" || event.code === "ArrowLeft" || event.code === "KeyA") controls.brake = false;
    };
    window.addEventListener("keydown", down, { passive: false });
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [reset, start, togglePause]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const drawCloud = (x: number, y: number, scale: number) => {
      ctx.fillStyle = "rgba(255,255,255,.78)";
      ctx.beginPath();
      ctx.arc(x, y, 24 * scale, 0, Math.PI * 2);
      ctx.arc(x + 28 * scale, y - 10 * scale, 31 * scale, 0, Math.PI * 2);
      ctx.arc(x + 63 * scale, y, 23 * scale, 0, Math.PI * 2);
      ctx.fill();
    };

    const render = (time: number) => {
      const s = stateRef.current;
      const width = window.innerWidth;
      const height = window.innerHeight;
      const scale = Math.max(0.72, Math.min(1.2, height / 760));
      const dt = s.lastTime ? Math.min((time - s.lastTime) / 1000, 0.032) : 1 / 60;
      s.lastTime = time;

      if (s.mode === "playing") {
        const wheelGround = terrain(s.x);
        const clearance = wheelGround - s.y;
        const onGround = clearance < 66;
        const slope = Math.atan2(terrain(s.x + 5) - terrain(s.x - 5), 10);

        if (controls.gas && s.fuel > 0) {
          if (onGround) s.vx += Math.cos(slope) * 185 * dt;
          s.spin += (onGround ? 1.4 : 2.7) * dt;
          s.fuel = Math.max(0, s.fuel - 1.65 * dt);
        }
        if (controls.brake) {
          if (onGround) s.vx -= 125 * dt;
          s.spin -= (onGround ? 1.2 : 2.7) * dt;
        }

        s.vy += 660 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.angle += s.spin * dt;
        s.vx *= Math.pow(onGround ? 0.986 : 0.998, dt * 60);
        s.spin *= Math.pow(0.985, dt * 60);

        const ground = terrain(s.x);
        if (s.y > ground - 45) {
          const impact = s.vy;
          s.y = ground - 45;
          s.vy = Math.min(0, -impact * 0.12);
          const angleDiff = Math.atan2(Math.sin(slope - s.angle), Math.cos(slope - s.angle));
          s.spin += angleDiff * 8 * dt;
          s.angle += angleDiff * Math.min(1, 7 * dt);
          if (Math.abs(angleDiff) > 1.75 && impact > 130) {
            s.mode = "over";
          }
        }

        s.x = Math.max(80, s.x);
        s.distance = Math.max(s.distance, Math.floor((s.x - 180) / 10));
        for (const item of s.pickups) {
          if (!item.taken && Math.abs(item.x - s.x) < 48 && Math.abs(terrain(item.x) - 62 - s.y) < 68) {
            item.taken = true;
            if (item.kind === "coin") s.coins += 1;
            else s.fuel = Math.min(100, s.fuel + 42);
          }
        }

        if ((s.fuel <= 0 && Math.abs(s.vx) < 3) || s.y > ground + 300) s.mode = "over";
        if (s.mode === "over") {
          setMode("over");
          const newBest = Math.max(s.distance, Number(localStorage.getItem("peak-runner-best") || 0));
          localStorage.setItem("peak-runner-best", String(newBest));
          setBest(newBest);
        }
        if (Math.floor(time / 100) % 2 === 0) {
          setHud({ distance: s.distance, coins: s.coins, fuel: Math.round(s.fuel) });
        }
      }

      s.cameraX += (s.x - width * 0.34 - s.cameraX) * Math.min(1, dt * 4.5);
      const cameraY = Math.max(-70, terrain(s.x) - height * 0.72);

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#79cbe9");
      sky.addColorStop(0.72, "#d8f1df");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#fff2a8";
      ctx.beginPath();
      ctx.arc(width - 92, 92, 44, 0, Math.PI * 2);
      ctx.fill();
      drawCloud(80 - (s.cameraX * 0.08) % (width + 260), 115, 0.8);
      drawCloud(520 - (s.cameraX * 0.05) % (width + 380), 178, 1.08);
      drawCloud(width - 260 - (s.cameraX * 0.03) % (width + 500), 82, 0.62);

      const mountainLayer = (offset: number, color: string, parallax: number, base: number) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let px = -30; px <= width + 30; px += 35) {
          const wx = px + s.cameraX * parallax + offset;
          const py = base + Math.sin(wx * 0.0027) * 65 + Math.sin(wx * 0.006) * 32;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      };
      mountainLayer(400, "#94c9aa", 0.15, height * 0.52);
      mountainLayer(0, "#68ab83", 0.3, height * 0.63);

      ctx.save();
      ctx.translate(-s.cameraX, -cameraY);
      const left = s.cameraX - 80;
      const right = s.cameraX + width + 80;

      ctx.beginPath();
      ctx.moveTo(left, height + cameraY + 100);
      for (let x = left; x <= right; x += 8) ctx.lineTo(x, terrain(x));
      ctx.lineTo(right, height + cameraY + 100);
      ctx.closePath();
      ctx.fillStyle = "#624330";
      ctx.fill();

      ctx.beginPath();
      for (let x = left; x <= right; x += 7) {
        if (x === left) ctx.moveTo(x, terrain(x));
        else ctx.lineTo(x, terrain(x));
      }
      ctx.strokeStyle = "#7bc45a";
      ctx.lineWidth = 18;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "#bde779";
      ctx.lineWidth = 5;
      ctx.stroke();

      for (const item of s.pickups) {
        if (item.taken || item.x < left - 40 || item.x > right + 40) continue;
        const py = terrain(item.x) - 66;
        if (item.kind === "coin") {
          ctx.fillStyle = "#ffd84d";
          ctx.beginPath();
          ctx.arc(item.x, py, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#dc9e23";
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = "#fff3a6";
          ctx.fillRect(item.x - 2, py - 9, 4, 18);
        } else {
          roundedRect(ctx, item.x - 17, py - 22, 34, 44, 6);
          ctx.fillStyle = "#f05a48";
          ctx.fill();
          ctx.fillStyle = "white";
          ctx.font = "800 20px Arial";
          ctx.textAlign = "center";
          ctx.fillText("+", item.x, py + 7);
          ctx.fillStyle = "#30383e";
          ctx.fillRect(item.x + 7, py - 28, 8, 7);
        }
      }

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      for (const wx of [-34, 34]) {
        ctx.fillStyle = "#263238";
        ctx.beginPath();
        ctx.arc(wx, 26, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#101719";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = "#a8b3b8";
        ctx.beginPath();
        ctx.arc(wx, 26, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      roundedRect(ctx, -47, -18, 94, 40, 11);
      ctx.fillStyle = "#ff7657";
      ctx.fill();
      ctx.fillStyle = "#d94736";
      ctx.fillRect(-46, 7, 92, 10);
      ctx.beginPath();
      ctx.moveTo(-22, -18);
      ctx.lineTo(-6, -42);
      ctx.lineTo(28, -42);
      ctx.lineTo(43, -18);
      ctx.closePath();
      ctx.fillStyle = "#ff7657";
      ctx.fill();
      ctx.fillStyle = "#bce9f0";
      ctx.beginPath();
      ctx.moveTo(-7, -37);
      ctx.lineTo(10, -37);
      ctx.lineTo(10, -20);
      ctx.lineTo(-17, -20);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, -37);
      ctx.lineTo(25, -37);
      ctx.lineTo(37, -20);
      ctx.lineTo(14, -20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#313b3f";
      ctx.beginPath();
      ctx.arc(3, -40, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();

      frameRef.current = requestAnimationFrame(render);
    };

    frameRef.current = requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", resize);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const hold = (key: "gas" | "brake", value: boolean) => (event: ReactPointerEvent) => {
    event.preventDefault();
    controls[key] = value;
    if (value && stateRef.current.mode === "ready") start();
  };

  return (
    <main className="game-shell">
      <canvas ref={canvasRef} aria-label="登山赛车游戏画面" />

      <header className="topbar">
        <div className="brand"><span>▲</span> 峰驰</div>
        <div className="stats" aria-live="polite">
          <div><small>里程</small><strong>{hud.distance}<i>m</i></strong></div>
          <div><small>金币</small><strong><b className="coin-dot">●</b>{hud.coins}</strong></div>
          <div className="fuel-stat"><small>燃油</small><div className="fuel-track"><span style={{ width: `${hud.fuel}%` }} /></div><strong>{hud.fuel}%</strong></div>
        </div>
        <button className="icon-button" onClick={togglePause} aria-label={mode === "paused" ? "继续游戏" : "暂停游戏"}>
          {mode === "paused" ? "▶" : "Ⅱ"}
        </button>
      </header>

      {mode !== "playing" && (
        <section className="game-card" aria-modal="true" role="dialog">
          {mode === "ready" && <>
            <p className="eyebrow">一脚油门 · 翻过山头</p>
            <h1>准备冲坡</h1>
            <p>保持车身平衡，收集金币和油桶，看看你能跑多远。</p>
            <button className="primary-button" onClick={start}>开始驾驶 <span>→</span></button>
            <div className="key-hints"><span><kbd>W / →</kbd> 油门</span><span><kbd>S / ←</kbd> 刹车</span><span><kbd>空格</kbd> 暂停</span></div>
          </>}
          {mode === "paused" && <>
            <p className="eyebrow">稍作休整</p>
            <h1>已暂停</h1>
            <p>车轮停住了，山还在前面。</p>
            <button className="primary-button" onClick={togglePause}>继续驾驶 <span>→</span></button>
            <button className="text-button" onClick={() => reset(false)}>重新开始</button>
          </>}
          {mode === "over" && <>
            <p className="eyebrow">本次挑战结束</p>
            <h1>{hud.distance} 米</h1>
            <p>收集了 {hud.coins} 枚金币 · 最佳纪录 {best} 米</p>
            <button className="primary-button" onClick={() => reset(true)}>再跑一次 <span>↻</span></button>
          </>}
        </section>
      )}

      <div className="mobile-controls" aria-label="驾驶控制">
        <button
          className="pedal brake"
          onPointerDown={hold("brake", true)}
          onPointerUp={hold("brake", false)}
          onPointerCancel={hold("brake", false)}
          onPointerLeave={hold("brake", false)}
        ><span>−</span><small>刹车 / 后仰</small></button>
        <button
          className="pedal gas"
          onPointerDown={hold("gas", true)}
          onPointerUp={hold("gas", false)}
          onPointerCancel={hold("gas", false)}
          onPointerLeave={hold("gas", false)}
        ><span>＋</span><small>油门 / 前压</small></button>
      </div>

      <div className="desktop-tip">W / → 油门 · S / ← 刹车 · 空格暂停 · R 重开</div>
    </main>
  );
}
