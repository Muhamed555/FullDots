// The last line of a chat, as the sidebar shows it under a Dot's name.
import type { Message } from '@ag-ui/client';
import { readableAttachments } from '../shared/attachments.js';

const PREVIEW_CHARS = 140;

/** Markdown as one plain line: the words stay, the marks go. */
function plainLine(text: string): string {
  return readableAttachments(text)
    .replace(/```[^\n]*\n?/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/\*\*|__|~~|`|\|/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What was said last, by the owner ("You: …") or a Dot; empty when nobody wrote anything yet. */
export function chatPreview(messages: readonly Message[]): string {
  for (let index = messages.length - 1; index >= 0; index--) {
    const { role, content } = messages[index]!;
    if (
      (role !== 'user' && role !== 'assistant') ||
      typeof content !== 'string'
    )
      continue;
    // The start is enough: a long reply is not worth cleaning whole.
    const line = plainLine(content.slice(0, 2000));
    if (line)
      return (role === 'user' ? `You: ${line}` : line).slice(0, PREVIEW_CHARS);
  }
  return '';
}
