import { useEffect, useState } from 'react';
import type { ConversationSummary } from '../../shared/types';

const KEY = 'fulldots.chats.seen';

/** What the owner has seen: each chat's last activity when it was open, by the server's clock. */
export interface Seen {
  /** Activity up to here counts as seen, so nothing is unread the first time FullDots opens. */
  since: number;
  chats: Record<string, number>;
}

/** Chats with a reply the owner has not seen. A teammate's chat reports to the one that asked. */
export function unreadChats(
  chats: readonly ConversationSummary[],
  seen: Seen | undefined,
): ReadonlySet<string> {
  return new Set(
    chats
      .filter(
        (chat) =>
          seen &&
          !chat.empty &&
          !chat.handedBy &&
          (chat.updatedAt ?? 0) > (seen.chats[chat.id] ?? seen.since),
      )
      .map((chat) => chat.id),
  );
}

function readSeen(): Seen | undefined {
  try {
    const seen = JSON.parse(localStorage.getItem(KEY) ?? '') as Seen;
    return typeof seen.since === 'number' && seen.chats ? seen : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The unread chats. `openId` is the chat on screen, which is read as it changes.
 * shortcut: kept per browser, move it to the server when a phone should know what a PC has read.
 */
export function useUnread(
  chats: readonly ConversationSummary[] | undefined,
  openId: string | undefined,
): ReadonlySet<string> {
  const [seen, setSeen] = useState(readSeen);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    change();
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  const loaded = !!chats;
  const openAt =
    (visible && chats?.find((chat) => chat.id === openId)?.updatedAt) || 0;
  useEffect(() => {
    if (!chats) return;
    const current = seen ?? {
      since: Math.max(0, ...chats.map((chat) => chat.updatedAt ?? 0)),
      chats: {},
    };
    if (seen && (!openId || !openAt || current.chats[openId] === openAt))
      return;
    const known = new Set(chats.map((chat) => chat.id));
    const next: Seen = {
      since: current.since,
      chats: Object.fromEntries(
        Object.entries({
          ...current.chats,
          ...(openId && openAt ? { [openId]: openAt } : {}),
        }).filter(([id]) => known.has(id)),
      ),
    };
    setSeen(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Without storage the marks last until the page is closed.
    }
    // Only a first load and activity in the open chat change what was seen.
  }, [loaded, openId, openAt]);
  return unreadChats(chats ?? [], seen);
}
