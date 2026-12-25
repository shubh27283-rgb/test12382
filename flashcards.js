import { getUser, update } from './cloudStore.js';
import { awardOnceXp } from './schema.js';
import { toast } from './toast.js';

const DECK = [
  { id: 'fc-gauss', q: 'State Gauss’s Law in electrostatics.', a: 'Total electric flux through a closed surface equals q_enclosed / ε₀.' },
  { id: 'fc-rate-law', q: 'Write the first-order integrated rate law.', a: 'k = (2.303 / t) · log(a / (a − x)), with half-life t½ = 0.693 / k.' },
  { id: 'fc-deriv-sin', q: 'What is the derivative of sin(x)?', a: 'cos(x).' }
];
let idx = 0, flipped = false;

export function mount(el){
  idx = 0; flipped = false;
  render(el);
}

function render(el){
  const card = DECK[idx];
  const u = getUser();
  const claimed = !!(u && u.antiExploit && Array.isArray(u.antiExploit.xpClaimedCards) && u.antiExploit.xpClaimedCards.includes('flashcard:' + card.id));
  el.innerHTML = `
    <div class="fcard" id="fcBox">
      <div class="hint" style="margin-bottom:8px">${flipped ? 'ANSWER' : 'QUESTION'} · ${idx + 1} / ${DECK.length}${claimed ? ' · XP claimed' : ''}</div>
      <div style="font-size:18px;font-weight:700">${flipped ? card.a : card.q}</div>
      <div class="hint" style="margin-top:14px">${claimed ? 'Tap card to flip (already rewarded)' : 'Tap card to flip (+5 XP once)'}</div>
    </div>
    <div style="display:flex;gap:8px;justify-content:center;margin-top:14px">
      <button class="btn gh sm" id="fcPrev">◀ Prev</button>
      <button class="btn sm" id="fcFlip">Flip</button>
      <button class="btn gh sm" id="fcNext">Next ▶</button>
    </div>`;
  el.querySelector('#fcBox').onclick = flip;
  el.querySelector('#fcFlip').onclick = flip;
  el.querySelector('#fcPrev').onclick = () => { idx = (idx - 1 + DECK.length) % DECK.length; flipped = false; render(el); };
  el.querySelector('#fcNext').onclick = () => { idx = (idx + 1) % DECK.length; flipped = false; render(el); };

  async function flip(){
    flipped = !flipped;
    if(flipped){
      let result = { awarded: 0, reason: 'ALREADY_CLAIMED' };
      await update(user => {
        result = awardOnceXp(user, {
          key: 'flashcard:' + card.id,
          bucket: 'xpClaimedCards',
          amount: 5
        });
        if(result.awarded > 0){
          user.stats.flashcardsReviewedTotal = (user.stats.flashcardsReviewedTotal || 0) + 1;
        }
      });
      if(result.awarded > 0) toast('+5 XP');
      else if(result.reason === 'PAUSED' || result.reason === 'BURST_PAUSED') toast('XP paused briefly (rate limit)');
    }
    render(el);
  }
}

export function unmount(){}
