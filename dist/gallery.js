(() => {
  const links = Array.from(document.querySelectorAll('.art'));
  const viewer = document.querySelector('#viewer');
  if (!viewer || !links.length || !viewer.showModal) return;
  const image = viewer.querySelector('img');
  const label = viewer.querySelector('.lightbox-caption');
  const number = viewer.querySelector('.lightbox-number');
  const prev = viewer.querySelector('#previous');
  const next = viewer.querySelector('#next');
  let active = 0;
  let origin = null;
  function show(index) {
    if (index < 0 || index >= links.length) return;
    active = index;
    const link = links[index];
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    const caption = link.parentElement.querySelector('figcaption');
    label.textContent = caption.dataset.viewerCaption || caption.textContent.trim();
    number.textContent = (active + 1) + ' / ' + links.length;
    prev.disabled = active === 0;
    next.disabled = active === links.length - 1;
  }
  links.forEach((link, index) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    origin = link;
    show(index);
    viewer.showModal();
  }));
  prev.addEventListener('click', () => show(active - 1));
  next.addEventListener('click', () => show(active + 1));
  viewer.querySelector('#close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(active - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(active + 1); }
  });
  viewer.addEventListener('close', () => { if (origin) origin.focus({preventScroll:true}); });
})();

