// matches each finish to a picture and a backup
import { BuilderCatalog } from '../../logic/catalog.js';
import { BuilderPreviews } from './previews.js';

export function loadThumbnails() {
  const samples = new Set(BuilderCatalog?.appearances.map(item => item.id));
  document.querySelectorAll('#cake-finish-choices img[data-finish]').forEach(image => {
    const id = image.dataset.finish;
    if (!samples.has(id)) return;
    const sample = 'images/builder-finishes/' + id + '.png';
    image.alt = {
      smooth: 'Even blush fondant',
      rustic: 'Soft stippling in the icing',
      ribbed: 'Fine horizontal ridges',
      bark: 'Vertical bark-like grooves',
      watercolor: 'Clouds of blended color',
      marble: 'Fine curved veins in the icing'
    } [id] || '';
    image.className = 'studio-photo';
    let failures = 0;
    image.addEventListener('error', () => {
      image.className = '';
      image.alt = '';
      if (++failures === 1) image.src = sample;
      else if (failures === 2 && BuilderPreviews)
        image.src = BuilderPreviews.source('finish', id);
    });
    image.src = 'images/builder-studio/' + id + '.webp';
  });
}
