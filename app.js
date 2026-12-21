/* Freebuff by the numbers: data renderer and interactions */
(() => {
  'use strict';

  document.documentElement.classList.add('js');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const SMALL_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
    'seventeen', 'eighteen', 'nineteen', 'twenty'
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'
  ];

  function pad2(value) {
    return String(Math.max(0, Math.round(Number(value) || 0))).padStart(2, '0');
  }

  function fmtCount(value, pad = 0) {
    const number = Math.max(0, Math.round(Number(value) || 0));
    if (pad) return String(number).padStart(pad, '0');
    return number.toLocaleString('en-US');
  }

  function word(value, upper = false) {
    const number = Math.round(Number(value) || 0);
    const text = number >= 0 && number < SMALL_WORDS.length ? SMALL_WORDS[number] : fmtCount(number);
    return upper ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  function plural(value, singular, many) {
    return Number(value) === 1 ? singular : many;
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setText(id, text) {
    const node = document.getElementById(id);
    if (node) node.textContent = text === undefined || text === null ? '' : String(text);
  }

  function parseISO(iso) {
    const parts = String(iso || '').split('-').map(Number);
    const year = parts[0] || 1970;
    const month = parts[1] || 1;
    const day = parts[2] || 1;
    return new Date(Date.UTC(year, month - 1, day));
  }

  function shortMonth(date) {
    return MONTHS_SHORT[date.getUTCMonth()] || '';
  }

  function longMonth(date) {
    return MONTHS_LONG[date.getUTCMonth()] || '';
  }

  function longDate(date) {
    return `${date.getUTCDate()} ${longMonth(date)} ${date.getUTCFullYear()}`;
  }

  function glanceValue(data, id, fallback) {
    const item = (data.glance || []).find((entry) => entry.id === id);
    const value = item ? Number(item.value) : NaN;
    return Number.isFinite(value) ? value : fallback;
  }

  function makeCount(target, className = '', pad = 0) {
    const value = Number(target) || 0;
    const node = create('span', ('count ' + className).trim());
    node.dataset.count = String(value);
    if (pad) node.dataset.pad = String(pad);
    node.textContent = fmtCount(reduceMotion.matches ? value : 0, pad);
    return node;
  }

  function resetCount(node, target, pad = 0) {
    if (!node) return;
    const value = Number(target) || 0;
    node.dataset.count = String(value);
    node.dataset.counted = '';
    if (pad) node.dataset.pad = String(pad);
    node.textContent = fmtCount(reduceMotion.matches ? value : 0, pad);
  }

  function readFallback() {
    const node = document.getElementById('data-fallback');
    if (!node) return null;
    try {
      return JSON.parse(node.textContent);
    } catch (error) {
      console.error('The embedded snapshot could not be parsed.', error);
      return null;
    }
  }

  async function loadData() {
    const fallback = readFallback();
    if (window.location.protocol === 'file:') return fallback;

    try {
      const response = await fetch('data.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`data.json returned ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.warn('data.json could not be loaded. The embedded snapshot is used instead.', error);
      return fallback;
    }
  }

  function initMeta(data) {
    const meta = data.meta || {};
    const date = parseISO(meta.date);
    const year = meta.date ? String(date.getUTCFullYear()) : '';
    const heroDate = document.getElementById('heroDate');
    if (heroDate) {
      heroDate.textContent = meta.dateLabel || '';
      if (meta.date) heroDate.dateTime = meta.date;
    }
    setText('heroTime', meta.snapshotTime ? `Taken at ${meta.snapshotTime}` : '');
    setText('heroNote', meta.heroNote || '');
    setText('topbarMeta', [meta.owner || 'Sarang', year].filter(Boolean).join(' / '));
    setText('indexFootDate', meta.dateLabel || '');
    setText('footDate', meta.dateLabel || '');
    setText('glanceSide', meta.snapshotTime ? `Snapshot / ${meta.snapshotTime}` : 'Snapshot');
    setText('watchSide', meta.snapshotTime ? `Snapshot / ${meta.snapshotTime}` : 'Snapshot');
    setText('rulesStampDate', meta.dateShort || '');
    if (meta.title || meta.dateLabel) {
      document.title = [meta.title || 'Freebuff by the numbers', meta.dateLabel].filter(Boolean).join(' / ');
    }
  }

  function initGlance(data) {
    const wrap = document.getElementById('glanceStats');
    if (!wrap) return;
    wrap.textContent = '';

    (data.glance || []).forEach((item, index) => {
      const card = create('article', 'stat reveal');
      card.setAttribute('role', 'listitem');
      card.style.setProperty('--delay', `${80 + index * 70}ms`);
      if (item.id === 'running') card.classList.add('stat--running');

      const value = makeCount(item.value, 'stat__value');
      const label = create('span', 'stat__label');
      if (item.id === 'running') {
        const dot = create('i', 'stat__live');
        dot.setAttribute('aria-hidden', 'true');
        label.append(dot);
      }
      label.append(document.createTextNode(String(item.label || '') + (item.note ? ' ' : '')));
      if (item.note) label.append(create('span', 'stat__note', item.note));

      card.append(create('span', 'stat__index', pad2(index + 1)), value, label);
      wrap.append(card);
    });
  }

  function initProjects(data) {
    const projects = Array.isArray(data.projects) ? data.projects : [];
    const list = document.getElementById('projectChart');
    if (!list) return;

    const shownChats = projects.reduce((sum, project) => sum + (Number(project.chats) || 0), 0);
    const projectTotal = glanceValue(data, 'projects', projects.length);
    const chatTotal = glanceValue(data, 'chats', shownChats);
    const restProjects = Math.max(0, projectTotal - projects.length);
    const restChats = Math.max(0, chatTotal - shownChats);

    const deck = document.getElementById('projectsDeck');
    if (deck) {
      const first = `${word(projects.length, true)} ${plural(projects.length, 'project', 'projects')} ${plural(projects.length, 'holds', 'hold')} ${fmtCount(shownChats)} of tonight's ${fmtCount(chatTotal)} chats.`;
      const rest = restProjects > 0
        ? ` The rest of the work sits in ${word(restProjects)} quieter ${plural(restProjects, 'project', 'projects')}.`
        : '';
      deck.textContent = first + rest;
    }

    const cap = document.getElementById('projectCap');
    if (cap) cap.textContent = `${projects.length} ${plural(projects.length, 'project', 'projects')} / ${fmtCount(shownChats)} chats shown`;

    const note = document.getElementById('projectNote');
    if (note) {
      note.textContent = restProjects > 0
        ? `The rows above hold ${fmtCount(shownChats)} of ${fmtCount(chatTotal)} chats. The other ${restProjects} ${plural(restProjects, 'project', 'projects')} ${plural(restProjects, 'holds', 'hold')} ${fmtCount(restChats)} ${plural(restChats, 'chat', 'chats')} between them.`
        : `The rows above account for all ${fmtCount(chatTotal)} chats.`;
    }

    const lead = projects.reduce((best, project) => (
      !best || (Number(project.chats) || 0) > (Number(best.chats) || 0) ? project : best
    ), null);
    if (lead) {
      setText('projectLeadName', lead.name);
      resetCount(document.getElementById('projectLeadCount'), lead.chats);
    }

    const maxChats = Math.max(1, ...projects.map((project) => Number(project.chats) || 0));
    list.textContent = '';
    projects.forEach((project, index) => {
      const chats = Number(project.chats) || 0;
      const row = create('li', 'hbar');
      row.style.setProperty('--i', String(index));
      row.style.setProperty('--w', `${((chats / maxChats) * 100).toFixed(2)}%`);
      row.setAttribute('aria-label', `${project.name}: ${chats} ${plural(chats, 'chat', 'chats')}`);

      const track = create('span', 'hbar__track');
      track.setAttribute('aria-hidden', 'true');
      track.append(create('span', 'hbar__fill'));

      row.append(
        create('span', 'hbar__rank', pad2(index + 1)),
        create('span', 'hbar__name', project.name),
        track,
        makeCount(chats, 'hbar__value')
      );
      list.append(row);
    });
  }

  function initActivity(data) {
    const days = Array.isArray(data.activityByDay) ? data.activityByDay : [];
    const bars = document.getElementById('activityBars');
    const dates = document.getElementById('activityDates');
    const axis = document.getElementById('activityAxis');
    const scale = document.getElementById('activityScale');
    if (!bars || !dates || !axis || !scale || !days.length) return;

    const counts = days.map((day) => Number(day.chats) || 0);
    const maxCount = Math.max(1, ...counts);
    const niceMax = Math.max(5, Math.ceil(maxCount / 5) * 5);
    const totalChats = glanceValue(data, 'chats', counts.reduce((sum, count) => sum + count, 0));
    const first = parseISO(days[0].date);
    const last = parseISO(days[days.length - 1].date);
    const todayCount = counts[counts.length - 1];

    bars.style.setProperty('--n', String(days.length));
    dates.style.setProperty('--n', String(days.length));

    axis.textContent = '';
    scale.textContent = '';
    for (let value = 0; value <= niceMax; value += 5) {
      const position = `${((value / niceMax) * 100).toFixed(3)}%`;
      const label = create('span', '', value);
      label.style.setProperty('--p', position);
      axis.append(label);

      const line = create('i', 'vchart__gridline' + (value === 0 ? ' is-base' : ''));
      line.style.setProperty('--p', position);
      scale.append(line);
    }

    bars.textContent = '';
    dates.textContent = '';
    days.forEach((day, index) => {
      const count = Number(day.chats) || 0;
      const date = parseISO(day.date);
      const isToday = index === days.length - 1;

      const barRow = create('li', 'vbar');
      barRow.style.setProperty('--i', String(index));
      barRow.style.setProperty('--h', `${((count / niceMax) * 100).toFixed(3)}%`);
      barRow.setAttribute('aria-label', `${longDate(date)}: ${count} ${plural(count, 'chat', 'chats')}`);

      const bar = create('div', 'vbar__bar' + (isToday ? ' is-today' : ''));
      bar.setAttribute('aria-hidden', 'true');
      bar.append(makeCount(count, 'vbar__value'));
      barRow.append(bar);
      bars.append(barRow);

      const dateRow = create('li');
      const time = create('time');
      time.dateTime = day.date || '';
      time.append(create('b', '', pad2(date.getUTCDate())), create('span', '', shortMonth(date)));
      dateRow.append(time);
      dates.append(dateRow);
    });

    const rangeStart = `${first.getUTCDate()} ${longMonth(first)}${first.getUTCFullYear() !== last.getUTCFullYear() ? ` ${first.getUTCFullYear()}` : ''}`;
    const deck = document.getElementById('activityDeck');
    if (deck) {
      deck.textContent = `${word(days.length, true)} ${plural(days.length, 'day', 'days')} with activity, from ${rangeStart} to ${longDate(last)}. Today alone holds ${fmtCount(todayCount)} of the ${fmtCount(totalChats)} chats.`;
    }

    setText('activitySide', `${pad2(first.getUTCDate())} ${shortMonth(first)} to ${pad2(last.getUTCDate())} ${shortMonth(last)} ${last.getUTCFullYear()}`);
    setText('activityCap', `${days.length} active ${plural(days.length, 'day', 'days')} / ${fmtCount(counts.reduce((sum, count) => sum + count, 0))} chats`);
    setText('activityNote', `Quiet days are left out. ${fmtCount(todayCount)} of ${fmtCount(totalChats)} chats happened today, ${last.getUTCDate()} ${longMonth(last)}.`);
  }
  function upperFirst(text) {
    const value = String(text || '');
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function buildTally(container, total) {
    if (!container) return;
    container.textContent = '';
    const count = Math.max(0, Math.round(Number(total) || 0));
    let step = 0;
    let remaining = count;

    while (remaining > 0) {
      const size = Math.min(5, remaining);
      const set = create('span', 'tally__set');
      set.setAttribute('aria-hidden', 'true');
      for (let mark = 0; mark < size; mark += 1) {
        const line = create('i', 'tally__mark');
        line.style.setProperty('--n', String(step));
        step += 1;
        set.append(line);
      }
      if (size === 5) {
        const slash = create('i', 'tally__slash');
        slash.style.setProperty('--n', String(step));
        slash.setAttribute('aria-hidden', 'true');
        step += 1;
        set.append(slash);
      }
      container.append(set);
      remaining -= size;
    }
  }

  function initCrews(data) {
    const sub = data.subagents || {};
    const crews = Array.isArray(sub.crews) ? sub.crews : [];

    resetCount(document.getElementById('crewTotal'), sub.orderedToday);
    setText('floorLabel', sub.floorLabel || 'Crews ordered, a floor');
    setText('floorNote', sub.floorNote || 'Exact per-chat counts are not public.');
    setText('crewTotalLine', sub.totalLabel || '');

    const explain = document.getElementById('crewExplain');
    if (explain) explain.textContent = [sub.pastDaysNote, sub.floorNote].filter(Boolean).join(' ');

    buildTally(document.getElementById('crewTally'), sub.orderedToday);

    const tbody = document.getElementById('crewRows');
    if (!tbody) return;
    tbody.textContent = '';

    crews.forEach((crew) => {
      const raw = crew.count;
      const isNumber = typeof raw === 'number' && Number.isFinite(raw);
      const stopped = crew.state === 'stopped' || (isNumber && raw === 0 && /stopped/i.test(String(crew.note || '')));
      const row = create('tr', stopped ? 'is-stopped' : '');

      const name = create('th', '', crew.name || '');
      name.scope = 'row';

      const count = create('td', 'crew-table__count');
      if (isNumber) {
        if (raw === 0) count.classList.add('is-zero');
        count.append(makeCount(raw));
      } else {
        count.classList.add('is-text');
        count.textContent = raw === undefined || raw === null ? '' : String(raw);
      }

      row.append(name, count, create('td', 'crew-table__note', crew.note || ''));
      tbody.append(row);
    });
  }

  function initWatch(data) {
    const watchers = data.watchers || {};
    const items = Array.isArray(watchers.items) ? watchers.items : [];
    const watcherSum = items.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
    const declaredTotal = Number(watchers.total);
    const watcherTotal = Number.isFinite(declaredTotal) ? declaredTotal : watcherSum;

    resetCount(document.getElementById('watcherTotal'), watcherTotal);

    const watcherList = document.getElementById('watcherList');
    if (watcherList) {
      watcherList.textContent = '';
      items.forEach((item) => {
        const count = Math.max(0, Number(item.count) || 0);
        const row = create('li', 'watcher');
        const pips = create('span', 'watcher__pips');
        pips.setAttribute('aria-hidden', 'true');
        for (let index = 0; index < Math.min(10, count); index += 1) pips.append(create('i'));
        row.append(
          create('span', 'watcher__name', item.name || ''),
          pips,
          makeCount(count, 'watcher__count', 2)
        );
        watcherList.append(row);
      });
    }

    const sources = data.alerts && Array.isArray(data.alerts.sources) ? data.alerts.sources : [];
    const alertTotal = sources.reduce((sum, source) => sum + (Number(source.count) || 0), 0);
    resetCount(document.getElementById('alertTotal'), alertTotal);

    const top = sources.reduce((best, source) => (
      !best || (Number(source.count) || 0) > (Number(best.count) || 0) ? source : best
    ), null);
    const zero = sources.find((source) => Number(source.count) === 0);

    const deck = document.getElementById('watchDeck');
    if (deck) {
      deck.textContent = `${word(items.length, true)} ${plural(items.length, 'kind', 'kinds')} of watcher, ${fmtCount(watcherTotal)} on in total. ${word(sources.length, true)} alert ${plural(sources.length, 'source', 'sources')} fired ${fmtCount(alertTotal)} alerts.`;
    }

    const brief = document.getElementById('alertBrief');
    if (brief) {
      const parts = [];
      if (top && (Number(top.count) || 0) > 0) parts.push(`${upperFirst(top.name)} carries ${fmtCount(top.count)} of them.`);
      if (zero) parts.push(`${upperFirst(zero.name)} fired none.`);
      brief.textContent = parts.join(' ') || 'No alerts fired in this snapshot.';
    }

    const alertList = document.getElementById('alertList');
    if (!alertList) return;
    alertList.textContent = '';
    const maxAlerts = Math.max(1, ...sources.map((source) => Number(source.count) || 0));

    sources.forEach((source, index) => {
      const count = Math.max(0, Number(source.count) || 0);
      const row = create('li', 'alert' + (count === 0 ? ' is-zero' : ''));
      row.style.setProperty('--i', String(index));
      row.style.setProperty('--w', `${((count / maxAlerts) * 100).toFixed(2)}%`);
      row.setAttribute('aria-label', `${upperFirst(source.name)}: ${fmtCount(count)} ${plural(count, 'alert', 'alerts')}`);

      const head = create('div', 'alert__top');
      const countNode = makeCount(count, 'alert__count');
      countNode.setAttribute('aria-hidden', 'true');
      head.append(create('span', 'alert__source', source.name || ''), countNode);

      const track = create('span', 'alert__track');
      track.setAttribute('aria-hidden', 'true');
      track.append(create('span', 'alert__bar'));

      row.append(head, track);
      alertList.append(row);
    });
  }

  function initArtifacts(data) {
    const art = data.artifacts || {};
    const documents = Math.max(0, Number(art.documents) || 0);
    const recapCards = Math.max(0, Number(art.dailyRecapCards) || 0);
    const otherDocuments = Math.max(0, documents - recapCards);
    const days = Array.isArray(art.recapsByDay) ? art.recapsByDay : [];

    resetCount(document.getElementById('docTotal'), documents);
    resetCount(document.getElementById('recapTotalBig'), recapCards);
    setText('recapOfDocs', `of the ${fmtCount(documents)} documents`);
    setText('legendRecap', fmtCount(recapCards));
    setText('legendOther', fmtCount(otherDocuments));

    const deck = document.getElementById('artifactsDeck');
    if (deck) {
      deck.textContent = `${fmtCount(documents)} documents kept. ${fmtCount(recapCards)} of them are daily recap cards, gathered across ${word(days.length)} ${plural(days.length, 'evening', 'evenings')}.`;
    }

    const grid = document.getElementById('docGrid');
    if (grid) {
      grid.textContent = '';
      for (let index = 0; index < documents; index += 1) {
        const cell = create('i', 'doc' + (index < recapCards ? ' is-recap' : ''));
        cell.style.setProperty('--i', String(index));
        grid.append(cell);
      }
    }

    const recapSum = days.reduce((sum, day) => sum + (Number(day.count) || 0), 0);
    setText('recapsMeta', `${days.length} ${plural(days.length, 'day', 'days')} / ${fmtCount(recapSum)} cards`);
    resetCount(document.getElementById('recapTotalFoot'), recapSum);

    const list = document.getElementById('recapList');
    if (!list) return;
    list.textContent = '';

    days.forEach((day, index) => {
      const count = Math.max(0, Number(day.count) || 0);
      const date = parseISO(day.date);
      const item = create('li', 'recap-day');
      item.style.setProperty('--i', String(index));

      const pips = create('span', 'recap-day__pips');
      pips.setAttribute('aria-hidden', 'true');
      for (let pip = 0; pip < count; pip += 1) pips.append(create('i'));

      const time = create('time', 'recap-day__date');
      time.dateTime = day.date || '';
      time.append(create('b', '', String(date.getUTCDate())), create('span', '', shortMonth(date)));

      item.append(makeCount(count, 'recap-day__count'), pips, time);
      list.append(item);
    });
  }

  function initRules(data) {
    const rules = Array.isArray(data.rules) ? data.rules : [];
    resetCount(document.getElementById('rulesCount'), rules.length);
    setText('rulesDeck', `${rules.length} standing instructions behind every session. They travel with the work, from the first brief to the last check.`);

    const list = document.getElementById('rulesList');
    if (!list) return;
    list.textContent = '';

    rules.forEach((rule, index) => {
      const item = create('li', 'rule reveal');
      item.style.setProperty('--i', String(index));
      item.style.setProperty('--delay', `${60 + index * 45}ms`);

      const text = create('p', 'rule__text');
      const full = String(rule.text || '');
      const highlight = String(rule.em || '');
      const at = highlight ? full.indexOf(highlight) : -1;
      if (at >= 0) {
        text.append(
          document.createTextNode(full.slice(0, at)),
          create('em', '', highlight),
          document.createTextNode(full.slice(at + highlight.length))
        );
      } else {
        text.textContent = full;
      }

      const mark = create('span', 'rule__mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

      item.append(create('span', 'rule__num', pad2(index + 1)), text, mark);
      list.append(item);
    });
  }

  function runCount(node) {
    if (node.dataset.counted === 'done') return;
    node.dataset.counted = 'done';

    const target = Math.max(0, Math.round(Number(node.dataset.count) || 0));
    const pad = Number(node.dataset.pad || 0);
    if (reduceMotion.matches || target === 0) {
      node.textContent = fmtCount(target, pad);
      return;
    }

    const duration = target > 100 ? 1800 : target > 20 ? 1300 : 950;
    const start = performance.now();
    const ease = (value) => 1 - Math.pow(1 - value, 3);

    const tick = (now) => {
      if (reduceMotion.matches) {
        node.textContent = fmtCount(target, pad);
        return;
      }
      const progress = Math.min(1, (now - start) / duration);
      node.textContent = fmtCount(Math.round(target * ease(progress)), pad);
      if (progress < 1) requestAnimationFrame(tick);
      else node.textContent = fmtCount(target, pad);
    };
    requestAnimationFrame(tick);
  }

  function initCounters() {
    const nodes = $$('[data-count]');
    const finish = (node) => {
      node.textContent = fmtCount(node.dataset.count, Number(node.dataset.pad || 0));
    };

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach(finish);
      return;
    }

    const visibleNodes = nodes.filter((node) => {
      if (node.getClientRects().length) return true;
      finish(node);
      return false;
    });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        runCount(entry.target);
      });
    }, { threshold: 0.38, rootMargin: '0px 0px -6% 0px' });

    visibleNodes.forEach((node) => observer.observe(node));
  }

  function initReveals() {
    const nodes = $$('.reveal');
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });

    nodes.forEach((node) => observer.observe(node));
  }

  function initCharts() {
    const nodes = $$('[data-chart]');
    const draw = (node) => node.classList.add('is-drawn');

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach(draw);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        draw(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });

    nodes.forEach((node) => observer.observe(node));
  }
  function initCanvas() {
    const canvas = document.getElementById('atmosphere');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const TILE = 140;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let grain = null;
    let rafId = 0;
    let running = false;
    let lastDraw = 0;

    function buildGrain() {
      const tile = document.createElement('canvas');
      tile.width = TILE;
      tile.height = TILE;
      const tileContext = tile.getContext('2d');
      if (!tileContext) return;
      const image = tileContext.createImageData(TILE, TILE);
      const data = image.data;
      for (let index = 0; index < data.length; index += 4) {
        const bright = Math.random() > 0.46;
        const alpha = Math.random() < 0.52 ? 0 : Math.floor(Math.random() * 44);
        data[index] = bright ? 244 : 8;
        data[index + 1] = bright ? 232 : 7;
        data[index + 2] = bright ? 212 : 6;
        data[index + 3] = alpha;
      }
      tileContext.putImageData(image, 0, 0);
      grain = ctx.createPattern(tile, 'repeat');
    }

    function draw(now, fresh = false) {
      if (!grain) buildGrain();
      ctx.clearRect(0, 0, width, height);
      const still = reduceMotion.matches;

      stars.forEach((star) => {
        const x = still ? star.x : (star.x + now * star.speed) % width;
        const alpha = still ? star.alpha : star.alpha * (0.58 + 0.42 * Math.sin(now * star.twinkle + star.phase));
        ctx.beginPath();
        ctx.arc(x, star.y, star.r, 0, Math.PI * 2);
        ctx.fillStyle = star.warm
          ? `rgba(255, 130, 80, ${alpha.toFixed(3)})`
          : `rgba(240, 230, 212, ${alpha.toFixed(3)})`;
        ctx.fill();
      });

      if (grain) {
        const offsetX = still || fresh ? 0 : Math.floor(Math.random() * TILE);
        const offsetY = still || fresh ? 0 : Math.floor(Math.random() * TILE);
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.translate(-offsetX, -offsetY);
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, width + TILE, height + TILE);
        ctx.restore();
      }
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round(Math.min(120, Math.max(36, (width * height) / 15000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.35 + Math.random() * 0.95,
        alpha: 0.14 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        speed: 0.00025 + Math.random() * 0.00055,
        twinkle: 0.0009 + Math.random() * 0.0013,
        warm: Math.random() > 0.72
      }));
      draw(performance.now(), true);
    }

    function frame(now) {
      if (!running) return;
      if (!document.hidden && now - lastDraw > 95) {
        lastDraw = now;
        draw(now);
      }
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      running = true;
      lastDraw = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    resize();
    if (!reduceMotion.matches) start();

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        if (reduceMotion.matches) {
          stop();
          draw(performance.now());
        }
      }, 140);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else if (!reduceMotion.matches) start();
    });

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', () => {
        if (reduceMotion.matches) {
          stop();
          draw(performance.now());
        } else {
          start();
        }
      });
    }
  }

  function initMenu() {
    const toggle = document.getElementById('indexToggle');
    const panel = document.getElementById('indexPanel');
    const label = document.getElementById('indexToggleLabel');
    const main = document.getElementById('main');
    if (!toggle || !panel) return;

    let open = false;
    let closeTimer = 0;

    function setOpen(next, moveFocus = false) {
      clearTimeout(closeTimer);
      open = next;
      toggle.setAttribute('aria-expanded', String(open));
      if (label) label.textContent = open ? 'Close' : 'Index';
      document.body.classList.toggle('menu-open', open);

      if (open) {
        panel.hidden = false;
        if (main) main.inert = true;
        requestAnimationFrame(() => {
          if (!open) return;
          panel.classList.add('is-open');
          if (moveFocus) {
            const first = panel.querySelector('a[href]');
            if (first) first.focus({ preventScroll: true });
          }
        });
      } else {
        panel.classList.remove('is-open');
        if (main) main.inert = false;
        closeTimer = setTimeout(() => {
          if (!open) panel.hidden = true;
        }, reduceMotion.matches ? 0 : 280);
        if (document.activeElement && panel.contains(document.activeElement)) {
          toggle.focus({ preventScroll: true });
        }
      }
    }

    toggle.addEventListener('click', () => setOpen(!open, !open));

    panel.addEventListener('click', (event) => {
      const link = event.target.closest && event.target.closest('a[href]');
      if (link) setOpen(false);
    });

    const brand = document.querySelector('.brand');
    if (brand) brand.addEventListener('click', () => { if (open) setOpen(false); });

    document.addEventListener('keydown', (event) => {
      if (!open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        toggle.focus({ preventScroll: true });
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [toggle, ...panel.querySelectorAll('a[href], button:not([disabled])')]
        .filter((node) => node.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function initProgress() {
    const sections = $$('[data-chapter]');
    const rail = document.querySelector('.progress-rail');
    const railFill = document.getElementById('railFill');
    const railTrack = document.getElementById('railTrack');
    const railChapter = document.getElementById('railChapter');
    const topFill = document.getElementById('progressTopFill');
    const topbar = document.getElementById('topbar');
    if (!sections.length) return;
    const steps = Math.max(1, sections.length - 1);

    if (railTrack && railFill) {
      sections.forEach((section, index) => {
        const tick = create('span', 'rail__tick');
        tick.dataset.step = String(index);
        tick.style.bottom = `${((index / steps) * 100).toFixed(3)}%`;
        railTrack.insertBefore(tick, railFill);
      });
    }

    let ticking = false;
    let lastStep = -1;

    function update() {
      ticking = false;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.min(maxScroll, Math.max(0, window.scrollY || window.pageYOffset || 0));
      const progress = Math.min(1, Math.max(0, y / maxScroll));

      if (railFill) railFill.style.transform = `scaleY(${progress.toFixed(4)})`;
      if (topFill) topFill.style.transform = `scaleX(${progress.toFixed(4)})`;
      if (topbar) topbar.classList.toggle('is-scrolled', y > 24);

      const focusLine = y + window.innerHeight * 0.38;
      let current = 0;
      sections.forEach((section, index) => {
        const top = section.getBoundingClientRect().top + y;
        if (focusLine >= top) current = index;
      });
      if (progress >= 0.995) current = sections.length - 1;

      if (current !== lastStep) {
        lastStep = current;
        if (railChapter) railChapter.textContent = pad2(current);
        if (rail) rail.classList.toggle('is-paper', Boolean(sections[current] && sections[current].id === 'rules'));
        $$('.rail__tick').forEach((tick) => {
          tick.classList.toggle('is-active', Number(tick.dataset.step) === current);
        });
      }
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    update();
  }

  async function init() {
    const data = await loadData();
    if (!data) {
      document.documentElement.classList.remove('js');
      return;
    }

    initMeta(data);
    initGlance(data);
    initProjects(data);
    initActivity(data);
    initCrews(data);
    initWatch(data);
    initArtifacts(data);
    initRules(data);
    initReveals();
    initCharts();
    initCounters();
    initCanvas();
    initMenu();
    initProgress();

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', () => {
        if (!reduceMotion.matches) return;
        $$('.reveal').forEach((node) => node.classList.add('is-visible'));
        $$('[data-chart]').forEach((node) => node.classList.add('is-drawn'));
        $$('[data-count]').forEach((node) => {
          node.textContent = fmtCount(node.dataset.count, Number(node.dataset.pad || 0));
        });
      });
    }
  }

  init().catch((error) => {
    console.error('Ledger failed to start.', error);
    document.documentElement.classList.remove('js');
  });
})();
