import { EventType, type BaseEvent } from '@ag-ui/core';
import { expect, it } from 'vitest';
import { TurnMessages } from '../src/server/turn-messages';

it('gives the tools used after a thought a message of their own', () => {
  const turn = new TurnMessages();
  const map = (event: object) =>
    turn.map(event as BaseEvent)[0] as BaseEvent & {
      messageId?: string;
      parentMessageId?: string;
    };
  const think = (messageId: string) =>
    map({ type: EventType.REASONING_START, messageId });
  const call = (toolCallId: string) =>
    map({ type: EventType.TOOL_CALL_START, toolCallId, parentMessageId: 'run' })
      .parentMessageId;
  think('t1');
  // Two calls of one step stay together.
  expect([call('one'), call('two')]).toEqual(['run', 'run']);
  expect(think('t2').messageId).toBe('t2');
  expect(call('three')).toBe('run-1');
  think('t3');
  expect(
    map({ type: EventType.TEXT_MESSAGE_CHUNK, messageId: 'run', delta: 'Done' })
      .messageId,
  ).toBe('run-2');
});
