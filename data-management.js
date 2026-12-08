import { callGoogleFunction, updateChecklistField, updateSmartSuiteField, createOffer, reviewOffer, updateDealFields } from './data-updates.js?v=3';

const WON = 'in_progress';
const LOST = 'ready_for_review';
const TYPE_LABELS = { us: 'We quoted', client: 'Client countered', talent: 'Talent asked', agreed: 'Agreed ✅' };
const SYMBOLS = { GBP: '£', USD: '$', EUR: '€' };

let currentConversationId = null;
let currentRecordId = null;
let currentChecklist = null;
let currentDeal = null;
let currentOffers = [];
let showAllOffers = false;
let myName = '';
let currentTalent = [];

const $ = (id) => document.getElementById(id);

function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function money(fee, currency) {
    if (fee === null || fee === undefined || isNaN(fee)) return '';
    const sym = SYMBOLS[currency] || '';
    const n = Number(fee);
    return sym + n.toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

function shortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d)) return '';
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString('en-GB', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' });
}

function todayIso() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function conversationLink(id) {
    return id ? `https://mail.missiveapp.com/#inbox/conversations/${id}` : '';
}

function recordUrl(table, id) {
    return `https://app.smartsuite.com/sg1uylnz/record/${table}/${id}`;
}

// ---------- card state ----------

function resetCard() {
    $('card-title').textContent = 'Loading...';
    $('card-meta').innerHTML = '';
    $('card-status').className = 'pill status open';
    $('card-stage').className = 'pill stage outreach';
    $('card-tasks').innerHTML = '<li>Loading...</li>';
    $('final-section').style.display = 'none';
    $('lost-section').style.display = 'none';
    $('lost-saved').textContent = '';
    currentTalent = [];
    $('offer-summary').innerHTML = '';
    $('offer-timeline').innerHTML = '';
    $('offer-older').style.display = 'none';
    closeForm();
    currentDeal = null;
    currentOffers = [];
    showAllOffers = false;
}

function toggleVisibility(visible) {
    $('data-card').style.display = visible ? 'block' : 'none';
    $('no-records').style.display = visible ? 'none' : 'block';
}

function updateStatusClass(cls) { $('card-status').className = 'pill status ' + cls; }
function updateStageClass(cls) { $('card-stage').className = 'pill stage ' + cls; }

function isWon() { return $('card-status').value === WON; }

async function fetchFromGoogleCloud(conversationId) {
    try {
        const endpoint = '/api/v1/applications/64bea2c89335ca76865eedef/records/list/';
        const result = await callGoogleFunction(endpoint, 'POST', { limit: 2, filter: { missiveId: conversationId } });
        if (conversationId !== currentConversationId) return; // the user moved on
        if (!result.items || result.items.length === 0) {
            toggleVisibility(false);
            return;
        }
        currentRecordId = result.items[0].id;
        currentChecklist = result.items[0].s7ea226547;
        currentDeal = result.items[0];
        currentOffers = Array.isArray(result.offers) ? normaliseOffers(result.offers) : [];
        currentTalent = (result.talent || []).filter((t) => t.title);
        updateCard(result.items[0], result.talent || [], result.offers);
    } catch (error) {
        console.error(error.message);
        toggleVisibility(false);
    }
}

function updateCard(item, talent, offers) {
    $('card-title').textContent = item.title || item.s78ba1a556 || 'No Title';

    const meta = [];
    const names = talent.map((t) => t.title).filter(Boolean);
    if (names.length) {
        meta.push('Talent: ' + talent.filter((t) => t.title).map((t) =>
            `<a href="${recordUrl('64c78e3dbca0f13bc0c74d02', t.id)}" target="_blank">${esc(t.title)}</a>`).join(', '));
    }
    meta.push(`<a href="${esc(item.s3e0bfef87 || recordUrl('64bea2c89335ca76865eedef', item.id))}" target="_blank">Open in SmartSuite ↗</a>`);
    const jobs = Array.isArray(item.s0g5s5uo) ? item.s0g5s5uo : [];
    jobs.slice(0, 3).forEach((jobId, i) => {
        meta.push(`<a href="${recordUrl('64d0fee58639e267234b5c89', jobId)}" target="_blank">Job${jobs.length > 1 ? ' ' + (i + 1) : ''} ↗</a>`);
    });
    $('card-meta').innerHTML = meta.join(' · ');

    const statusEl = $('card-status');
    statusEl.value = item.sb2ebbc694?.value || 'backlog';
    if (statusEl.selectedIndex >= 0) updateStatusClass(statusEl.options[statusEl.selectedIndex].className);

    const stageEl = $('card-stage');
    stageEl.value = item.status?.value || 'adb874ab-d993-4ea5-bcb7-6d8ef8702eac';
    if (stageEl.selectedIndex >= 0) updateStageClass(stageEl.options[stageEl.selectedIndex].className);

    $('lost-reason').value = item.sbcd6be59a || '';
    $('lost-notes').value = item.sfd430b782 || '';
    renderLost();

    renderOffers(offers === null);
    renderTasks(item);
}

function talentName(id) {
    const t = currentTalent.find((x) => x.id === id);
    return t ? t.title : '';
}

function renderLost() {
    $('lost-section').style.display = $('card-status').value === LOST ? 'block' : 'none';
}

async function saveLost() {
    if (!currentRecordId) return;
    const btn = $('lost-save');
    btn.disabled = true;
    $('lost-saved').textContent = 'Saving\u2026';
    try {
        await updateDealFields(currentRecordId, { sbcd6be59a: $('lost-reason').value || null, sfd430b782: $('lost-notes').value.trim() });
        $('lost-saved').textContent = 'Saved \u2713';
    } catch (e) {
        console.error(e);
        $('lost-saved').textContent = 'Couldn\u2019t save';
    } finally {
        btn.disabled = false;
    }
}

// ---------- quotes & offers ----------

function normaliseOffers(list) {
    return (list || []).map((o) => ({
        ...o,
        date: o.date ? String(o.date).slice(0, 10) : null,
        missiveLink: Array.isArray(o.missiveLink) ? (o.missiveLink[0] || '') : (o.missiveLink || ''),
    }));
}

function offerTime(o) {
    return (o.date || '') + '|' + (o.created || '');
}

function renderOffers(loadFailed) {
    const timeline = $('offer-timeline');
    const summary = $('offer-summary');
    const older = $('offer-older');
    const offers = [...currentOffers].sort((a, b) => (offerTime(a) < offerTime(b) ? 1 : -1)); // newest first

    renderFinal(offers);

    if (loadFailed) {
        summary.innerHTML = '';
        timeline.innerHTML = '<li class="empty">Couldn\u2019t load the quote history. Try ♻︎.</li>';
        older.style.display = 'none';
        return;
    }
    if (!offers.length) {
        summary.innerHTML = '';
        timeline.innerHTML = '<li class="empty">No quotes logged yet.</li>';
        older.style.display = 'none';
        return;
    }

    // Summary: first quote vs latest, and number of rounds.
    const withFee = offers.filter((o) => o.fee !== null);
    if (withFee.length) {
        const latest = withFee[0];
        const oldestFirst = [...withFee].reverse();
        const first = oldestFirst.find((o) => o.type === 'us') || oldestFirst[0];
        let delta = '';
        if (first !== latest && first.currency === latest.currency && first.fee && (first.talentId || '') === (latest.talentId || '')) {
            const pct = Math.round(((latest.fee - first.fee) / first.fee) * 100);
            delta = pct === 0 ? 'same as first' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}% vs first`;
        }
        summary.innerHTML =
            `<div class="stat"><div class="k">First quote</div><div class="v">${esc(money(first.fee, first.currency))}</div></div>` +
            `<div class="stat"><div class="k">Latest</div><div class="v">${esc(money(latest.fee, latest.currency))}</div>${delta ? `<div class="d">${delta}</div>` : ''}</div>` +
            `<div class="stat"><div class="k">Rounds</div><div class="v">${offers.length}</div></div>`;
    } else {
        summary.innerHTML = '';
    }

    // Once won, show only the latest round until asked for the rest.
    const collapse = isWon() && !showAllOffers && offers.length > 1;
    const shown = collapse ? offers.slice(0, 1) : offers;
    timeline.innerHTML = shown.map((o) => entryHtml(o, offers)).join('');
    if (collapse) {
        older.textContent = `Show ${offers.length - 1} earlier round${offers.length > 2 ? 's' : ''} ▾`;
        older.style.display = 'block';
    } else {
        older.style.display = 'none';
    }
}

function entryHtml(o, offers) {
    // Change in fee against the previous round with a fee in the same currency.
    const idx = offers.indexOf(o);
    const prev = offers.slice(idx + 1).find((p) => p.fee !== null && p.currency === o.currency && (p.talentId || '') === (o.talentId || ''));
    let chg = '';
    if (o.fee !== null && prev && prev.fee !== o.fee) {
        const d = o.fee - prev.fee;
        chg = `<span class="chg ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${esc(money(Math.abs(d), o.currency))}</span>`;
    }
    const lines = (o.deliverables || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const links = [];
    if (o.missiveLink) links.push(`<a href="${esc(o.missiveLink)}" target="_blank">View email ↗</a>`);
    links.push(`<a href="${recordUrl('6b15e5b1b2aa5340a2fed274', o.id)}" target="_blank">Edit</a>`);
    const type = TYPE_LABELS[o.type] ? o.type : 'us';
    const suggested = o.review === 'suggested';
    const tName = o.talentId ? talentName(o.talentId) : '';
    const tag = tName && currentTalent.length > 1 ? `<span class="talent-tag">${esc(tName)}</span>` : '';
    const review = suggested ? `<div class="review">Suggested by Claude <button class="ok" data-review="confirmed" data-id="${esc(o.id)}">\u2713 Confirm</button><button data-review="dismissed" data-id="${esc(o.id)}">\u2715 Dismiss</button></div>` : '';
    return `<li class="entry ${type}${suggested ? ' suggested' : ''}">
        <div class="top"><span class="who">${TYPE_LABELS[type]}${tag}</span><span class="date">${esc(shortDate(o.date || o.created))}</span></div>
        ${o.fee !== null ? `<div class="fee">${esc(money(o.fee, o.currency))} ${chg}</div>` : ''}
        ${lines.length ? `<ul class="dl">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
        ${o.terms ? `<div class="terms">${esc(o.terms)}</div>` : ''}
        ${o.note ? `<div class="note">${esc(o.note)}</div>` : ''}
        <div class="links">${links.join('')}${o.loggedBy ? `<span class="by">${esc(o.loggedBy)}</span>` : ''}</div>
        ${review}
    </li>`;
}

function renderFinal(offersNewestFirst) {
    const section = $('final-section');
    if (!isWon() || !currentDeal) {
        section.style.display = 'none';
        return;
    }
    const agreedAll = offersNewestFirst.filter((o) => o.type === 'agreed');
    const keys = [...new Set(agreedAll.map((o) => o.talentId || ''))];
    let html = '';
    if (keys.length > 1) {
        keys.forEach((k) => {
            const a = agreedAll.find((o) => (o.talentId || '') === k);
            const pool = offersNewestFirst.slice(offersNewestFirst.indexOf(a)).filter((o) => (o.talentId || '') === k);
            const dl = pool.find((o) => o.deliverables);
            const fee = pool.find((o) => o.fee !== null);
            html += `<div class="final-talent"><div class="fee">${esc(talentName(k) || 'Package')} \u00b7 ${fee ? esc(money(fee.fee, fee.currency)) : ''}</div>`;
            const lines = ((dl && dl.deliverables) || '').split('\n').map((l) => l.trim()).filter(Boolean);
            if (lines.length) html += `<ul class="dl">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
            html += '</div>';
        });
        $('final-box').innerHTML = html;
        section.style.display = 'block';
        return;
    }
    const agreed = agreedAll[0];
    if (agreed) {
        // An "Agreed" row may carry only the fee; take deliverables and terms from the last round that had them.
        const fromIdx = offersNewestFirst.indexOf(agreed);
        const withDl = offersNewestFirst.slice(fromIdx).find((o) => o.deliverables);
        const withTerms = offersNewestFirst.slice(fromIdx).find((o) => o.terms);
        const withFee = offersNewestFirst.slice(fromIdx).find((o) => o.fee !== null);
        const lines = ((withDl && withDl.deliverables) || '').split('\n').map((l) => l.trim()).filter(Boolean);
        html += `<div class="fee">${withFee ? esc(money(withFee.fee, withFee.currency)) : ''} <span class="sub">· agreed ${esc(shortDate(agreed.date || agreed.created))}</span></div>`;
        if (lines.length) html += `<ul class="dl">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
        if (withTerms) html += `<div class="terms">${esc(withTerms.terms)}</div>`;
    } else if (currentDeal.sb331e5b68) {
        html += `<pre>${esc(currentDeal.sb331e5b68)}</pre>`;
    } else {
        html += '<div class="empty">Nothing agreed logged yet. Use “+ Log offer” → Agreed.</div>';
    }
    $('final-box').innerHTML = html;
    section.style.display = 'block';
}

// ---------- log offer form ----------

function openForm() {
    const offers = [...currentOffers].sort((a, b) => (offerTime(a) < offerTime(b) ? 1 : -1));
    const last = offers[0];
    const lastDl = offers.find((o) => o.deliverables);
    const lastTerms = offers.find((o) => o.terms);
    $('of-type').value = last ? (last.type === 'us' ? 'client' : 'us') : 'us';
    $('of-date').value = todayIso();
    $('of-fee').value = '';
    $('of-currency').value = (last && last.currency) || 'GBP';
    $('of-deliverables').value = (lastDl && lastDl.deliverables) || '';
    $('of-terms').value = (lastTerms && lastTerms.terms) || '';
    $('of-note').value = '';
    $('of-error').textContent = '';
    const sel = $('of-talent');
    sel.innerHTML = '<option value="">All talent / package</option>' + currentTalent.map((t) => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');
    sel.value = currentTalent.length === 1 ? currentTalent[0].id : ((last && last.talentId) || '');
    $('of-talent-row').style.display = currentTalent.length > 1 ? 'block' : 'none';
    $('offer-form').classList.add('open');
    $('of-fee').focus();
}

function closeForm() {
    $('offer-form').classList.remove('open');
}

async function saveOffer(event) {
    event.preventDefault();
    if (!currentRecordId) return;
    let feeText = $('of-fee').value.replace(/[^0-9.]/g, '');
    const type = $('of-type').value;
    if (!feeText && type === 'agreed') {
        // "Agreed" with no fee means the latest offer was accepted as it stands.
        const latest = [...currentOffers].sort((a, b) => (offerTime(a) < offerTime(b) ? 1 : -1)).find((o) => o.fee !== null);
        if (latest) {
            feeText = String(latest.fee);
            $('of-currency').value = latest.currency;
        }
    }
    if (!feeText && type !== 'agreed') {
        $('of-error').textContent = 'Add the fee for this round.';
        $('of-fee').focus();
        return;
    }
    const save = $('of-save');
    save.disabled = true;
    save.textContent = 'Saving…';
    $('of-error').textContent = '';
    try {
        const offers = await createOffer({
            dealId: currentRecordId,
            talentId: $('of-talent').value,
            type,
            fee: feeText ? Number(feeText) : null,
            currency: $('of-currency').value,
            date: $('of-date').value,
            deliverables: $('of-deliverables').value,
            terms: $('of-terms').value,
            note: $('of-note').value,
            missiveLink: conversationLink(currentConversationId),
            loggedBy: myName,
        });
        currentOffers = normaliseOffers(offers);
        closeForm();
        renderOffers(false);
    } catch (error) {
        console.error(error);
        $('of-error').textContent = 'Couldn\u2019t save. Check your connection and try again.';
    } finally {
        save.disabled = false;
        save.textContent = 'Save';
    }
}

// ---------- deal tasks ----------

function renderTasks(item) {
    const tasksElement = $('card-tasks');
    tasksElement.innerHTML = '';
    const items = item.s7ea226547?.items || [];
    if (!items.length) {
        tasksElement.innerHTML = '<li class="empty">No tasks.</li>';
        return;
    }
    items.forEach((task) => {
        const li = document.createElement('li');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = task.completed;
        checkbox.dataset.taskId = task.id;
        checkbox.addEventListener('change', async (event) => {
            const taskId = event.target.dataset.taskId;
            const done = event.target.checked;
            const previous = JSON.parse(JSON.stringify(currentChecklist));
            const now = new Date().toISOString();
            currentChecklist.items = currentChecklist.items.map((t) =>
                t.id === taskId ? { ...t, completed: done, completed_at: done ? now : null } : t);
            currentChecklist.completed_items = currentChecklist.items.filter((t) => t.completed).length;
            try {
                await updateChecklistField(currentChecklist, currentRecordId);
            } catch (error) {
                console.error('Failed to update task: ', error);
                currentChecklist = previous;
                event.target.checked = !done;
            }
        });
        const span = document.createElement('span');
        span.innerHTML = task.content?.preview || '';
        li.appendChild(checkbox);
        li.appendChild(span);
        tasksElement.appendChild(li);
    });
}

// ---------- wiring ----------

async function loadMyName() {
    try {
        if (typeof Missive === 'undefined' || !Missive.fetchUsers) return;
        const users = await Missive.fetchUsers();
        const me = (users || []).find((u) => u.me);
        if (me) myName = me.first_name || me.display_name || me.email || '';
    } catch (e) {
        console.warn('Could not read the Missive user', e);
    }
}

document.addEventListener('DOMContentLoaded', function () {
    if (typeof Missive !== 'undefined') {
        loadMyName();
        Missive.on('change:conversations', (ids) => {
            Missive.fetchConversations(ids).then((conversations) => {
                if (conversations.length !== 1) {
                    currentConversationId = null;
                    resetCard();
                    toggleVisibility(false);
                    return;
                }
                const conversationId = conversations[0].id;
                if (currentConversationId === conversationId) return;
                currentConversationId = conversationId;
                resetCard();
                toggleVisibility(true);
                fetchFromGoogleCloud(conversationId);
            });
        });
    }

    $('card-status').addEventListener('change', (event) => {
        const previous = currentDeal?.sb2ebbc694?.value;
        updateStatusClass(event.target.options[event.target.selectedIndex].className);
        renderOffers(false);
        renderLost();
        updateSmartSuiteField(currentRecordId, 'sb2ebbc694', event.target.value)
            .then(() => { if (currentDeal) currentDeal.sb2ebbc694 = { value: event.target.value }; })
            .catch(() => {
                if (previous) {
                    event.target.value = previous;
                    updateStatusClass(event.target.options[event.target.selectedIndex].className);
                    renderOffers(false);
                    renderLost();
                }
                alertInline('Couldn\u2019t change the status. Try again.');
            });
    });

    $('card-stage').addEventListener('change', (event) => {
        const previous = currentDeal?.status?.value;
        updateStageClass(event.target.options[event.target.selectedIndex].className);
        updateSmartSuiteField(currentRecordId, 'status', event.target.value)
            .then(() => { if (currentDeal) currentDeal.status = { value: event.target.value }; })
            .catch(() => {
                if (previous) {
                    event.target.value = previous;
                    updateStageClass(event.target.options[event.target.selectedIndex].className);
                }
                alertInline('Couldn\u2019t change the stage. Try again.');
            });
    });

    $('refresh-button').addEventListener('click', () => {
        if (!currentConversationId) return;
        resetCard();
        toggleVisibility(true);
        fetchFromGoogleCloud(currentConversationId);
    });

    $('log-offer-button').addEventListener('click', () => {
        if ($('offer-form').classList.contains('open')) closeForm(); else openForm();
    });
    $('of-cancel').addEventListener('click', closeForm);
    $('offer-form').addEventListener('submit', saveOffer);
    $('offer-older').addEventListener('click', () => { showAllOffers = true; renderOffers(false); });
    $('lost-save').addEventListener('click', saveLost);
    $('offer-timeline').addEventListener('click', async (event) => {
        const btn = event.target.closest('button[data-review]');
        if (!btn || !currentRecordId) return;
        const box = btn.parentElement;
        box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        try {
            currentOffers = normaliseOffers(await reviewOffer(currentRecordId, btn.dataset.id, btn.dataset.review));
            renderOffers(false);
        } catch (e) {
            console.error(e);
            box.querySelectorAll('button').forEach((b) => { b.disabled = false; });
            box.insertAdjacentHTML('beforeend', '<span class="form-error">Couldn\u2019t save</span>');
        }
    });
});

function alertInline(message) {
    $('card-meta').insertAdjacentHTML('beforeend', `<div class="form-error">${esc(message)}</div>`);
}

export { resetCard, toggleVisibility, updateStatusClass, updateStageClass, fetchFromGoogleCloud, updateCard };
