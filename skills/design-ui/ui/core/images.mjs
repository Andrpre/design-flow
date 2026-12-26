// Размер картинки узнаём до показа, поэтому страница не прыгает.
const sizes = new Map(); // url → [ширина, высота] или null, если не открылась

export const sizeOf = (url) => sizes.get(url);

const load = (url) => new Promise((done) => {
  if (sizes.has(url)) return done();
  const img = new Image();
  img.onload = () => { sizes.set(url, [img.naturalWidth || 300, img.naturalHeight || 300]); done(); };
  img.onerror = () => { sizes.set(url, null); done(); };
  img.src = url;
});

// Картинка в данных узнаётся по паре url и from.
function find(value, found = []) {
  if (Array.isArray(value)) value.forEach((v) => find(v, found));
  else if (value && typeof value === 'object') {
    if (value.url && value.from) found.push(value.url);
    Object.values(value).forEach((v) => find(v, found));
  }
  return found;
}

/** Ждёт все картинки внутри данных, но не дольше полутора секунд. */
export const preload = (data) => Promise.race([Promise.all(find(data).map(load)), new Promise((r) => { setTimeout(r, 1500); })]);
