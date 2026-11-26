import { ConflictException } from '@nestjs/common';
import { assertValidTransition, TransitionMap } from './state-machine.helper';

describe('state-machine.helper', () => {
  type State = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
  const map: TransitionMap<State> = {
    DRAFT: ['PUBLISHED'],
    PUBLISHED: ['CLOSED'],
    CLOSED: [],
  };

  it('allows valid state transitions', () => {
    expect(() => assertValidTransition(map, 'DRAFT', 'PUBLISHED')).not.toThrow();
    expect(() => assertValidTransition(map, 'PUBLISHED', 'CLOSED')).not.toThrow();
  });

  it('throws ConflictException on invalid transitions', () => {
    expect(() => assertValidTransition(map, 'DRAFT', 'CLOSED')).toThrow(
      ConflictException,
    );
    expect(() => assertValidTransition(map, 'CLOSED', 'PUBLISHED')).toThrow(
      ConflictException,
    );
  });
});
