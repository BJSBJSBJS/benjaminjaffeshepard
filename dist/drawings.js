(() => {
  const catalogue = window.DRAWINGS_CATALOGUE || [];
  const content = document.querySelector('#drawing-content');
  const params = new URLSearchParams(location.search);
  const requestedView = ['today','archive','selection'].includes(params.get('view')) ? params.get('view') : (window.DRAWINGS_PREVIEW_DEFAULT || 'archive');
  const date = params.get('date');
  const fmt = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  const dateLabel = day => fmt.format(new Date(day + 'T00:00:00Z'));
  const monthLabel = month => new Intl.DateTimeFormat('en-GB', {month:'long',timeZone:'UTC'}).format(new Date(month + '-01T00:00:00Z'));
  const days = [...new Set(catalogue.map(r => r.date))].sort().reverse();
  const today = days[0];
  const pastDays = days.slice(1);
  const view = requestedView === 'archive' && today && date === today ? 'today' : requestedView;
  const byDay = new Map(days.map(d => [d, catalogue.filter(r => r.date === d).sort((a,b) => a.archive_id.localeCompare(b.archive_id))]));
  const archiveURL = (day, id) => '?view=archive' + (day ? '&date=' + encodeURIComponent(day) : '') + (id ? '#' + encodeURIComponent(id) : '');
  function el(tag, cls, txt) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (txt) node.textContent = txt;
    return node;
  }
  function link(label, href, cls) { const a=el('a',cls,label); a.href=href; return a; }
  function count(rows) { return rows.length + (rows.length === 1 ? ' painting' : ' paintings'); }
  function title(row) { return row.title || row.original_filename.replace(/\.[^.]+$/, '') + ' ' + row.date.slice(0,4); }
  function assetURL(row) {
    // When reviewing the update ZIP locally, earlier works remain on the existing public repository.
    if (window.DRAWINGS_PREVIEW_ASSETS?.[row.file]) return window.DRAWINGS_PREVIEW_ASSETS[row.file];
    if ((location.protocol === 'file:' || window.DRAWINGS_PREVIEW_ASSETS) && !row.edition) return 'https://raw.githubusercontent.com/BJSBJSBJS/benjaminjaffeshepard/main/dist/paintings/' + encodeURIComponent(row.file);
    return '../paintings/' + encodeURIComponent(row.file);
  }
  function gallery(rows) {
    const grid = el('div','gallery drawing-gallery');
    rows.forEach((row,i) => {
      const fig = el('figure','drawing'); fig.id = row.archive_id;
      const label = title(row);
      const artwork = link('', assetURL(row), 'art');
      artwork.setAttribute('aria-label','View painting: ' + label);
      const img = el('img');
      img.src = assetURL(row); img.alt = 'Digital painting — ' + label;
      img.width = row.width; img.height = row.height;
      img.loading = i === 0 ? 'eager' : 'lazy'; img.decoding = 'async';
      artwork.append(img);
      const caption = el('figcaption','drawing-caption');
      const info = el('span','drawing-info');
      info.append(link(label,archiveURL(row.date,row.archive_id),'drawing-title'));
      if (row.edition) {
        caption.classList.add('signed-edition-caption');
        caption.append(link(row.archive_id,archiveURL(row.date,row.archive_id),'edition-record'));
      } else {
        const signature = el('span','drawing-signature','BJS');
        caption.append(info, signature);
      }
      caption.dataset.viewerCaption = label + ' — BJS';
      fig.append(artwork,caption); grid.append(fig);
    });
    return grid;
  }
  function heading(label, detail) {
    const header = el('div','drawing-section-heading');
    header.append(el('h2','',label));
    if(detail) header.append(el('span','archive-note',detail));
    return header;
  }
  function displayDay(day, archive) {
    const rows = byDay.get(day);
    const section = el('section','day-gallery');
    if (archive) {
      const back = el('nav','archive-back');
      back.setAttribute('aria-label','Archive navigation');
      back.append(link('← All dates',archiveURL()));
      const position = pastDays.indexOf(day);
      if (position < pastDays.length - 1) back.append(link('← Older date',archiveURL(pastDays[position+1])));
      if (position > 0) back.append(link('Newer date →',archiveURL(pastDays[position-1])));
      section.append(back);
    }
    const header = heading(dateLabel(day),count(rows));
    section.append(header,gallery(rows)); content.append(section);
  }
  function displayArchive() {
    if (!pastDays.length) { content.append(el('p','archive-note','No past exhibition dates yet.')); return; }
    const pastCount = catalogue.filter(row => row.date !== today);
    content.append(el('p','archive-note archive-summary',count(pastCount)+' · '+pastDays.length+' dates'));
    const years = [...new Set(pastDays.map(d => d.slice(0,4)))];
    const yearNav = el('nav','years archive-years'); yearNav.setAttribute('aria-label','Archive years');
    const index = el('div','archive-index');
    for (const year of years) {
      yearNav.append(link(year,'#y'+year));
      const section = el('section','archive-year'); section.id = 'y'+year;
      section.append(el('h3','',year));
      const yearDays = pastDays.filter(d => d.startsWith(year));
      for(const month of [...new Set(yearDays.map(d => d.slice(0,7)))]) {
        const group = el('section','archive-month');
        group.append(el('h4','',monthLabel(month)));
        const list = el('ul','archive-dates');
        for(const day of yearDays.filter(d => d.startsWith(month))) {
          const li = el('li');
          const a = link(dateLabel(day),archiveURL(day),'archive-date');
          a.append(el('span','archive-count',count(byDay.get(day))));
          li.append(a); list.append(li);
        }
        group.append(list); section.append(group);
      }
      index.append(section);
    }
    content.append(yearNav,index);
  }
  const active = document.querySelector(view === 'today' ? '#today-tab' : '#past-tab');
  active.setAttribute('aria-current','page');
  if (view !== 'today') {
    document.querySelector('#past-tabs').hidden = false;
    document.querySelector(view === 'archive' ? '#archive-link' : '#selection-tab').setAttribute('aria-current','page');
  }
  content.replaceChildren();
  if (!catalogue.length) { content.append(el('p','archive-note','No paintings have been catalogued yet.')); return; }
  if (view === 'today') {
    displayDay(today,false);
  } else if (view === 'archive') {
    if (byDay.has(date)) displayDay(date,true);
    else displayArchive();
  } else {
    const rows = catalogue.filter(row => row.selected && row.date !== today);
    const years = [...new Set(rows.map(r => r.date.slice(0,4)))].sort().reverse();
    const nav = el('nav','years selection-years'); nav.setAttribute('aria-label','Past painting years');
    years.forEach(year => nav.append(link(year,'#y'+year)));
    content.append(nav);
    for(const year of years) {
      const section = el('section','year'); section.id = 'y'+year;
      section.append(el('h2','',year),gallery(rows.filter(row => row.date.startsWith(year))));
      content.append(section);
    }
    if (!rows.length) content.append(el('p','archive-note','No past paintings to display.'));
  }
  if(location.hash) {
    let target; try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch {}
    if(target) requestAnimationFrame(() => target.scrollIntoView());
  }
})();
