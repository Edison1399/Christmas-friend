import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE || '';

function parsePeople(text) {
  const people = [];
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(.*?)[\s,\-\u2013]*(\+?\d[\d\s]{8,15}\d)\s*$/);
    if (m) {
      let digits = m[2].replace(/\D/g, '');
      if (digits.length === 10) digits = '91' + digits;
      people.push({ name: m[1].trim(), phone: digits });
    } else {
      people.push({ name: line, phone: null });
    }
  }
  return people;
}

export default function App() {
  const [text, setText] = useState('');
  const [apiMode, setApiMode] = useState(false); // true only if the server has WhatsApp Business API credentials
  const [status, setStatus] = useState(null);
  const [results, setResults] = useState([]);
  const [cards, setCards] = useState([]);
  const [step, setStep] = useState(0);

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((d) => setApiMode(Boolean(d.whatsappConfigured)))
      .catch(() => setApiMode(false));
  }, []);

  function validPeople() {
    const people = parsePeople(text);
    if (people.length < 3) {
      setStatus({ type: 'error', message: 'Please enter at least 3 people, one per line: Name - WhatsApp number' });
      return null;
    }
    return people;
  }

  async function sendAll() {
    const people = validPeople();
    if (!people) return;
    const missing = people.filter((p) => !p.phone);
    if (missing.length) {
      setStatus({ type: 'error', message: 'Missing WhatsApp number for: ' + missing.map((p) => p.name).join(', ') });
      return;
    }
    setStatus({ type: 'sending', message: 'Doing the secret draw and sending to everyone...' });
    setResults([]); setCards([]);
    try {
      const res = await fetch(`${API_BASE}/api/send-cards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ people }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server error ${res.status}`);
      setResults(data.results || []);
      setStatus({ type: 'done', message: `Delivered ${data.delivered} of ${data.total} cards. The draw stayed secret.` });
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  async function makeDraw() {
    const people = validPeople();
    if (!people) return;
    setStatus({ type: 'sending', message: 'Doing the secret draw on the server...' });
    setResults([]); setCards([]); setStep(0);
    try {
      const res = await fetch(`${API_BASE}/api/draws`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ people }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server error ${res.status}`);
      setCards(data.cards || []);
      setStatus({ type: 'done', message: 'Your cards are ready - send them one by one with the button below. The draw is mixed in secret and nobody gets their own name.' });
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  const current = cards[step];

  return (
    <div className="wrap">
      <h1>&#127876; Christmas Friend</h1>
      <div className="sub">Secret Santa scratch cards on WhatsApp - free</div>
      <label htmlFor="names">Type one person per line with their WhatsApp number (minimum 3 people):</label>
      <textarea
        id="names"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'e.g.\nAnita - 9876543210\nRahul - 9876543211\nPriya - 9876543212\nKumar - 9876543213'}
      />
      {apiMode ? (
        <button className="main" onClick={sendAll} disabled={status?.type === 'sending'}>
          {status?.type === 'sending' ? 'Sending...' : 'Send cards to everyone on WhatsApp'}
        </button>
      ) : (
        <button className="main" onClick={makeDraw} disabled={status?.type === 'sending'}>
          {status?.type === 'sending' ? 'Working...' : 'Make my scratch cards'}
        </button>
      )}
      {status && <div className={`status ${status.type}`}>{status.message}</div>}

      {results.length > 0 && (
        <div className="results">
          {results.map((r, i) => (
            <div key={i} className="row">
              <span>{r.to}</span>
              <span className={r.delivered ? 'ok' : 'fail'}>{r.delivered ? 'Delivered \u2713' : `Failed: ${r.error || 'unknown'}`}</span>
            </div>
          ))}
        </div>
      )}

      {cards.length > 0 && step < cards.length && current && (
        <div className="results">
          <div className="progress">Sending {step + 1} of {cards.length}</div>
          {current.waLink ? (
            <a className="bigsend" href={current.waLink} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => setStep(step + 1), 600)}>
              Send to {current.to} on WhatsApp
            </a>
          ) : (
            <>
              <div className="progress">{current.to} has no WhatsApp number - copy their card link instead:</div>
              <button className="bigcopy" onClick={() => {
                const go = () => setStep(step + 1);
                if (navigator.clipboard?.writeText) navigator.clipboard.writeText(current.cardUrl).then(go, go);
                else go();
              }}>Copy link for {current.to}</button>
            </>
          )}
        </div>
      )}
      {cards.length > 0 && step >= cards.length && (
        <div className="alldone">&#127876; All cards sent! Everyone has their Christmas Friend card.</div>
      )}

      <div className="foot">The draw happens on the server in secret - nobody gets their own name, and every name appears in exactly one card. Each person scratches their card once; after it is revealed, the card becomes invalid.</div>
    </div>
  );
}
