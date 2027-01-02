(() => {
  const catalogue = window.DRAWINGS_CATALOGUE || [];
  const content = document.querySelector('#drawing-content');
  const params = new URLSearchParams(location.search);
  const requestedView = ['today','archive','selection'].includes(params.get('view')) ? params.get('view') : (window.DRAWINGS_PREVIEW_DEFAULT || 'archive');
  const date = params.get('date');
  const fmt = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  const dateLabel = day => fmt.format(new Date(day + 'T00:00:00Z'));
  const days = [...new Set(catalogue.map(r => r.date))].sort().reverse();
  const today = days[0];
  const pastDays = days.slice(1);
  const view = requestedView === 'archive' && today && date === today ? 'today' : requestedView;
  // Exhibition sequence follows BJS's filename suffixes: a–z, aa–zz, aaa–zzz.
  // A suffix such as a4 is a fourth-round name; timestamps are archival metadata only.
  const dateSuffix = /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[ ._-]*[0-9]{1,2}[ ._-]*([a-z]+)([0-9]*)$/;
  const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  const naturalParts = name => name.toLowerCase().split(/([0-9]+)/);
  function naturalCompare(a,b) {
    const x=naturalParts(a), y=naturalParts(b);
    for(let i=0;i<Math.min(x.length,y.length);i++) {
      const nx=/^[0-9]+$/.test(x[i]), ny=/^[0-9]+$/.test(y[i]);
      const c=nx&&ny?cmp(Number(x[i]),Number(y[i])):nx!==ny?(nx?-1:1):cmp(x[i],y[i]);
      if(c) return c;
    }
    return cmp(x.length,y.length) || cmp(a,b);
  }
  function filenameOrder(a,b) {
    const x=a.original_filename, y=b.original_filename;
    const sx=x.replace(/\.[^.]+$/,'').toLowerCase(), sy=y.replace(/\.[^.]+$/,'').toLowerCase();
    const mx=sx.match(dateSuffix), my=sy.match(dateSuffix);
    if(mx&&my) {
      const round = m => m[2] ? Number(m[2]) : m[1].length;
      return cmp(round(mx),round(my)) || cmp(mx[1],my[1]) || naturalCompare(x,y) || cmp(a.archive_id,b.archive_id);
    }
    if(Boolean(mx)!==Boolean(my)) return mx ? -1 : 1;
    return naturalCompare(x,y) || cmp(a.archive_id,b.archive_id);
  }
  const byDay = new Map(days.map(d => {
    const rows = catalogue.filter(r => r.date === d);
    return [d, rows.sort(rows.some(r => r.edition) ? filenameOrder : (a,b) => cmp(a.archive_id,b.archive_id))];
  }));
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
      back.append(link('← Past Paintings',archiveURL()));
      const position = pastDays.indexOf(day);
      if (position < pastDays.length - 1) back.append(link('← Older date',archiveURL(pastDays[position+1])));
      if (position > 0) back.append(link('Newer date →',archiveURL(pastDays[position-1])));
      section.append(back);
    }
    const header = heading(dateLabel(day),count(rows));
    section.append(header,gallery(rows)); content.append(section);
  }
  function displayArchive() {
    if (!pastDays.length) { content.append(el('p','archive-note','No past paintings to display.')); return; }
    const years = [...new Set(pastDays.map(d => d.slice(0,4)))];
    const nav = el('nav','years selection-years'); nav.setAttribute('aria-label','Past painting years');
    years.forEach(year => nav.append(link(year,'#y'+year)));
    content.append(nav);
    for (const year of years) {
      const section = el('section','year'); section.id = 'y'+year;
      const rows = pastDays.filter(d => d.startsWith(year)).flatMap(d => byDay.get(d));
      section.append(el('h2','',year),gallery(rows));
      content.append(section);
    }
  }
  const active = document.querySelector(view === 'today' ? '#today-tab' : '#past-tab');
  active.setAttribute('aria-current','page');
  content.replaceChildren();
  if (!catalogue.length) { content.append(el('p','archive-note','No paintings have been catalogued yet.')); return; }
  if (view === 'today') {
    displayDay(today,false);
  } else {
    if (view === 'archive' && byDay.has(date)) displayDay(date,true);
    else displayArchive();
  }
  if(location.hash) {
    let target; try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch {}
    if(target) requestAnimationFrame(() => target.scrollIntoView());
  }
})();
