'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const pressed = (button, on) => button.setAttribute('aria-pressed', String(on));
const icon = (button, name) => button.querySelector('use').setAttribute('href', '#i-' + name);
const dialog = $('dialog');
const menu = $('#menu');
function toggleMenu(open) {
  $('#links').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  icon(menu, open ? 'close' : 'menu');
}
menu.onclick = () => toggleMenu(!$('#links').classList.contains('open'));
$('#links').onclick = () => toggleMenu(false);
document.addEventListener('keydown', event => {
  if (dialog.open) return;
  if (event.key === 'Escape' && $('#links').classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !event.target.matches('input,select,textarea')) {
    event.preventDefault();
    search.focus();
  }
});

const motion = $('#motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const lights = $('.lights');
function pause(stop) {
  lights.classList.toggle('paused', stop);
  icon(motion, stop ? 'play' : 'pause');
  motion.setAttribute('aria-label', (stop ? 'Play' : 'Pause') + ' scene animation');
  updateScene();
}
for (let i = 0; i < 21; i++) {
  const mote = document.createElement('i');
  mote.style.left = (6 + i * 17 % 88) + '%';
  mote.style.top = (78 + i * 7 % 21) + '%';
  mote.style.animationDelay = -i * .71 + 's';
  lights.append(mote);
}
// The poster and page controls are available before the optional scene.
const connection = navigator.connection;
const conserve = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
const hero = $('.hero');
let visible = false;
let scheduled = false;
let started = false;
function updateScene() {
  const resting = !visible || document.hidden || dialog.open;
  hero.classList.toggle('resting', resting);
  if (resting || started || scheduled || lights.classList.contains('paused')) return;
  scheduled = true;
  const load = () => {
    scheduled = false;
    if (hero.classList.contains('resting') || lights.classList.contains('paused')) return;
    started = true;
    import('./parallax.js').catch(() => { /* Keep the poster and fireflies. */ });
  };
  if (window.requestIdleCallback) requestIdleCallback(load, {timeout: 1000});
  else requestAnimationFrame(load);
}
pause(reduced.matches || conserve);
reduced.addEventListener('change', () => pause(reduced.matches || conserve));
motion.onclick = () => pause(!lights.classList.contains('paused'));
window.addEventListener('load', () => {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateScene();
  }).observe($('.scene'));
  new MutationObserver(updateScene).observe(dialog, {attributes:true, attributeFilter:['open']});
  document.addEventListener('visibilitychange', updateScene);
}, {once:true});

const search = $('input');
const categories = all('.filters button');
const cards = all('article');
const more = $('#more');
let expanded = false;
function filter() {
  const category = $('.filters [aria-pressed=true]').textContent;
  const words = search.value.toLowerCase().trim().split(/\s+/);
  const limit = category === 'All skills' && !words[0];
  let count = 0;
  cards.forEach(card => {
    const text = [card.textContent, card.id, card.dataset.prompt].join(' ').toLowerCase();
    const found = (category === 'All skills' || category === card.dataset.category) &&
      words.every(word => text.includes(word));
    if (found) count++;
    card.hidden = !found || (limit && !expanded && count > 6);
  });
  $('#results').textContent = cards.filter(card => !card.hidden).length + ' skills shown';
  $('#empty').hidden = count > 0;
  more.hidden = !limit;
  more.setAttribute('aria-expanded', String(expanded));
  more.firstChild.textContent = expanded ? 'Show fewer ' : 'Show all ' + cards.length + ' skills ';
  icon(more, expanded ? 'back' : 'plus');
}
categories.forEach(button => button.onclick = () => {
  categories.forEach(other => pressed(other, other === button));
  expanded = false;
  filter();
});
$('#empty button').onclick = () => {
  search.value = '';
  categories[0].click();
  search.focus();
};
more.onclick = () => {
  expanded = !expanded;
  filter();
  if (expanded) cards[6].querySelector('a').focus();
  else $('#library').scrollIntoView();
};
search.oninput = filter;

const pick = $('#pick');
const skill = id => $('#skill-' + id);
let agent = 'codex';
let selected = 'audit';
function promptFor(id) {
  return (agent === 'codex' ? '$' : '/') + 'gamedev-craft-' + id + ' ' + skill(id).dataset.prompt;
}
function update() {
  const every = pick.value === 'all';
  const folder = every ? 'all' : 'gamedev-craft-' + pick.value;
  all('[data-agent]').forEach(button => pressed(button, agent === button.dataset.agent));
  $('#cmd').textContent = 'python tools/install.py --agent ' + agent + ' --project "../my-game" ' + folder;
  $('#source').textContent = every ? 'all ' + cards.length + ' folders' : folder;
  $('#source').href = 'https://github.com/ndragun92/gamedev-craft/tree/main/skills' + (every ? '' : '/' + folder);
  $('#what').textContent = every ? 'each skill folder' : 'the folder';
  $('#dest').textContent = agent === 'codex' ? '.agents/skills/' : '.claude/skills/';
  $('#client').textContent = agent === 'codex' ? 'Codex' : 'Claude Code';
  $('#prompt').textContent = promptFor(every ? 'audit' : pick.value);
  $('#example').textContent = promptFor(selected);
}
all('[data-agent]').forEach(button => button.onclick = () => {
  agent = button.dataset.agent;
  update();
});
pick.onchange = update;
function show(id) {
  selected = id;
  $('#manual').hidden = id !== 'director';
  const card = skill(id);
  $('#badge').replaceChildren(card.querySelector('.pixel').cloneNode(true));
  $('#name').textContent = card.querySelector('h3').textContent;
  $('#desc').textContent = card.querySelector('p').textContent;
  $('#file').href = card.querySelector('a').href;
  update();
  dialog.showModal();
}
all('.skill').forEach(link => {
  link.setAttribute('aria-haspopup','dialog');
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(link.parentNode.id.slice(6));
  };
});
$('#teamSkill').onclick = event => { event.preventDefault(); show('director'); };
$('#choose').onclick = () => {
  pick.value = selected;
  update();
  dialog.close();
  pick.focus({preventScroll:true});
};
$('#close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
};

all('.code button').forEach(button => {
  const label = button.getAttribute('aria-label');
  const status = document.createElement('span');
  status.className = 'sr';
  status.setAttribute('role','status');
  button.after(status);
  let timer;
  button.onclick = async () => {
    const code = button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(code.textContent);
      icon(button, 'check');
      status.textContent = 'Copied';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(code);
      status.textContent = 'Text selected. Copy using your device controls.';
    }
    button.setAttribute('aria-label',status.textContent);
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.setAttribute('aria-label', label);
      status.textContent = '';
      icon(button, 'copy');
    }, 2000);
  };
});

const checks = all('.book li');
let current = 0;
function turn(delta) {
  current = (current + checks.length + delta) % checks.length;
  checks.forEach((item, index) => item.hidden = index !== current);
  $('#page').textContent = 'Check ' + String(current + 1).padStart(2, '0') + ' / ' + checks.length;
  const id = checks[current].dataset.skill;
  $('#related').textContent = 'Explore skill · ' + skill(id).querySelector('h3').textContent + ' →';
  $('#related').onclick = () => show(id);
}
$('#prev').onclick = () => turn(-1);
$('#next').onclick = () => turn(1);
turn(0);
update();
filter();
document.documentElement.classList.add('js');
all('.enhanced').forEach(element => element.classList.remove('enhanced'));

// Cache only the public count and its timestamp. The link still works offline.
async function updateStars() {
  const key = 'gamedev-craft:stars';
  const link = $('.git');
  const label = link.getAttribute('aria-label');
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  function showCount(count) {
    const short = new Intl.NumberFormat('en', {notation: 'compact', maximumFractionDigits: 1});
    $('#stars').textContent = short.format(count);
    link.classList.add('counted');
    link.title = link.ariaLabel = label + ' · ' + count.toLocaleString('en') +
      (count === 1 ? ' star' : ' stars');
  }
  try {
    const cached = JSON.parse(localStorage.getItem(key));
    if (valid(cached?.count) && valid(cached.time)) {
      const age = Date.now() - cached.time;
      if (age >= 0 && age < 3600000) {
        showCount(cached.count);
        return;
      }
    }
  } catch { /* Storage may be disabled. */ }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch('https://api.github.com/repos/ndragun92/gamedev-craft', {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      signal: controller.signal, priority: 'low'
    });
    if (!response.ok) return;
    const {stargazers_count: count} = await response.json();
    if (!valid(count)) return;
    showCount(count);
    localStorage.setItem(key, JSON.stringify({count, time: Date.now()}));
  } catch { /* The star count is optional. */ }
  finally { clearTimeout(timeout); }
}
window.addEventListener('load', updateStars, {once:true});
