import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Suggestion = { _id?: string; title: string; reason: string };
type WorkoutState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; suggestions: Suggestion[] };

export default function Workouts() {
  const [state, setState] = useState<WorkoutState>({ status: 'loading' });
  const userEmail = 'mona@example.com';

  useEffect(() => {
    let active = true;
    getJson<{ suggestions: Suggestion[] }>(`/api/workouts/suggestions/${encodeURIComponent(userEmail)}`)
      .then(({ suggestions }) => {
        if (active) setState({ status: 'success', suggestions });
      })
      .catch(() => {
        if (active) setState({ status: 'error' });
      });
    return () => { active = false; };
  }, []);

  return (
    <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns.">
      <p>Suggestions for {userEmail}</p>
      {state.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
      {state.status === 'error' && <p role="alert">Unable to load workout suggestions.</p>}
      {state.status === 'success' && (
        state.suggestions.length === 0
          ? <p>No workout suggestions yet.</p>
          : <ul>{state.suggestions.map((suggestion, index) => (
            <li key={suggestion._id ?? index}>{suggestion.title}: {suggestion.reason}</li>
          ))}</ul>
      )}
    </CapabilityCard>
  );
}
