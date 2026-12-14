import { useEffect, useRef, useState } from 'react';
import { drawFrame, sceneAt, WIPE_SECONDS, type Animation } from './animation.ts';
import { Soundtrack } from './soundtrack.ts';

// 12x12 pixel icons, drawn in the current text color.
const paths = {
  play: 'M3 1h2v1h2v1h1v1h2v1h1v2h-1v1H8v1H7v1H5v1H3z',
  pause: 'M2 1h3v10H2zM7 1h3v10H7z',
  sound: 'M5 1h1v10H5v-1H4V9H3V8H1V4h2V3h1V2h1zM8 4h1v4H8zM10 2h1v8h-1z',
  muted: 'M5 1h1v10H5v-1H4V9H3V8H1V4h2V3h1V2h1zM7 4h1v1h1v1h1V5h1V4h1v1h-1v1h-1v1h1v1h1v1h-1V8h-1V7H9v1H8v1H7V8h1V7h1V6H8V5H7z',
  fullscreen: 'M1 1h4v2H3v2H1zM7 1h4v4H9V3H7zM1 7h2v2h2v2H1zM9 7h2v4H7V9h2z',
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="currentColor" d={paths[name]} />
    </svg>
  );
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// The text is real text on top of the canvas, so the browser draws it sharply at any size.
// Text drawn on the canvas would be enlarged along with the pixel art, and come out blurry.
function PixelText({ animation, time }: { animation: Animation; time: number }) {
  const { width, height, ink, captionColor } = animation;
  const { scene, index, t } = sceneAt(animation, time);
  const labels = index > 0 && t < WIPE_SECONDS ? [] : scene.labels?.(t) ?? [];
  let typed = Math.floor(t * 32);
  return (
    <svg className="pixelvid-text" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {scene.caption && scene.caption.split('\n').map((line, i) => {
        const shown = Math.max(0, typed);
        typed -= line.length;
        // The rest of the line is there but invisible, so the letters don't move as it's typed out.
        return (
          <text key={`${index},${i}`} x={width / 2} y={14 + i * 13} fontSize="9" fill={captionColor}>
            <tspan>{line.slice(0, shown)}</tspan><tspan fillOpacity="0">{line.slice(shown)}</tspan>
          </text>
        );
      })}
      {labels.map(({ text, x = width / 2, y, size = 9, color = '#ffffff', shadow = ink }, i) => (
        <g key={`${index},label${i}`} fontSize={size}>
          <text x={x + size / 9} y={y + size / 9} fill={shadow}>{text}</text>
          <text x={x} y={y} fill={color}>{text}</text>
        </g>
      ))}
    </svg>
  );
}

export type PixelPlayerProps = {
  animation: Animation;
  /** Read out by screen readers, followed by the captions. */
  title: string;
  /** From `startAudio`, called in the click that opened the player. */
  audio: AudioContext;
  defaultMuted?: boolean;
  /** Called when someone presses the mute button, for remembering their choice. */
  onMutedChange?: (muted: boolean) => void;
};

/**
 * Plays an animation with the controls of a normal video. Starts right away, and needs pixelvid/player.css.
 * Load it and the animation with import(), so they aren't downloaded until someone presses play.
 * To switch to another animation, give the player a new `key`.
 */
export function PixelPlayer({ animation, title, audio, defaultMuted = false, onMutedChange }: PixelPlayerProps) {
  const { scenes, duration, width, height } = animation;
  const player = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(0);
  const [wantsToPlay, setWantsToPlay] = useState(true);
  const [muted, setMuted] = useState(defaultMuted);
  const [soundtrack] = useState(() => new Soundtrack(audio, animation));
  const playing = wantsToPlay && time < duration;
  const hasSound = Boolean(animation.music) || scenes.some((scene) => scene.sounds);

  useEffect(() => {
    drawFrame(canvas.current!.getContext('2d')!, animation, time);
  }, [animation, time]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      // Capped, so it carries on from the same spot after the tab was in the background.
      const passed = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      setTime((t) => Math.min(duration, t + passed));
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [playing, duration]);

  useEffect(() => {
    if (playing && !muted) soundtrack.play(time);
  }, [soundtrack, playing, muted, time]);

  // At the end, the last sounds get to finish.
  const silent = muted || !wantsToPlay;
  useEffect(() => {
    if (silent) soundtrack.stop();
  }, [soundtrack, silent]);
  useEffect(() => () => soundtrack.stop(), [soundtrack]);

  function toggleSound() {
    setMuted(!muted);
    onMutedChange?.(!muted);
  }

  function toggle() {
    audio.resume();
    if (time >= duration) setTime(0);
    setWantsToPlay(!playing);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else player.current!.requestFullscreen();
  }

  const transcript = scenes.map((scene) => scene.caption?.replaceAll('\n', ' ')).filter(Boolean).join(' ');
  return (
    <div className="pixelvid-player" ref={player} data-playing={playing} style={{ aspectRatio: `${width} / ${height}`, background: animation.ink }}>
      <canvas ref={canvas} width={width} height={height} onClick={toggle} role="img" aria-label={`${title}. ${transcript}`} />
      <PixelText animation={animation} time={time} />
      <div className="pixelvid-controls">
        {/* Takes over the focus from the play button it replaces. */}
        <button autoFocus onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} /></button>
        <input
          type="range" min="0" max={duration} step="0.1" value={time}
          onChange={(e) => setTime(Number(e.target.value))}
          aria-label="Position" aria-valuetext={`${clock(time)} of ${clock(duration)}`}
        />
        <span>{clock(time)} / {clock(duration)}</span>
        {hasSound && (
          <button onClick={toggleSound} aria-label="Mute" aria-pressed={muted}><Icon name={muted ? 'muted' : 'sound'} /></button>
        )}
        {document.fullscreenEnabled && (
          <button onClick={toggleFullscreen} aria-label="Full screen"><Icon name="fullscreen" /></button>
        )}
      </div>
    </div>
  );
}
