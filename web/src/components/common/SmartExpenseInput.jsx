import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, Loader2 } from 'lucide-react';
import { parseExpenseTextApi } from '../../services/api';

// Browser speech-to-text (free, no key). Chrome, Edge and Safari have it;
// Firefox doesn't, so the mic button is hidden there and typing still works.
const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

/**
 * Say or type an expense in plain words; the API extracts the fields and
 * onParsed(result) fills the form. Nothing is saved until the user submits.
 */
export default function SmartExpenseInput({ groupId = null, onParsed, placeholder }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { kind: 'ok'|'warn'|'error', message }
  const recognitionRef = useRef(null);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const parse = async (value) => {
    const sentence = value.trim();
    if (!sentence || busy) return;

    setBusy(true);
    setStatus(null);
    try {
      const result = await parseExpenseTextApi(sentence, groupId);
      const filled = onParsed(result);
      if (!filled) {
        setStatus({ kind: 'warn', message: "Couldn't find an amount or description. Try rephrasing." });
      } else if (result.source === 'ai') {
        setStatus({ kind: 'ok', message: 'Filled by AI. Check the details, then save.' });
      } else {
        setStatus({ kind: 'ok', message: 'Filled by the basic parser. Check the details, then save.' });
      }
    } catch (err) {
      setStatus({ kind: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN'; // understands Indian English and most Hinglish
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalText = '';
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(' ');
      setText(transcript);
      if (event.results[event.results.length - 1].isFinal) finalText = transcript;
    };
    recognition.onerror = (event) => {
      const messages = {
        'not-allowed': 'Microphone permission was denied.',
        'no-speech': "Didn't hear anything. Try again.",
        network: 'Speech recognition needs an internet connection.',
      };
      setStatus({ kind: 'error', message: messages[event.error] || `Voice input failed (${event.error}).` });
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      if (finalText) parse(finalText);
    };

    recognitionRef.current = recognition;
    setStatus(null);
    setListening(true);
    recognition.start();
  };

  const colors = { ok: 'var(--success)', warn: 'var(--warning, #d97706)', error: 'var(--danger)' };

  return (
    <div
      style={{
        border: '1px dashed var(--primary)',
        borderRadius: 'var(--radius-md)',
        padding: '10px',
        marginBottom: '12px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          fontWeight: 700,
          color: 'var(--primary)',
          marginBottom: '8px',
        }}
      >
        <Sparkles size={14} /> Quick add: say it or type it
      </div>

      <div style={{ display: 'flex', gap: '6px' }}>
        <input
          type="text"
          className="form-input"
          aria-label="Describe the expense"
          placeholder={placeholder || 'e.g. Spent 450 on pizza at Dominos yesterday'}
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              parse(text);
            }
          }}
          style={{ flex: 1 }}
        />
        {SpeechRecognition && (
          <button
            type="button"
            className={`btn ${listening ? 'btn-primary' : 'btn-secondary'}`}
            onClick={toggleListening}
            disabled={busy}
            title={listening ? 'Stop listening' : 'Speak'}
            aria-label={listening ? 'Stop listening' : 'Speak'}
            style={{ padding: '0 12px' }}
          >
            {listening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => parse(text)}
          disabled={busy || !text.trim()}
          style={{ padding: '0 12px' }}
        >
          {busy ? <Loader2 size={16} className="spin" /> : 'Fill'}
        </button>
      </div>

      {listening && (
        <div style={{ fontSize: '12px', marginTop: '6px', color: 'var(--text-muted)' }}>Listening… speak now</div>
      )}
      {status && (
        <div role="status" style={{ fontSize: '12px', marginTop: '6px', color: colors[status.kind] }}>
          {status.message}
        </div>
      )}
    </div>
  );
}
