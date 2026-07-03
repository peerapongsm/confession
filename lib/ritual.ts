// Ritual state machine: idle -> typing -> releasing -> afterglow -> idle.
// Pure reducer, no side effects — canvas animation and timers live in the UI
// layer and drive this via RELEASE / RELEASE_COMPLETE / RESET events.

export type ReleaseMethod = 'burn' | 'krathong' | 'wind';

export type RitualPhase = 'idle' | 'typing' | 'releasing' | 'afterglow';

export interface RitualState {
  phase: RitualPhase;
  text: string;
  method: ReleaseMethod | null;
}

export type RitualEvent =
  | { type: 'TEXT_CHANGED'; text: string }
  | { type: 'RELEASE'; method: ReleaseMethod }
  | { type: 'RELEASE_COMPLETE' }
  | { type: 'RESET' };

export const initialRitualState: RitualState = {
  phase: 'idle',
  text: '',
  method: null,
};

export function ritualReducer(state: RitualState, event: RitualEvent): RitualState {
  switch (event.type) {
    case 'TEXT_CHANGED': {
      if (state.phase !== 'idle' && state.phase !== 'typing') return state;
      return {
        phase: event.text.length > 0 ? 'typing' : 'idle',
        text: event.text,
        method: null,
      };
    }

    case 'RELEASE': {
      if (state.phase !== 'typing' || state.text.trim().length === 0) return state;
      return { ...state, phase: 'releasing', method: event.method };
    }

    case 'RELEASE_COMPLETE': {
      if (state.phase !== 'releasing') return state;
      return { ...state, phase: 'afterglow' };
    }

    case 'RESET': {
      if (state.phase !== 'afterglow') return state;
      return { phase: 'idle', text: '', method: null };
    }

    default:
      return state;
  }
}
