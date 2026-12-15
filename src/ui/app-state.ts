import { toggleBarlineAt, type ToggleResult } from '../core/toggle-barline';
import { analyzeScreenshots, reflowScore, type ReflowResult, type RgbaScreenshot, type ScoreAnalysis } from '../reflow-score';
import { fileToScreenshot, textToGray } from './canvas-gray-helpers';

export interface NamedScreenshot extends RgbaScreenshot {
  name: string;
  url: string; // object URL for thumbnails
}

export interface AppState {
  shots: NamedScreenshot[];
  analysis: ScoreAnalysis | null;
  result: ReflowResult | null;
  titleText: string;
  busy: boolean;
  error: string | null;
}

type Listener = (s: AppState) => void;

const state: AppState = { shots: [], analysis: null, result: null, titleText: '', busy: false, error: null };
const listeners: Listener[] = [];

export const getState = () => state;
export function subscribe(fn: Listener): void {
  listeners.push(fn);
}
function emit(): void {
  for (const fn of listeners) fn(state);
}

/** Let the browser paint the "working" state before heavy synchronous work. */
const nextFrame = () => new Promise((r) => setTimeout(r, 30));

/** Longest typed title we render (keeps the title canvas small). */
const MAX_TITLE_CHARS = 120;

function relayout(): void {
  if (!state.analysis) return;
  try {
    const s = state.analysis.systems[0].treble.spacing;
    const text = state.titleText.trim().slice(0, MAX_TITLE_CHARS);
    const title = text ? textToGray(text, Math.round(3.4 * s)) : undefined;
    state.result = reflowScore(state.analysis, undefined, title);
    state.error = null;
  } catch (e) {
    state.result = null;
    state.error = e instanceof Error ? e.message : String(e);
  }
}

/** Re-run detection + layout for the current screenshot order. */
async function reanalyze(): Promise<void> {
  state.analysis = null;
  state.result = null;
  state.error = null;
  if (state.shots.length === 0) return emit();
  state.busy = true;
  emit();
  await nextFrame();
  try {
    state.analysis = analyzeScreenshots(state.shots);
    relayout(); // sets state.error itself on layout failure
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e);
  } finally {
    state.busy = false;
    emit();
  }
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true });

/**
 * Add image files: new files are sorted by name (screenshots are numbered) and appended
 * after the existing ones, so a manual order is kept. Unreadable files are reported.
 */
export async function addFiles(files: File[]): Promise<void> {
  const images = files.filter((f) => f.type.startsWith('image/'));
  if (images.length === 0 || state.busy) return;
  state.busy = true;
  emit();
  const results = await Promise.allSettled(
    images.map(async (f) => ({ ...(await fileToScreenshot(f)), name: f.name, url: URL.createObjectURL(f) })),
  );
  const loaded = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const failed = images.filter((_, i) => results[i].status === 'rejected').map((f) => f.name);
  state.shots = [...state.shots, ...loaded.sort(byName)];
  state.busy = false;
  await reanalyze();
  if (failed.length) {
    state.error = `Could not read: ${failed.join(', ')}` + (state.error ? ` — ${state.error}` : '');
    emit();
  }
}

export async function moveShot(index: number, delta: -1 | 1): Promise<void> {
  const j = index + delta;
  if (state.busy || j < 0 || j >= state.shots.length) return;
  [state.shots[index], state.shots[j]] = [state.shots[j], state.shots[index]];
  await reanalyze();
}

export async function removeShot(index: number): Promise<void> {
  if (state.busy) return;
  URL.revokeObjectURL(state.shots[index].url);
  state.shots.splice(index, 1);
  await reanalyze();
}

/** Tap on a screenshot at image pixel (x, y): add/remove a barline in the system there. */
export function toggleBarline(imageIndex: number, x: number, y: number): ToggleResult | null {
  const a = state.analysis;
  if (!a) return null;
  const sys = a.systems.find((s) => s.imageIndex === imageIndex && y >= s.inkTop && y <= s.inkBottom);
  if (!sys) return null;
  const res = toggleBarlineAt(sys, a.inks[imageIndex], x);
  if (res !== 'locked') relayout();
  emit();
  return res;
}

export function setTitleText(text: string): void {
  state.titleText = text;
  relayout();
  emit();
}
