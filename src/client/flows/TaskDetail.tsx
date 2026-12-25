// Everything about one task: its actions, schedule, cost, what it knows by heart and what happened.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { ByHeartCard } from '../by-heart/ByHeartCard';
import { RunCostCard } from '../costs/RunCostCard';
import { isScheduleKind } from '../schedule/kinds';
import { ScheduleEditor } from '../schedule/ScheduleEditor';
import { HoldOutgoing } from '../signing/HoldOutgoing';
import { TaskActions } from '../TaskActions';
import type { Detail, ListedTask, Settings } from '../../shared/types';

export type Mutate = (
  path: string,
  method: string,
  body?: unknown,
) => Promise<boolean>;

export function TaskDetail({
  task,
  settings,
  mutate,
  onOpenThread,
}: {
  task: ListedTask;
  settings: Settings;
  mutate: Mutate;
  onOpenThread: (id: string) => void;
}) {
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    api<Detail>(`/tasks/${task.id}`)
      .then((next) => {
        if (!current) return;
        setDetail(next);
        setError('');
      })
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [task.id, task.updatedAt]);
  const change = async (path: string, method: string, body: unknown) => {
    setBusy(true);
    const saved = await mutate(`/tasks/${task.id}/${path}`, method, body);
    setBusy(false);
    return saved;
  };
  return (
    <section className="task-detail-card">
      <h3>{task.prompt}</h3>
      <TaskActions
        task={task}
        busy={busy}
        settings={settings}
        onAction={(action) => void change('actions', 'POST', { action })}
        onSchedule={() => setEditing(!editing)}
      />
      {editing && (
        <ScheduleEditor
          task={task}
          onSave={(schedule) => change('schedule', 'PUT', schedule)}
          onClose={() => setEditing(false)}
        />
      )}
      {isScheduleKind(task.kind) && task.kind !== 'check' && (
        <HoldOutgoing
          checked={task.holdOutgoing}
          disabled={busy}
          onChange={(hold) => void change('hold-outgoing', 'PUT', { hold })}
        />
      )}
      {(error || task.error) && (
        <p className="chat-error" role="alert">
          {error || task.error}
        </p>
      )}
      {isScheduleKind(task.kind) && (
        <RunCostCard taskId={task.id} runCount={task.runCount} />
      )}
      {['repeat', 'check'].includes(task.kind) && (
        <ByHeartCard taskId={task.id} runCount={task.runCount} />
      )}
      {detail?.events.slice(-6).map((event) => (
        <p className="muted" key={event.id}>
          {event.text}
        </p>
      ))}
      <footer className="flow-detail-foot">
        {task.threadId && (
          <button type="button" onClick={() => onOpenThread(task.threadId!)}>
            Open its chat
          </button>
        )}
        <small>{detail?.runs.length ?? 0} saved runs</small>
      </footer>
    </section>
  );
}
