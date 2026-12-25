// The top of the form for a new Dot: describe it in a sentence, or start from a ready-made one. Both only
// fill in the form.
import { useState } from 'react';
import { DOT_WISH_MAX } from '../shared/dot-draft';
import { TEAM_TEMPLATES, type TemplateDot } from '../shared/team-templates';
import { api } from './api';
import { isComposingKey } from './composing';

export type DotStartValue = Pick<TemplateDot, 'name' | 'instructions'> &
  Partial<Pick<TemplateDot, 'color' | 'species' | 'gear'>>;

const READY_MADE = TEAM_TEMPLATES.flatMap(({ name, members }) =>
  members.map((dot) => ({ team: name, dot })),
);

export function DotStart({
  onChoose,
}: {
  onChoose: (start: DotStartValue) => void;
}) {
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = !busy && wish.trim().length >= 3;
  const write = async () => {
    setBusy(true);
    setError('');
    try {
      onChoose(await api<DotStartValue>('/dots/draft', 'POST', { wish }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not write it.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="dlg-start" aria-label="Start quickly">
      <label className="dlg-label" htmlFor="dot-wish">
        What should this Dot do for you?
      </label>
      <div className="dlg-start-row">
        <input
          id="dot-wish"
          className="dlg-input"
          value={wish}
          maxLength={DOT_WISH_MAX}
          placeholder="Read my invoices and tell me what is due this week"
          autoComplete="off"
          onChange={(event) => setWish(event.target.value)}
          onKeyDown={(event) => {
            // Enter in this form would create the Dot.
            if (event.key !== 'Enter' || isComposingKey(event)) return;
            event.preventDefault();
            if (ready) void write();
          }}
        />
        <button
          type="button"
          className="dlg-btn"
          disabled={!ready}
          onClick={() => void write()}
        >
          {busy ? 'Writing…' : 'Write the role'}
        </button>
      </div>
      {error && (
        <p className="dlg-error" role="alert">
          {error}
        </p>
      )}
      <label className="dlg-label" htmlFor="dot-ready-made">
        Or start from a ready-made Dot
      </label>
      <select
        id="dot-ready-made"
        className="dlg-input"
        defaultValue=""
        onChange={(event) => {
          const chosen = READY_MADE[Number(event.target.value)];
          if (event.target.value && chosen) onChoose(chosen.dot);
        }}
      >
        <option value="">Choose one…</option>
        {READY_MADE.map(({ dot, team }, index) => (
          <option key={index} value={index}>
            {dot.name}: {dot.role} ({team})
          </option>
        ))}
      </select>
      <p className="dlg-hint">
        This only fills in the form below. Change what you like before you
        create the Dot.
      </p>
    </section>
  );
}
