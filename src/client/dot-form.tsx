// Parts of the Dot form that the panel beside a chat uses too.
export { DOT_INSTRUCTIONS_MAX } from '../shared/dot-draft';

export function DotSwitchRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="dlg-switch-row">
      <span className="dlg-switch-text">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="dlg-sr"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="dlg-switch-track" aria-hidden="true" />
    </label>
  );
}
