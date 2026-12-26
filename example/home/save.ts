import type { Animation } from 'pixelvid';

/** Makes an MP4 of a video and saves it, telling `onProgress` how far along it is, from 0 to 1. */
export async function save(
  title: string,
  load: () => Promise<{ default: Animation }>,
  onProgress: (done: number) => void,
  signal: AbortSignal,
) {
  const [{ exportVideo }, { default: animation }] = await Promise.all([import('pixelvid/export'), load()]);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await exportVideo(animation, { onProgress, signal }));
  link.download = `${title}.mp4`;
  link.click();
  // Not at once, because some browsers are still reading it.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
