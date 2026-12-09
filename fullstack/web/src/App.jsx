import { useState } from 'react';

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
  const [status, setStatus] = useState(null); // {type: 'sending'|'done'|'error', ...}
  const [results, setResults] = useState([]);

  async function sendAll() {
    const people = parsePeople(text);
    if (people.length < 3) {
      setStatus({ type: 'error', message: 'Please enter at least 3 people, one per line: Name - WhatsApp number' });
      return;
    }
    const missing = people.filter((p) => !p.phone);
    if (missing.length) {
      setStatus({ type: 'error', message: 'Missing WhatsApp number for: ' + missing.map((p) => p.name).join(', ') });
      return;
    }
    setStatus({ type: 'sending', message: 'Doing the secret draw and sending to everyone...' });
    setResults([]);
    try {
      const res = await fetch(`${API_BASE}/api/send-cards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ people }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server error ${res.status}`);
      setResults(data.results || []);
      setStatus({
        type: 'done',
        message: `Delivered ${data.delivered} of ${data.total} cards. The draw stayed secret - nobody can see who got whom.`,
      });
    } catch (e) {
      setStatus({ type: 'error', message: e.message });
    }
  }

  return (
    <div className="wrap">
      <h1>&#127876; Christmas Friend</h1>
      <div className="sub">Secret Santa scratch cards, sent to everyone on WhatsApp with one tap</div>
      <label htmlFor="names">Type one person per line with their WhatsApp number (minimum 3 people):</label>
      <textarea
        id="names"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'e.g.\nAnita - 9876543210\nRahul - 9876543211\nPriya - 9876543212\nKumar - 9876543213'}
      />
      <button className="main" onClick={sendAll} disabled={status?.type === 'sending'}>
        {status?.type === 'sending' ? 'Sending...' : 'Send cards to everyone on WhatsApp'}
      </button>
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
      <div className="foot">The draw happens on the server in secret - nobody gets their own name, and every name appears in exactly one card. Each person scratches their card once; after it is revealed, the card becomes invalid.</div>
    </div>
  );
}
