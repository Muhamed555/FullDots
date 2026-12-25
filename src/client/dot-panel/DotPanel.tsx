// Everything about the open Dot, beside its chat. What people change often is changed right here and
// saved at once; the rest opens the full form at its section.
import { useEffect, useState, type ReactNode } from 'react';
import {
  Cable,
  ChartNoAxesColumn,
  ChevronRight,
  FolderLock,
  ListChecks,
  LifeBuoy,
  Monitor,
  NotebookPen,
  Palette,
  Pause,
  Play,
  Repeat2,
  Settings2,
  ShieldCheck,
  SquarePen,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { ApprovalMode, Dot, DotSpend, Task } from '../../shared/types';
import { costText, tokenText } from '../../shared/costs';
import { api } from '../api';
import { DotColorPicker } from '../DotColorPicker';
import { DotLookPicker } from '../DotLookPicker';
import { DotNotes } from '../DotNotes';
import { DOT_INSTRUCTIONS_MAX, DotSwitchRow } from '../dot-form';
import { Mascot, dotLook } from '../Mascot';
import { dotStatus } from '../sidebar/Sidebar';
import type { DotLive } from '../sidebar/useDotLive';
import { DotModel, type SaveDot } from './DotModel';
import './dot-panel.css';

const APPROVALS: { value: ApprovalMode; label: string }[] = [
  { value: 'sensitive', label: 'Before sensitive actions' },
  { value: 'writes', label: 'Before every change' },
  { value: 'off', label: 'Never' },
];

/** A text field that saves when the owner leaves it, and takes over what changed elsewhere. */
function useSavedText(saved: string, valid: (text: string) => boolean) {
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const settle = (save: (text: string) => Promise<boolean>) => {
    const next = text.trim();
    if (next === saved) return;
    if (!valid(next)) return setText(saved);
    void save(next).then((ok) => {
      if (!ok) setText(saved);
    });
  };
  return { text, setText, settle };
}

function Row({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="dot-panel-row" onClick={onClick}>
      <Icon size={16} aria-hidden />
      <span>{label}</span>
      {value && <small>{value}</small>}
      <ChevronRight size={14} aria-hidden />
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="dot-panel-group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export function DotPanel({
  dot,
  live,
  tasks,
  defaultModel,
  onSave,
  onClose,
  onNewChat,
  onTogglePause,
  onComputer,
  onEdit,
  onFlows,
  onUsage,
}: {
  dot: Dot;
  live?: DotLive;
  /** The scheduled work in this Dot's chats. */
  tasks: Task[];
  defaultModel: string | null;
  onSave: SaveDot;
  onClose: () => void;
  onNewChat: () => void;
  onTogglePause: () => void;
  onComputer: () => void;
  /** Opens the full form, at one of its sections. */
  onEdit: (section?: string) => void;
  onFlows: () => void;
  onUsage: () => void;
}) {
  const [look, setLook] = useState(false);
  const [notes, setNotes] = useState(false);
  const [spend, setSpend] = useState<DotSpend>();
  const name = useSavedText(dot.name, (text) => text.length > 0);
  const role = useSavedText(dot.instructions, (text) => text.length >= 3);
  const status = dotStatus(dot, live);
  useEffect(() => {
    let active = true;
    api<{ dots: DotSpend[] }>('/usage').then(
      (usage) =>
        active && setSpend(usage.dots.find((item) => item.dotId === dot.id)),
      // The row stays without a number; the Usage page says what is wrong.
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [dot.id]);
  const running = tasks.filter((task) =>
    ['pending', 'running'].includes(task.status),
  ).length;
  const spaces = dot.spaceIds.length;
  return (
    <aside className="result-pane dot-panel" aria-label={`About ${dot.name}`}>
      <div className="pane-header">
        <strong>About {dot.name}</strong>
        <span className="dot-panel-tools">
          <button
            type="button"
            className="icon-button"
            aria-label="All settings of this Dot"
            title="All settings"
            onClick={() => onEdit()}
          >
            <Settings2 size={16} aria-hidden />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Close this panel"
            title="Close"
            onClick={onClose}
          >
            <X size={16} aria-hidden />
          </button>
        </span>
      </div>
      <div className="dot-panel-body">
        <div className="dot-panel-hero">
          <button
            type="button"
            className="dot-panel-face"
            aria-expanded={look}
            aria-label={`Change how ${dot.name} looks`}
            title="Change the look"
            onClick={() => setLook(!look)}
          >
            <Mascot
              identity={dot.id}
              {...dotLook(dot)}
              name={dot.name}
              decorative
              state={dot.paused ? 'paused' : (live?.state ?? 'idle')}
            />
            <span className="dot-panel-brush">
              <Palette size={13} aria-hidden />
            </span>
          </button>
          <input
            className="dot-panel-name"
            aria-label="Name"
            value={name.text}
            maxLength={40}
            onChange={(event) => name.setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing)
                event.currentTarget.blur();
            }}
            onBlur={() => name.settle((text) => onSave({ name: text }))}
          />
          <span className={`dot-panel-state ${status.tone}`}>
            {status.tone === 'idle' ? 'Ready' : status.text}
          </span>
          <div className="dot-panel-quick">
            <button type="button" onClick={onNewChat}>
              <SquarePen size={16} aria-hidden /> New chat
            </button>
            <button type="button" onClick={onComputer}>
              <Monitor size={16} aria-hidden /> Computer
            </button>
            <button type="button" onClick={onTogglePause}>
              {dot.paused ? (
                <Play size={16} aria-hidden />
              ) : (
                <Pause size={16} aria-hidden />
              )}
              {dot.paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>
        {look && (
          <div className="dot-panel-look">
            <DotColorPicker
              value={dot.color ?? null}
              onChange={(color) => void onSave({ color })}
              identity={dot.id}
              name={dot.name}
              species={dot.species ?? null}
              gear={dot.gear ?? 'none'}
            />
            <DotLookPicker
              identity={dot.id}
              color={dot.color ?? null}
              species={dot.species ?? null}
              gear={dot.gear ?? 'none'}
              onSpecies={(species) => void onSave({ species })}
              onGear={(gear) => void onSave({ gear })}
            />
          </div>
        )}
        <Group title="What it does">
          <textarea
            className="dot-panel-role"
            aria-label="Role instructions"
            rows={5}
            maxLength={DOT_INSTRUCTIONS_MAX}
            value={role.text}
            onChange={(event) => role.setText(event.target.value)}
            onBlur={() => role.settle((text) => onSave({ instructions: text }))}
          />
          <p className="dot-panel-hint">
            <span>Saved when you leave the field.</span>
            <span>
              {role.text.length} / {DOT_INSTRUCTIONS_MAX}
            </span>
          </p>
        </Group>
        <Group title="Thinks with">
          {dot.agentEndpoint ? (
            <Row
              icon={Cable}
              label="Your own agent"
              onClick={() => onEdit('agent')}
            />
          ) : (
            <>
              <DotModel dot={dot} defaultLabel={defaultModel} onSave={onSave} />
              <Row
                icon={LifeBuoy}
                label="Backup model"
                value={dot.fallbackModel ?? 'None'}
                onClick={() => onEdit('model')}
              />
            </>
          )}
        </Group>
        <Group title="Knows">
          <Row
            icon={NotebookPen}
            label="Notes about you"
            value={notes ? 'Hide' : 'Show'}
            onClick={() => setNotes(!notes)}
          />
          {notes && (
            <div className="dot-panel-notes">
              <DotNotes dot={dot} />
            </div>
          )}
          <Row
            icon={FolderLock}
            label="Spaces it can open"
            value={String(spaces)}
            onClick={() => onEdit('access')}
          />
          <DotSwitchRow
            title="Use saved memories"
            description="Your preferences go into new turns."
            checked={dot.memoryAllowed}
            onChange={(memoryAllowed) => void onSave({ memoryAllowed })}
          />
          <DotSwitchRow
            title="Search past chats"
            description="It may look up its own earlier chats."
            checked={!!dot.historySearch}
            onChange={(historySearch) => void onSave({ historySearch })}
          />
        </Group>
        <Group title="Can do">
          <DotSwitchRow
            title="Read public web pages"
            description="With the read-only browser."
            checked={dot.researchAllowed}
            onChange={(researchAllowed) => void onSave({ researchAllowed })}
          />
          <Row
            icon={Cable}
            label="Connectors"
            onClick={() => onEdit('connectors')}
          />
          <Row
            icon={Users}
            label="Hands work to"
            onClick={() => onEdit('team')}
          />
          <Row
            icon={Repeat2}
            label="Scheduled work"
            value={running ? `${running} active` : 'None'}
            onClick={onFlows}
          />
          <Row
            icon={ChartNoAxesColumn}
            label="Used this month"
            {...(spend
              ? {
                  value: `${tokenText(spend.month)} tokens${spend.cost.month.amount === null ? '' : `, ${costText(spend.cost.month)}`}`,
                }
              : {})}
            onClick={onUsage}
          />
        </Group>
        <Group title="Asks you first">
          <label className="dot-panel-select">
            <ShieldCheck size={16} aria-hidden />
            <span>When</span>
            <select
              value={dot.approvalMode ?? 'sensitive'}
              onChange={(event) =>
                void onSave({
                  approvalMode: event.target.value as ApprovalMode,
                })
              }
            >
              {APPROVALS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Row
            icon={ListChecks}
            label="Rules"
            onClick={() => onEdit('rules')}
          />
        </Group>
      </div>
    </aside>
  );
}
