/* Freebuff tokens, burn and tokenmaxxing renderer */
(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);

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

  function plural(value, singular, many) {
    return Number(value) === 1 ? singular : many;
  }

  function isNumeric(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function isPositive(value) {
    return isNumeric(value) && value > 0;
  }

  function fmtCompact(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '';
    return number.toLocaleString('en-US', { notation: 'compact', minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }

  function fmtAmount(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '';
    return number.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function fmtPercent(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '';
    return `${Math.round(number * 10) / 10}%`;
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function parseISO(iso) {
    const parts = String(iso || '').split('-').map(Number);
    const year = parts[0] || 1970;
    const month = parts[1] || 1;
    const day = parts[2] || 1;
    return new Date(Date.UTC(year, month - 1, day));
  }

  function longDate(date) {
    return `${date.getUTCDate()} ${MONTHS_LONG[date.getUTCMonth()] || ''} ${date.getUTCFullYear()}`;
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
      return await response.json();
    } catch (error) {
      console.warn('data.json could not be loaded. The embedded snapshot is used instead.', error);
      return fallback;
    }
  }

  function tokenDay(entry, key) {
    if (!entry || typeof entry.date !== 'string' || !isNumeric(entry[key])) return null;
    return { label: longDate(parseISO(entry.date)), value: entry[key] };
  }

  function burnDaysFrom(burned) {
    const rows = [];
    (Array.isArray(burned.byDay) ? burned.byDay : []).forEach((entry) => {
      if (!entry || typeof entry.date !== 'string') return;
      if (!isNumeric(entry.used) || !isPositive(entry.limit)) return;
      rows.push({
        label: longDate(parseISO(entry.date)),
        used: entry.used,
        limit: entry.limit,
        pct: (entry.used / entry.limit) * 100
      });
    });
    if (!rows.length && burned.today && isNumeric(burned.today.used) && isPositive(burned.today.limit)) {
      rows.push({
        label: 'Today',
        used: burned.today.used,
        limit: burned.today.limit,
        pct: (burned.today.used / burned.today.limit) * 100
      });
    }
    return rows;
  }

  function statValueNode(kind, value, emptyLabel = 'Not yet') {
    if (kind === 'count' && isNumeric(value)) {
      return create('span', 'stat__value stat__value--compact', fmtCount(value));
    }
    if (kind === 'compact' && isNumeric(value)) {
      const node = create('span', 'stat__value stat__value--compact', fmtCompact(value));
      node.title = fmtCount(value);
      return node;
    }
    if (kind === 'amount' && isNumeric(value)) {
      return create('span', 'stat__value stat__value--compact', fmtAmount(value));
    }
    if (kind === 'percent' && isNumeric(value)) {
      return create('span', 'stat__value stat__value--compact', fmtPercent(value));
    }
    return create('span', 'stat__value stat__value--empty', emptyLabel);
  }

  function renderStatCards(wrap, items) {
    if (!wrap) return;
    wrap.textContent = '';
    items.forEach((item, index) => {
      const card = create('article', 'stat reveal is-visible');
      card.setAttribute('role', 'listitem');
      card.style.setProperty('--delay', `${80 + index * 70}ms`);

      const label = create('span', 'stat__label');
      label.append(document.createTextNode(String(item.label || '') + (item.note ? ' ' : '')));
      if (item.note) label.append(create('span', 'stat__note', item.note));

      card.append(
        create('span', 'stat__index', pad2(index + 1)),
        statValueNode(item.kind, item.value),
        label
      );
      wrap.append(card);
    });
  }

  function initTokens(data) {
    const tokens = data.tokens || {};
    const burned = data.burned || {};
    const today = burned.today && isNumeric(burned.today.used) && isPositive(burned.today.limit)
      ? burned.today
      : null;
    const todayPct = today ? (today.used / today.limit) * 100 : null;
    const recent = tokens.recent && typeof tokens.recent === 'object' ? tokens.recent : {};
    const recentDays = isPositive(recent.days) ? recent.days : null;
    const inputFromRecent = !isNumeric(tokens.input) && isNumeric(recent.input);
    const outputFromRecent = !isNumeric(tokens.output) && isNumeric(recent.output);
    const recentLabel = recentDays ? `, last ${recentDays} days` : '';

    renderStatCards(document.getElementById('tokenStats'), [
      {
        label: 'tokens total',
        value: tokens.total,
        kind: 'compact',
        note: isNumeric(tokens.savedUsd)
          ? `saved $${fmtAmount(tokens.savedUsd)}`
          : (isNumeric(tokens.costUsd) ? `provider cost $${fmtAmount(tokens.costUsd)}` : '')
      },
      {
        label: `input tokens${inputFromRecent ? recentLabel : ''}`,
        value: inputFromRecent ? recent.input : tokens.input,
        kind: 'compact'
      },
      {
        label: `output tokens${outputFromRecent ? recentLabel : ''}`,
        value: outputFromRecent ? recent.output : tokens.output,
        kind: 'compact'
      },
      {
        label: 'freebucks burned today',
        value: today ? today.used : null,
        kind: 'amount',
        note: today ? `${fmtPercent(todayPct)} of limit` : ''
      },
      {
        label: 'freebucks daily limit',
        value: today ? today.limit : null,
        kind: 'amount',
        note: today ? 'resets daily' : ''
      }
    ]);

    const deck = document.getElementById('tokensDeck');
    if (deck) {
      const parts = [];
      if (isNumeric(tokens.total)) parts.push(`${fmtCompact(tokens.total)} tokens moved in total.`);
      if (isNumeric(tokens.savedUsd)) parts.push(`Saved $${fmtAmount(tokens.savedUsd)}.`);
      if (isNumeric(tokens.input) && isNumeric(tokens.output)) {
        parts.push(`${fmtCompact(tokens.input)} input tokens and ${fmtCompact(tokens.output)} output tokens.`);
      }
      const peak = tokenDay(tokens.peakDay, 'tokens');
      if (peak) parts.push(`Peak day: ${peak.label} with ${fmtCompact(peak.value)} tokens.`);
      if (isNumeric(tokens.currentStreak) || isNumeric(tokens.longestStreak)) {
        const streakParts = [];
        if (isNumeric(tokens.currentStreak)) streakParts.push(`current ${fmtCount(tokens.currentStreak)} ${plural(tokens.currentStreak, 'day', 'days')}`);
        if (isNumeric(tokens.longestStreak)) streakParts.push(`longest ${fmtCount(tokens.longestStreak)} ${plural(tokens.longestStreak, 'day', 'days')}`);
        parts.push(`Streak: ${streakParts.join(', ')}.`);
      }
      if (isNumeric(recent.total) || isNumeric(recent.messages) || isNumeric(recent.cacheRead)) {
        const windowLabel = recentDays ? `Last ${fmtCount(recentDays)} days` : 'Recent';
        const bits = [];
        if (isNumeric(recent.total) && isNumeric(recent.messages)) {
          bits.push(`${fmtCompact(recent.total)} tokens across ${fmtCount(recent.messages)} messages`);
        } else if (isNumeric(recent.total)) {
          bits.push(`${fmtCompact(recent.total)} tokens`);
        } else if (isNumeric(recent.messages)) {
          bits.push(`${fmtCount(recent.messages)} messages`);
        }
        if (isNumeric(recent.cacheRead)) bits.push(`${fmtCompact(recent.cacheRead)} read from cache`);
        parts.push(`${windowLabel}: ${bits.join(', ')}.`);
      }
      if (today) parts.push(`Today burned ${fmtAmount(today.used)} of ${fmtAmount(today.limit)} freebucks, ${fmtPercent(todayPct)} of the daily limit.`);
      deck.textContent = parts.join(' ') || tokens.note || burned.note || 'Token and burn figures are not in this snapshot yet.';
    }

    const days = (Array.isArray(tokens.byDay) ? tokens.byDay : [])
      .map((entry) => tokenDay(entry, 'tokens'))
      .filter((day) => day && day.value > 0)
      .sort((a, b) => b.value - a.value);

    const dayList = document.getElementById('tokenDayList');
    const dayEmpty = document.getElementById('tokenDayEmpty');
    const tokenCap = document.getElementById('tokenCap');
    const tokenNote = document.getElementById('tokenNote');
    if (dayList) {
      dayList.textContent = '';
      dayList.hidden = !days.length;
      if (dayEmpty) dayEmpty.hidden = Boolean(days.length);
      if (tokenCap) {
        const daySum = days.reduce((sum, day) => sum + day.value, 0);
        tokenCap.textContent = days.length
          ? `${days.length} ${plural(days.length, 'day', 'days')} / ${fmtCompact(daySum)} tokens shown`
          : 'No days yet';
      }
      if (tokenNote) {
        tokenNote.hidden = !days.length;
        tokenNote.textContent = days.length
          ? `Busiest day first. ${fmtCount(days[0].value)} tokens on ${days[0].label}.`
          : '';
      }
      if (days.length) {
        const maxTokens = Math.max(1, days[0].value);
        days.forEach((day, index) => {
          const row = create('li', 'hbar');
          row.style.setProperty('--i', String(index));
          row.style.setProperty('--w', `${((day.value / maxTokens) * 100).toFixed(2)}%`);
          row.setAttribute('aria-label', `${day.label}: ${fmtCount(day.value)} tokens`);
          const track = create('span', 'hbar__track');
          track.setAttribute('aria-hidden', 'true');
          track.append(create('span', 'hbar__fill'));
          const value = create('span', 'hbar__value', fmtCompact(day.value));
          value.title = `${fmtCount(day.value)} tokens`;
          row.append(
            create('span', 'hbar__rank', pad2(index + 1)),
            create('span', 'hbar__name', day.label),
            track,
            value
          );
          dayList.append(row);
        });
      }
    }

    const percentNode = document.getElementById('burnPercent');
    if (percentNode) {
      percentNode.textContent = today ? fmtPercent(todayPct) : 'Not yet';
      percentNode.classList.toggle('is-empty', !today);
    }
    const burnFill = document.getElementById('burnFill');
    if (burnFill) {
      const clamped = today ? Math.min(100, Math.max(0, todayPct)) : 0;
      burnFill.style.setProperty('--w', `${clamped.toFixed(2)}%`);
    }
    const burnFoot = document.getElementById('burnFoot');
    if (burnFoot) {
      if (today) {
        const left = isNumeric(today.remaining) ? ` / ${fmtAmount(today.remaining)} freebucks left` : '';
        burnFoot.textContent = `${fmtAmount(today.used)} freebucks of ${fmtAmount(today.limit)} freebucks used${left}`;
      } else {
        burnFoot.textContent = burned.note || 'No burn figures yet. Fill burned.today.used and burned.today.limit in freebucks from GET /api/v1/freebuff/session.';
      }
    }

    const burnDays = burnDaysFrom(burned).sort((a, b) => b.pct - a.pct);
    const burnList = document.getElementById('burnDayList');
    const burnEmpty = document.getElementById('burnDayEmpty');
    const burnCap = document.getElementById('burnCap');
    if (burnList) {
      burnList.textContent = '';
      burnList.hidden = !burnDays.length;
      if (burnEmpty) burnEmpty.hidden = Boolean(burnDays.length);
      if (burnCap) {
        burnCap.textContent = burnDays.length
          ? `${burnDays.length} ${plural(burnDays.length, 'day', 'days')} / top ${fmtPercent(burnDays[0].pct)}`
          : 'No days yet';
      }
      if (burnDays.length) {
        const maxPct = Math.max(1, burnDays[0].pct);
        burnDays.forEach((day, index) => {
          const row = create('li', 'burn');
          row.style.setProperty('--i', String(index));
          row.style.setProperty('--w', `${Math.min(100, Math.max(0, (day.pct / maxPct) * 100)).toFixed(2)}%`);
          row.setAttribute('aria-label', `${day.label}: ${fmtPercent(day.pct)} of the daily limit, ${fmtAmount(day.used)} of ${fmtAmount(day.limit)} freebucks`);
          const top = create('div', 'burn__top');
          top.append(create('span', 'burn__name', day.label), create('span', 'burn__value', fmtPercent(day.pct)));
          const track = create('span', 'burn__track');
          track.setAttribute('aria-hidden', 'true');
          track.append(create('span', 'burn__bar'));
          row.append(top, track, create('span', 'burn__note', `${fmtAmount(day.used)} of ${fmtAmount(day.limit)} freebucks`));
          burnList.append(row);
        });
      }
    }
  }

  function initTokenmaxxing(data) {
    const maxing = data.tokenmaxxing || {};
    const tokens = data.tokens || {};
    const burned = data.burned || {};

    const tokenPeak =
      tokenDay(maxing.peakDay, 'tokens') ||
      tokenDay(tokens.peakDay, 'tokens') ||
      (Array.isArray(tokens.byDay) ? tokens.byDay : [])
        .map((entry) => tokenDay(entry, 'tokens'))
        .filter(Boolean)
        .reduce((best, day) => (!best || day.value > best.value ? day : best), null);

    const chatPeak = maxing.mostInChat && typeof maxing.mostInChat.name === 'string' && isNumeric(maxing.mostInChat.tokens)
      ? maxing.mostInChat
      : (tokens.mostInChat && typeof tokens.mostInChat.name === 'string' && isNumeric(tokens.mostInChat.tokens)
        ? tokens.mostInChat
        : null);

    const burnDays = burnDaysFrom(burned);
    let burnedPeak = null;
    if (burned.peak && typeof burned.peak.date === 'string' && isNumeric(burned.peak.used) && isPositive(burned.peak.limit)) {
      burnedPeak = {
        label: longDate(parseISO(burned.peak.date)),
        used: burned.peak.used,
        limit: burned.peak.limit,
        pct: (burned.peak.used / burned.peak.limit) * 100
      };
    } else if (burnDays.length) {
      burnedPeak = burnDays.reduce((best, day) => (!best || day.used > best.used ? day : best), null);
    }

    let closest = null;
    if (maxing.closestToLimit && isNumeric(maxing.closestToLimit.used) && isPositive(maxing.closestToLimit.limit)) {
      const entry = maxing.closestToLimit;
      closest = {
        label: typeof entry.date === 'string' && entry.date ? longDate(parseISO(entry.date)) : 'Latest snapshot',
        used: entry.used,
        limit: entry.limit,
        pct: isNumeric(entry.percent) ? entry.percent : (entry.used / entry.limit) * 100
      };
    } else if (burnDays.length) {
      closest = burnDays.reduce((best, day) => (!best || day.pct > best.pct ? day : best), null);
    }

    const daysAtLimit = isNumeric(maxing.daysAtLimit)
      ? maxing.daysAtLimit
      : (burnDays.length ? burnDays.filter((day) => day.used >= day.limit).length : null);

    renderStatCards(document.getElementById('maxingStats'), [
      {
        label: 'tokens in the peak day',
        value: tokenPeak ? tokenPeak.value : null,
        kind: 'compact',
        note: tokenPeak ? tokenPeak.label : ''
      },
      {
        label: 'tokens in one chat',
        value: chatPeak ? chatPeak.tokens : null,
        kind: 'compact',
        note: chatPeak ? chatPeak.name : ''
      },
      {
        label: 'freebucks in the peak burn day',
        value: burnedPeak ? burnedPeak.used : null,
        kind: 'amount',
        note: burnedPeak ? `${burnedPeak.label} / ${fmtPercent(burnedPeak.pct)}` : ''
      },
      {
        label: 'closest to the limit',
        value: closest ? closest.pct : null,
        kind: 'percent',
        note: closest ? closest.label : ''
      },
      {
        label: 'days at the limit',
        value: daysAtLimit,
        kind: 'count'
      }
    ]);

    const deck = document.getElementById('maxingDeck');
    if (deck) {
      const parts = [];
      if (tokenPeak) parts.push(`The busiest token day was ${tokenPeak.label} with ${fmtCompact(tokenPeak.value)} tokens.`);
      if (closest) parts.push(`Usage came closest to the limit on ${closest.label} at ${fmtPercent(closest.pct)} of the daily allowance.`);
      if (isNumeric(daysAtLimit)) parts.push(`${daysAtLimit} ${plural(daysAtLimit, 'day', 'days')} reached the limit.`);
      if (chatPeak) parts.push(`${chatPeak.name} holds the most tokens in one chat at ${fmtCompact(chatPeak.tokens)}.`);
      deck.textContent = parts.join(' ') || maxing.note || 'No tokenmaxxing figures yet. Fill tokenmaxxing.peakDay, tokenmaxxing.mostInChat, tokenmaxxing.closestToLimit and tokenmaxxing.daysAtLimit.';
    }

    const rows = [
      {
        label: 'Peak token day',
        value: tokenPeak ? `${fmtCompact(tokenPeak.value)} tokens` : '',
        note: tokenPeak ? `${tokenPeak.label} / ${fmtCount(tokenPeak.value)} tokens` : '',
        emptyNote: 'Fill tokens.peakDay or tokenmaxxing.peakDay.'
      },
      {
        label: 'Most tokens in one chat',
        value: chatPeak ? `${fmtCompact(chatPeak.tokens)} tokens` : '',
        note: chatPeak ? chatPeak.name : '',
        emptyNote: 'Fill tokens.mostInChat or tokenmaxxing.mostInChat.'
      },
      {
        label: 'Peak burn day',
        value: burnedPeak ? `${fmtAmount(burnedPeak.used)} freebucks` : '',
        note: burnedPeak ? `${burnedPeak.label} / ${fmtPercent(burnedPeak.pct)} of ${fmtAmount(burnedPeak.limit)} freebucks` : '',
        emptyNote: 'Fill burned.peak or burned.byDay in freebucks.'
      },
      {
        label: 'Closest to the daily limit',
        value: closest ? fmtPercent(closest.pct) : '',
        note: closest ? `${closest.label} / ${fmtAmount(closest.used)} of ${fmtAmount(closest.limit)} freebucks` : '',
        emptyNote: 'Fill tokenmaxxing.closestToLimit or burned.byDay.'
      },
      {
        label: 'Days at the daily limit',
        value: isNumeric(daysAtLimit) ? fmtCount(daysAtLimit) : '',
        note: isNumeric(daysAtLimit) ? `${daysAtLimit} ${plural(daysAtLimit, 'day', 'days')} with burn at or above the limit` : '',
        emptyNote: 'Fill tokenmaxxing.daysAtLimit or burned.byDay.'
      }
    ];

    const list = document.getElementById('maxingList');
    if (!list) return;
    list.textContent = '';
    rows.forEach((row, index) => {
      const item = create('li', 'maxing-row');
      item.style.setProperty('--i', String(index));
      const value = row.value
        ? create('span', 'maxing-row__value', row.value)
        : create('span', 'maxing-row__value is-empty', 'Not yet');
      item.append(
        create('span', 'maxing-row__label', row.label),
        value,
        create('span', 'maxing-row__note', row.note || row.emptyNote)
      );
      list.append(item);
    });
  }

  async function init() {
    const data = await loadData();
    if (!data) return;
    initTokens(data);
    initTokenmaxxing(data);
  }

  init().catch((error) => {
    console.error('Token sections failed to start.', error);
  });
})();
