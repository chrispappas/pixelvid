import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Animation } from './animation.ts';
import { clock, describe, hasSound, icons, Playback, toggleFullscreen, type IconName } from './playback.ts';

/** Draws the component again only when what `read` gives back changes, not on every frame. */
const usePlayback = <T,>(playback: Playback, read: () => T) => useSyncExternalStore(playback.subscribe, read, read);

function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="currentColor" d={icons[name]} />
    </svg>
  );
}

// The text is real text on top of the canvas, so the browser draws it sharply at any size.
// Text drawn on the canvas would be enlarged along with the pixel art, and come out blurry.
function PixelText({ animation, playback }: { animation: Animation; playback: Playback }) {
  const { lines, labels } = usePlayback(playback, () => playback.text);
  return (
    <svg className="pixelvid-text" viewBox={`0 0 ${animation.width} ${animation.height}`} aria-hidden="true">
      {lines.map(({ key, x, y, shown, hidden }) => (
        <text key={key} x={x} y={y} fontSize="9" fill={animation.captionColor}>
          <tspan>{shown}</tspan>
          <tspan fillOpacity="0">{hidden}</tspan>
        </text>
      ))}
      {labels.map(({ key, text, x, y, size, color, shadow, offset }) => (
        <g key={key} fontSize={size}>
          <text x={x + offset} y={y + offset} fill={shadow}>
            {text}
          </text>
          <text x={x} y={y} fill={color}>
            {text}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Position({ duration, playback }: { duration: number; playback: Playback }) {
  const position = usePlayback(playback, () => playback.position);
  return (
    <>
      <input
        type="range"
        min="0"
        max={duration}
        step="0.1"
        value={position}
        onChange={(e) => playback.seek(Number(e.target.value))}
        aria-label="Position"
        aria-valuetext={`${clock(position)} of ${clock(duration)}`}
      />
      <span>
        {clock(position)} / {clock(duration)}
      </span>
    </>
  );
}

export type PixelPlayerProps = {
  animation: Animation;
  /** Read out by screen readers, followed by the captions. */
  title: string;
  /** From `startAudio`, called in the click that opened the player. */
  audio: AudioContext;
  defaultMuted?: boolean;
  /** The most pictures to draw a second, to save power. As many as the screen shows if left out. */
  maxFps?: number;
  /** Called when someone presses the mute button, for remembering their choice. */
  onMutedChange?: (muted: boolean) => void;
  /** Called when the animation plays to the end, for example to start the next one. */
  onEnded?: () => void;
};

/**
 * Plays an animation with the controls of a normal video. Starts right away, and needs pixelvid/player.css.
 * Load it and the animation with import(), so they aren't downloaded until someone presses play.
 * To switch to another animation, give the player a new `key`.
 */
export function PixelPlayer({
  animation,
  title,
  audio,
  defaultMuted = false,
  maxFps,
  onMutedChange,
  onEnded,
}: PixelPlayerProps) {
  const { duration, width, height, ink } = animation;
  const player = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playback] = useState(() => new Playback(animation, audio, defaultMuted));
  playback.onEnded = () => onEnded?.();
  playback.maxFps = maxFps;
  const playing = usePlayback(playback, () => playback.state.playing);
  const muted = usePlayback(playback, () => playback.state.muted);

  useEffect(() => playback.show(canvas.current!), [playback]);

  const toggle = () => playback.toggle();
  function toggleSound() {
    const nowMuted = playback.toggleSound();
    onMutedChange?.(nowMuted);
  }

  return (
    <div
      className="pixelvid-player"
      ref={player}
      data-playing={playing}
      style={{ aspectRatio: `${width} / ${height}`, background: ink }}
    >
      <canvas
        ref={canvas}
        width={width}
        height={height}
        onClick={toggle}
        role="img"
        aria-label={describe(title, animation)}
      />
      <PixelText animation={animation} playback={playback} />
      <div className="pixelvid-controls">
        {/* Takes over the focus from the play button it replaces. */}
        <button autoFocus onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <Position duration={duration} playback={playback} />
        {hasSound(animation) && (
          <button onClick={() => toggleSound()} aria-label="Mute" aria-pressed={muted}>
            <Icon name={muted ? 'muted' : 'sound'} />
          </button>
        )}
        {document.fullscreenEnabled && (
          <button onClick={() => toggleFullscreen(player.current!)} aria-label="Full screen">
            <Icon name="fullscreen" />
          </button>
        )}
      </div>
    </div>
  );
}
