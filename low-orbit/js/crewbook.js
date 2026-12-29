// The real people behind the stations: bios by country, the record book and the firsts. main.js loads this when one of those pages is opened,
// and hands over the box to fill plus the few things it needs from the station itself.
import { AS_OF, COUNTRIES, CREDIT, PEOPLE, RECORDS, FIRSTS } from './people.js';

const who = new Map(PEOPLE.map(p => [p.id, p])), land = new Map(COUNTRIES.map(c => [c[0], c]));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const last = p => p.o || p.n; // what a card says when there is no photo we may use
const face = (p, big) => p.ph || CREDIT[p.id] ? `<img src="people/${p.id}.webp" width="480" height="600" alt="${big ? 'Photo of ' + esc(p.n) : ''}" loading="lazy" decoding="async">` : `<span class="nopic${/\S{12}/.test(last(p)) ? ' small' : ''}" aria-hidden="true"><i>${esc(last(p))}</i></span>`;
const site = u => u.includes('nasa.gov') ? 'NASA' : u.includes('asc-csa') ? 'the Canadian Space Agency' : u.includes('esa.int') ? 'the European Space Agency' : u.includes('jaxa') ? 'JAXA' : 'Wikipedia';
const credit = p => { const c = CREDIT[p.id]; return c ? `Photo: <a href="${c.page}">${esc(c.by)}</a>, ${c.url ? `<a href="${c.url}">${esc(c.lic)}</a>` : esc(c.lic)}, cropped.` : p.ph ? `Photo: <a href="https://images.nasa.gov/details/${p.ph}">NASA${p.by ? '/' + esc(p.by) : ''}</a>, cropped.` : 'No photo here: we couldn’t find one that is free to use.'; };
const thumb = (id, name) => { const p = who.get(id); return `<span class="mini">${p && (p.ph || CREDIT[id]) ? face(p) : `<span class="nopic tiny" aria-hidden="true"><i>${esc((p?.n || name).split(' ').slice(0, 2).map(w => w[0]).join(''))}</i></span>`}</span>`; };

let group = 'ca'; // the last country picked, kept while the page is open

// box: the element to fill · page: people, records or firsts · id: open this person · api: { cur, STATIONS, visit(def), reword(box), top() }
export function fill(box, page, api, id) {
  const here = api.cur, inGroup = p => group === 'here' ? p.st?.includes(here.id) : group === 'all' || p.c === group;
  const done = focus => { api.reword(box); api.top(); if (focus) box.querySelector(focus)?.focus({ preventScroll: true }); };
  const wire = back => box.querySelectorAll('[data-who]').forEach(b => b.onclick = () => person(b.dataset.who, back));

  function people(focus) {
    const list = PEOPLE.filter(inGroup), c = land.get(group), aboard = PEOPLE.filter(p => p.st?.includes(here.id)).length;
    const chips = [...COUNTRIES.map(([k, n]) => [k, n === 'Russia and the Soviet Union' ? 'Russia and USSR' : n]), ...aboard ? [['here', `Been to ${here.short}`]] : [], ['all', `All ${PEOPLE.length}`]];
    box.innerHTML = `<div class="chips" role="group" aria-label="Pick a group">${chips.map(([k, n]) => `<button data-g="${k}" aria-pressed="${k === group}">${esc(n)}</button>`).join('')}</div>
      <p class="lead">${esc(c ? c[2] : group === 'here' ? `Some of the people who lived on ${here.short} or visited it.` : 'Real astronauts and cosmonauts from around the world. Tap one to read more.')}</p>
      <div class="faces">${list.map(p => `<button data-who="${p.id}">${face(p)}<b>${esc(p.n)}</b><span>${esc(p.w || p.k)}</span></button>`).join('')}</div>
      <p class="cred">Facts checked ${AS_OF}. Most photos are NASA’s. NASA and the people shown don’t endorse this page.</p>`;
    box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { group = b.dataset.g; people(`[data-g="${group}"]`); });
    const on = box.querySelector('.chips [aria-pressed=true]'), strip = on.parentNode; strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
    wire(people); done(focus);
  }

  function person(id, back) {
    const p = who.get(id); if (back === people && !inGroup(p)) group = p.c;
    const list = back === people ? PEOPLE.filter(inGroup) : [], i = list.indexOf(p), next = d => list[(i + d + list.length) % list.length];
    const seen = (p.st || []).map(k => api.STATIONS.find(s => s.id === k));
    box.innerHTML = `<p class="nav"><button class="btn ln" data-back>Back to ${back === people ? 'the list' : back === records ? 'the records' : 'the firsts'}</button></p>
      <article class="bio">${face(p, true)}<div><h3 tabindex="-1">${esc(p.n)}</h3>${p.o ? `<p class="own">${esc(p.o)}</p>` : ''}<p class="known">${esc(p.k)}</p><p>${esc(p.t)}</p>
      <dl><dt>Country</dt><dd>${esc(p.w || land.get(p.c)[1])}</dd><dt>Born</dt><dd>${esc(p.b)}</dd>${p.d ? `<dt>Died</dt><dd>${esc(p.d)}</dd>` : ''}<dt>Flights</dt><dd>${esc(p.fl)}</dd></dl>
      ${seen.length ? `<p class="acts">${seen.map(s => `<button class="btn hi" data-go="${s.id}">See ${esc(s.id === 'iss' ? 'the ISS' : s.short)}</button>`).join('')}</p>` : ''}</div></article>
      ${list.length > 1 ? '<p class="nav"><button class="btn" data-step="-1">Previous</button><button class="btn" data-step="1">Next</button></p>' : ''}
      <p class="cred">Read more at <a href="${p.u}">${site(p.u)}</a>. ${credit(p)} Checked ${AS_OF}.</p>`;
    box.querySelector('[data-back]').onclick = () => { back(); const b = box.querySelector(`[data-who="${id}"]`); b?.scrollIntoView({ block: 'center' }); b?.focus({ preventScroll: true }); };
    box.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { person(next(+b.dataset.step).id, back); box.querySelector(`[data-step="${b.dataset.step}"]`).focus({ preventScroll: true }); });
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => api.visit(api.STATIONS.find(s => s.id === b.dataset.go)));
    done('h3');
  }

  const row = (id, name, body) => id ? `<li><button data-who="${id}">${thumb(id)}${body}</button></li>` : `<li><div>${thumb(null, name)}${body}</div></li>`;
  function records() {
    box.innerHTML = `<p class="lead">As of ${AS_OF}. Some of these people are still flying, so the numbers can change.</p><div class="books">${RECORDS.map(g => `<section><h3>${esc(g.h)}</h3><p>${esc(g.s)}</p><ol class="book">${g.r.map(([n, v, note, id]) => row(id, n, `<span class="nm"><b>${esc(n)}</b><span>${esc(note)}</span></span><strong>${esc(v)}</strong>`)).join('')}</ol></section>`).join('')}</div>
      <p class="cred">Checked against NASA, the Canadian Space Agency and Wikipedia’s lists of <a href="https://en.wikipedia.org/wiki/List_of_spaceflight_records">spaceflight</a> and <a href="https://en.wikipedia.org/wiki/List_of_cumulative_spacewalk_records">spacewalk</a> records.</p>`;
    wire(records); done();
  }
  function firsts() {
    box.innerHTML = `<p class="lead">Who went first, and when.</p><ol class="book line">${FIRSTS.map(([d, n, what, id]) => row(id, n, `<span class="nm"><time>${esc(d)}</time><b>${esc(what)}</b><span>${esc(n)}</span></span>`)).join('')}</ol>`;
    wire(firsts); done();
  }
  if (id) person(id, people); else ({ people, records, firsts })[page]();
}
