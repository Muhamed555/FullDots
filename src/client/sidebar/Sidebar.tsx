import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  Blocks,
  BookOpen,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  Inbox,
  Info,
  LayoutGrid,
  LibraryBig,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Settings2,
  SquarePen,
  UserPlus,
  Users,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Dot, WorkspaceState } from '../../shared/types';
import { Mascot, dotLook } from '../Mascot';
import { ThreadList } from '../ThreadList';
import type { ExportAction } from '../conversation-export';
import type { Dialog } from '../WorkspaceDialog';
import { chatRecency, chatWhen, latestChat } from './chat-groups';
import { MOBILE_QUERY, useMediaQuery, useStoredFlag } from './hooks';
import { RowMenu } from './RowMenu';
import type { DotLive } from './useDotLive';
import '../sidebar.css';
import { BrandMark } from '../DotCharacter';
import type { NavView, PageName } from '../app-hash';
import { ColumnSlot, columnOf, type ColumnView } from '../pages/Page';
import { COMPUTER_STEP_LABELS } from '../../shared/step-label';
import { shortcutLabel } from '../palette/palette-model';
import { roleLine } from '../room/mentions';
import { TeamRows, type SidebarTeams } from '../teams/TeamsSection';

const COLUMNS: ColumnView[] = [
  'tasks',
  'library',
  'usage',
  'store',
  'settings',
];

const NONE: ReadonlySet<string> = new Set();

/** One icon on the rail. */
interface Place {
  view: 'chat' | PageName;
  label: string;
  /** What a screen reader says, when it is more than the label. */
  name?: string;
  icon: LucideIcon;
  badge?: number;
  badgeLabel?: string;
  /** Amber, like everything else that waits for the owner. */
  badgeNeeds?: boolean;
}

export interface SidebarProps {
  workspace: WorkspaceState;
  dot: Dot;
  view: NavView;
  selectedThread?: string;
  taskCount: number;
  memoryCount: number;
  /** What needs the owner: pending approvals, waiting handoffs and open questions. */
  approvalCount?: number;
  configured: boolean;
  /** Only the rail of places, no Dots. Ignored on phones, which use the drawer. */
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Phone drawer. */
  mobileOpen: boolean;
  onDismissMobile: () => void;
  onHome: () => void;
  onNewChat: (dot?: Dot) => void;
  onChooseDot: (dot: Dot) => void;
  /** Pauses or resumes one Dot. */
  onTogglePause?: (dot: Dot) => void;
  onSelectThread: (id: string) => void;
  onRenameThread: (id: string, title: string) => Promise<boolean>;
  onDeleteThreads: (ids: string[]) => Promise<boolean>;
  /** Writes one conversation to a file the owner keeps, or copies it. Resolves to whether it worked. */
  onExportThread: (id: string, action: ExportAction) => Promise<boolean>;
  onView: (view: 'chat' | PageName) => void;
  /** Where the pages put their own column; nothing keeps the chats there. */
  onSlot?: (view: ColumnView, element: HTMLElement | null) => void;
  onDialog: (dialog: Dialog) => void;
  /** Opens the Ctrl+K palette. */
  onOpenPalette?: (query?: string) => void;
  /** Opens everything about the open Dot, beside its chat. */
  onDotInfo?: () => void;
  /** Chats with a reply the owner has not seen. */
  unread?: ReadonlySet<string>;
  /** What each Dot is doing right now (useDotLive) and what of it waits for the owner. */
  dotLive?: ReadonlyMap<string, DotLive>;
  /** Named teams, below the Dots. */
  teams?: SidebarTeams;
}

/** Mission control's "navigate · Pricing" in a few plain words: "Opening website". */
function stepText(step: string): string {
  return COMPUTER_STEP_LABELS[step.split(' · ')[0]!] ?? 'Using its computer';
}

/** The line under a Dot's name: what it is doing, or its role while it is idle. */
export function dotStatus(
  dot: Dot,
  live?: DotLive,
): { text: string; tone: 'paused' | 'needs' | 'busy' | 'idle' } {
  if (dot.paused) return { text: 'Paused', tone: 'paused' };
  if (live?.state === 'needs-input')
    return { text: 'Needs you', tone: 'needs' };
  if (live?.state === 'working')
    return { text: live.step ? stepText(live.step) : 'Working', tone: 'busy' };
  return { text: roleLine(dot.instructions, 60), tone: 'idle' };
}

function DotRow({
  dot,
  active,
  live,
  configured,
  workspace,
  selectedThread,
  unread,
  onlyUnread,
  onChoose,
  onInfo,
  onNewChat,
  onEdit,
  onTogglePause,
  onSelectThread,
  onRenameThread,
  onDeleteThreads,
  onExportThread,
}: {
  dot: Dot;
  active: boolean;
  live?: DotLive;
  configured: boolean;
  workspace: WorkspaceState;
  selectedThread?: string;
  unread: ReadonlySet<string>;
  /** Shows the Dot's unread chats and nothing else. */
  onlyUnread: boolean;
  onChoose: () => void;
  onInfo?: () => void;
  onNewChat: () => void;
  onEdit: () => void;
  onTogglePause?: () => void;
  onSelectThread: (id: string) => void;
  onRenameThread: (id: string, title: string) => Promise<boolean>;
  onDeleteThreads: (ids: string[]) => Promise<boolean>;
  onExportThread: (id: string, action: ExportAction) => Promise<boolean>;
}) {
  // Every Dot's chats start hidden; the arrow shows them and the choice is remembered.
  const [opened, setOpen] = useStoredFlag(
    `fulldots.sidebar.dot.${dot.id}`,
    false,
  );
  const open = opened || onlyUnread;
  const latest = latestChat(workspace.conversations, dot.id);
  const news = workspace.conversations.filter(
    (chat) => chat.dotId === dot.id && unread.has(chat.id),
  );
  const status = dotStatus(dot, live);
  const waiting = live?.waiting ?? 0;
  const historyId = `sb-history-${dot.id}`;
  // An idle Dot shows what was said last; its role is one click away.
  const line =
    status.tone === 'idle' ? latest?.preview || status.text : status.text;
  return (
    <li className={`sb-dot-item ${open ? 'open' : ''}`}>
      <div className={`sb-row-wrap sb-dot-row ${active ? 'selected' : ''}`}>
        <button
          type="button"
          className={`sb-row sb-dot ${active ? 'active' : ''}`}
          aria-current={active ? 'page' : undefined}
          onClick={onChoose}
        >
          <span className="sb-avatar">
            <Mascot
              identity={dot.id}
              {...dotLook(dot)}
              name={dot.name}
              small
              decorative
              {...(dot.paused
                ? { state: 'paused' }
                : live?.state
                  ? { state: live.state }
                  : {})}
            />
            {news.length > 0 && (
              <span className="sb-unread" role="img" aria-label="new reply" />
            )}
          </span>
          <span className="sb-dot-text sb-text">
            <span className="sb-dot-line">
              <span className="sb-text sb-dot-name">{dot.name}</span>
              {latest && (
                <span className="sb-dot-when">
                  {chatWhen(chatRecency(latest))}
                </span>
              )}
            </span>
            {line && (
              <span className={`sb-text sb-dot-status ${status.tone}`}>
                {line}
              </span>
            )}
          </span>
          {waiting > 0 && (
            <span className="sb-count" aria-hidden>
              {waiting > 99 ? '99+' : waiting}
            </span>
          )}
          {waiting > 0 && (
            <span className="sb-sr">{`, ${waiting} waiting for you`}</span>
          )}
        </button>
        <button
          type="button"
          className="sb-icon sb-twisty"
          aria-expanded={open}
          // Only while the list exists: a reference to a missing id is an error for screen readers.
          aria-controls={open ? historyId : undefined}
          aria-label={`${open ? 'Hide' : 'Show'} ${dot.name}’s chats`}
          title={open ? 'Hide chats' : 'Show chats'}
          onClick={() => setOpen(!open)}
        >
          <ChevronRight
            size={14}
            aria-hidden
            className={open ? 'turned' : ''}
          />
        </button>
        <RowMenu
          label={`${dot.name} options`}
          className="sb-row-more"
          items={[
            {
              id: 'chat',
              label: 'New chat',
              icon: <SquarePen size={14} aria-hidden />,
              onSelect: onNewChat,
            },
            ...(onInfo
              ? [
                  {
                    id: 'info',
                    label: `About ${dot.name}`,
                    icon: <Info size={14} aria-hidden />,
                    onSelect: onInfo,
                  },
                ]
              : []),
            {
              id: 'edit',
              label: 'Edit Dot',
              icon: <Pencil size={14} aria-hidden />,
              onSelect: onEdit,
            },
            {
              id: 'pause',
              label: dot.paused ? 'Resume Dot' : 'Pause Dot',
              icon: dot.paused ? (
                <Play size={14} aria-hidden />
              ) : (
                <Pause size={14} aria-hidden />
              ),
              onSelect: () => onTogglePause?.(),
            },
          ]}
        />
      </div>
      {open && (
        <ThreadList
          id={historyId}
          dotId={dot.id}
          chats={onlyUnread ? news : workspace.conversations}
          unread={unread}
          dots={workspace.dots}
          selectedId={selectedThread}
          newChatLabel={`New chat with ${dot.name}`}
          {...(configured && !onlyUnread ? { onNewChat } : {})}
          onSelect={onSelectThread}
          onRename={onRenameThread}
          onDelete={onDeleteThreads}
          onExport={onExportThread}
        />
      )}
    </li>
  );
}

export function Sidebar({
  workspace,
  dot,
  view,
  selectedThread,
  taskCount,
  memoryCount,
  approvalCount = 0,
  configured,
  collapsed: collapsedPreference,
  onToggleCollapsed,
  mobileOpen,
  onDismissMobile,
  onHome,
  onNewChat,
  onChooseDot,
  onTogglePause,
  onSelectThread,
  onRenameThread,
  onDeleteThreads,
  onExportThread,
  onSlot,
  onView,
  onDialog,
  onOpenPalette,
  onDotInfo,
  unread = NONE,
  dotLive,
  teams,
}: SidebarProps) {
  const phone = useMediaQuery(MOBILE_QUERY);
  const collapsed = collapsedPreference && !phone;
  const aside = useRef<HTMLElement>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  // The last one read ends the filter: an empty list would say nothing.
  const filtered = unreadOnly && unread.size > 0;
  const dots = filtered
    ? workspace.dots.filter((item) =>
        workspace.conversations.some(
          (chat) => chat.dotId === item.id && unread.has(chat.id),
        ),
      )
    : workspace.dots;
  const live = dotLive ?? new Map<string, DotLive>();

  // Phone drawer: take focus when it opens, close on Escape.
  useEffect(() => {
    if (!mobileOpen) return;
    aside.current?.querySelector<HTMLElement>('.sb-close')?.focus();
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onDismissMobile();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [mobileOpen, onDismissMobile]);

  // Up and Down move between the Dot rows.
  const dotKeys = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const target = event.target as HTMLElement;
    if (!target.classList.contains('sb-dot')) return;
    const rows = [
      ...(aside.current?.querySelectorAll<HTMLElement>('.sb-dots .sb-dot') ??
        []),
    ];
    const index = rows.indexOf(target);
    event.preventDefault();
    rows[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
  };

  const places: Place[] = [
    { view: 'chat', label: 'Chats', icon: MessageCircle },
    {
      view: 'inbox',
      label: 'Inbox',
      icon: Inbox,
      badge: approvalCount,
      badgeLabel: `${approvalCount} waiting for you`,
      badgeNeeds: true,
    },
    { view: 'mission', label: 'Mission control', icon: LayoutGrid },
    {
      view: 'tasks',
      label: 'Flows',
      icon: Workflow,
      badge: taskCount,
      badgeLabel: `${taskCount} tasks`,
    },
    { view: 'library', label: 'Library', icon: LibraryBig },
    { view: 'usage', label: 'Usage', icon: ChartNoAxesColumn },
    {
      view: 'memories',
      label: 'Memories',
      name: `Memories (${memoryCount})`,
      icon: BookOpen,
    },
  ];
  const ends: Place[] = [
    { view: 'store', label: 'Store', icon: Blocks },
    {
      view: 'settings',
      label: 'Settings',
      name: 'Settings and setup',
      icon: Settings2,
    },
  ];
  // A Space is a part of the Library, and a team is found next to the Dots.
  const at = view === 'space' ? 'library' : view === 'team' ? 'chat' : view;
  const railNav = (label: string, list: Place[]) => {
    const index = list.findIndex((place) => place.view === at);
    return (
      <nav
        className="sb-places"
        aria-label={label}
        data-here={index >= 0}
        style={{ '--at': Math.max(0, index) } as CSSProperties}
      >
        {list.map((place) => (
          <button
            key={place.view}
            type="button"
            className="sb-place"
            aria-label={
              place.badgeNeeds && place.badge
                ? `${place.label} (${place.badge})`
                : (place.name ?? place.label)
            }
            aria-current={at === place.view ? 'page' : undefined}
            onClick={() => onView(place.view)}
          >
            <place.icon size={19} strokeWidth={1.8} aria-hidden />
            <span className="sb-place-name" aria-hidden>
              {place.label}
            </span>
            {!!place.badge && (
              <span
                className={`sb-badge${place.badgeNeeds ? ' needs' : ''}`}
                aria-label={place.badgeLabel}
              >
                {place.badge > 99 ? '99+' : place.badge}
              </span>
            )}
          </button>
        ))}
      </nav>
    );
  };
  // Phones show the column's choices on the page itself, so their drawer always has the chats.
  const column = phone ? undefined : columnOf(view);

  const createDot = () =>
    onDialog({ type: 'dot', spaceId: workspace.spaces[0].id });
  const chats = (
    <>
      <div className="sb-actions">
        <button
          type="button"
          className="sb-new"
          disabled={!configured}
          title={`New chat with ${dot.name}`}
          onClick={() => onNewChat()}
        >
          <SquarePen size={16} aria-hidden />
          <span className="sb-text">New chat</span>
        </button>
        <RowMenu
          label="More ways to start"
          className="sb-new-more"
          icon={<ChevronDown size={16} aria-hidden />}
          items={[
            ...(configured
              ? workspace.dots.map((item) => ({
                  id: item.id,
                  label: `Chat with ${item.name}`,
                  icon: (
                    <span className="sb-menu-face">
                      <Mascot
                        identity={item.id}
                        {...dotLook(item)}
                        name={item.name}
                        small
                        decorative
                      />
                    </span>
                  ),
                  onSelect: () => onNewChat(item),
                }))
              : []),
            {
              id: 'dot',
              label: 'New Dot',
              icon: <UserPlus size={14} aria-hidden />,
              divider: true,
              onSelect: createDot,
            },
            ...(teams
              ? [
                  {
                    id: 'team',
                    label: 'New team',
                    icon: <Users size={14} aria-hidden />,
                    onSelect: teams.onCreate,
                  },
                ]
              : []),
          ]}
        />
      </div>

      <div className="sb-body">
        <div className="sb-label-row">
          <h2 className="sb-label" id="sb-dots-label">
            Dots
          </h2>
          {unread.size > 0 && (
            <button
              type="button"
              className="sb-unread-filter"
              aria-pressed={filtered}
              onClick={() => setUnreadOnly(!filtered)}
            >
              {unread.size} unread
            </button>
          )}
          <button
            type="button"
            className="sb-icon"
            aria-label="Create Dot"
            title="Create Dot"
            onClick={createDot}
          >
            <Plus size={14} aria-hidden />
          </button>
        </div>
        <nav aria-labelledby="sb-dots-label">
          <ul className="sb-dots" onKeyDown={dotKeys}>
            {dots.map((item) => (
              <DotRow
                key={item.id}
                dot={item}
                active={dot.id === item.id && view === 'chat'}
                live={item.paused ? undefined : live.get(item.id)}
                configured={configured}
                workspace={workspace}
                selectedThread={view === 'chat' ? selectedThread : undefined}
                unread={unread}
                onlyUnread={filtered}
                // The open Dot is already here: a click on it opens everything about it.
                onChoose={() =>
                  onDotInfo &&
                  view === 'chat' &&
                  dot.id === item.id &&
                  selectedThread
                    ? onDotInfo()
                    : onChooseDot(item)
                }
                onInfo={
                  onDotInfo &&
                  (() => {
                    if (dot.id !== item.id || view !== 'chat')
                      onChooseDot(item);
                    onDotInfo();
                  })
                }
                onNewChat={() => onNewChat(item)}
                onEdit={() =>
                  onDialog({ type: 'dot', dot: item, spaceId: item.spaceId })
                }
                onTogglePause={() => onTogglePause?.(item)}
                onSelectThread={onSelectThread}
                onRenameThread={onRenameThread}
                onDeleteThreads={onDeleteThreads}
                onExportThread={onExportThread}
              />
            ))}
          </ul>
        </nav>
        {teams && (
          <>
            <div className="sb-label-row">
              <h2 className="sb-label">Teams</h2>
              <button
                type="button"
                className="sb-icon"
                aria-label="Create team"
                title="Create team"
                onClick={teams.onCreate}
              >
                <Plus size={14} aria-hidden />
              </button>
            </div>
            <TeamRows {...teams} dots={workspace.dots} />
          </>
        )}
        {!configured && (
          <p className="sb-note sb-setup-note">
            Set up text chat to begin a persistent conversation.
          </p>
        )}
      </div>
    </>
  );

  return (
    <aside
      id="workspace-sidebar"
      ref={aside}
      className={`sb ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'open' : ''}`}
      aria-label="Workspace sidebar"
    >
      <div className="sb-rail">
        <button
          type="button"
          className="sb-brand"
          aria-label="FullDots home"
          title="FullDots home"
          onClick={onHome}
        >
          <BrandMark size={26} />
        </button>
        {onOpenPalette && (
          <button
            type="button"
            className="sb-place sb-search"
            aria-label="Search everywhere"
            aria-keyshortcuts="Control+K Meta+K"
            onClick={() => onOpenPalette()}
          >
            <Search size={19} strokeWidth={1.8} aria-hidden />
            <span className="sb-place-name" aria-hidden>
              Search <kbd>{shortcutLabel()}</kbd>
            </span>
          </button>
        )}
        {railNav('Workspace', places)}
        <div className="sb-rail-space" />
        {railNav('Setup', ends)}
        <button
          type="button"
          className="sb-place sb-collapse"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          aria-controls="workspace-sidebar"
          onClick={onToggleCollapsed}
        >
          {collapsed ? (
            <PanelLeftOpen size={19} strokeWidth={1.8} aria-hidden />
          ) : (
            <PanelLeftClose size={19} strokeWidth={1.8} aria-hidden />
          )}
          <span className="sb-place-name" aria-hidden>
            {collapsed ? 'Open the column' : 'Close the column'}
          </span>
        </button>
        <button
          type="button"
          className="sb-icon sb-close"
          aria-label="Close navigation"
          onClick={onDismissMobile}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      {!collapsed && (
        <div className="sb-column">
          <div className="sb-chats" hidden={!!column}>
            {chats}
          </div>
          {onSlot &&
            !phone &&
            COLUMNS.map((id) => (
              <ColumnSlot
                key={id}
                view={id}
                shown={column === id}
                onSlot={onSlot}
              />
            ))}
        </div>
      )}
    </aside>
  );
}
