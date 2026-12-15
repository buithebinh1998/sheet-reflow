import { addFiles, moveShot, removeShot, type AppState } from './app-state';

/** Wire the file picker + drag & drop zone. */
export function setupUpload(input: HTMLInputElement, dropZone: HTMLElement): void {
  // a file dropped next to the drop zone must not navigate away (and lose everything)
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());
  input.addEventListener('change', () => {
    void addFiles(Array.from(input.files ?? []));
    input.value = ''; // allow picking the same files again
  });
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragging');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragging');
    void addFiles(Array.from(e.dataTransfer?.files ?? []));
  });
}

function button(label: string, title: string, onClick: () => void, disabled = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'icon-btn';
  b.textContent = label;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.disabled = disabled;
  b.addEventListener('click', onClick);
  return b;
}

/** Thumbnails in page order with move up / down / remove controls. */
export function renderShotList(list: HTMLElement, s: AppState): void {
  list.replaceChildren(
    ...s.shots.map((shot, i) => {
      const li = document.createElement('li');
      li.className = 'shot';
      const img = document.createElement('img');
      img.src = shot.url;
      img.alt = `Screenshot ${i + 1}`;
      const label = document.createElement('span');
      label.className = 'shot-label';
      label.textContent = `${i + 1}`;
      const controls = document.createElement('div');
      controls.className = 'shot-controls';
      controls.append(
        button('←', 'Move earlier', () => void moveShot(i, -1), i === 0 || s.busy),
        button('→', 'Move later', () => void moveShot(i, 1), i === s.shots.length - 1 || s.busy),
        button('✕', 'Remove', () => void removeShot(i), s.busy),
      );
      li.append(img, label, controls);
      return li;
    }),
  );
}
