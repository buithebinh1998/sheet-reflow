import './ui/styles.css';
import { getState, setTitleText, subscribe, type AppState } from './ui/app-state';
import { renderBarlineReview, reviewSummaryText } from './ui/barline-review-panel';
import { downloadPdf, pdfFileName } from './ui/download-pdf';
import { renderPagePreview } from './ui/page-preview-panel';
import { renderShotList, setupUpload } from './ui/upload-panel';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const status = $('status');
const resultSection = $('result');
const actionBar = $('action-bar');
const downloadBtn = $<HTMLButtonElement>('download');
const titleInput = $<HTMLInputElement>('title-input');

let messageTimer: number | undefined;
/** Show a short message, then restore the normal status line (no full re-render). */
function flash(message: string): void {
  status.textContent = message;
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => (status.textContent = statusText(getState())), 2500);
}

function statusText(s: AppState): string {
  if (s.busy) return 'Đang xử lý…';
  if (s.error) return `⚠ ${s.error}`;
  if (!s.result) return s.shots.length ? '' : 'Thêm ảnh chụp màn hình của một bài nhạc, trang đầu tiên trước.';
  return `${s.result.bars.length} ô nhịp → ${s.result.plans.length} dòng trên ${s.result.pages.length} trang A4.`;
}

// Heavy panels re-render only when their input changed (iOS caps total canvas memory).
let previewFor: AppState['result'] = null;
let reviewFor: AppState['result'] = null;
const review = $<HTMLDetailsElement>('review');

function renderReviewIfNeeded(s: AppState): void {
  if (!review.open || reviewFor === s.result) return;
  reviewFor = s.result;
  renderBarlineReview($('review-list'), $('review-summary'), s, flash);
}

function render(s: AppState): void {
  renderShotList($('shot-list'), s);
  $<HTMLInputElement>('file-input').disabled = s.busy;
  status.textContent = statusText(s);
  status.classList.toggle('error', Boolean(s.error));
  const hasResult = Boolean(s.result) && !s.busy;
  resultSection.hidden = !hasResult;
  actionBar.hidden = !hasResult;
  if (!hasResult) return;
  const pages = s.result!.pages.length;
  $('review-summary').textContent = reviewSummaryText(s);
  $('page-count').textContent = `${pages} trang`;
  if (previewFor !== s.result) {
    previewFor = s.result;
    renderPagePreview($('pages'), s.result);
  }
  renderReviewIfNeeded(s);
}

review.addEventListener('toggle', () => renderReviewIfNeeded(getState()));
setupUpload($<HTMLInputElement>('file-input'), $('drop-zone'));
subscribe(render);
render(getState());

let titleTimer: number | undefined;
titleInput.addEventListener('input', () => {
  window.clearTimeout(titleTimer);
  titleTimer = window.setTimeout(() => setTitleText(titleInput.value), 400);
});

downloadBtn.addEventListener('click', async () => {
  const r = getState().result;
  if (!r) return;
  downloadBtn.disabled = true;
  downloadBtn.textContent = 'Đang tạo…';
  try {
    await downloadPdf(r, pdfFileName(titleInput.value));
  } catch (e) {
    flash(`Tạo PDF thất bại: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    downloadBtn.disabled = false;
    downloadBtn.textContent = 'Tải PDF';
  }
});
