import { ConflictException } from '@nestjs/common';

export type TransitionMap<TState extends string> = Record<TState, readonly TState[]>;

export function assertValidTransition<TState extends string>(
  transitions: TransitionMap<TState>,
  from: TState,
  to: TState,
): void {
  const allowed = transitions[from];
  if (!allowed || !allowed.includes(to)) {
    throw new ConflictException({
      code: 'INVALID_STATUS_TRANSITION',
      message: `Cannot transition status from ${from} to ${to}`,
    });
  }
}
