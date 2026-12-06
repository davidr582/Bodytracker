import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { getWeightEntries } from '@/database/weightEntries';
import type { WeightEntry } from '@/domain/models';
import { getProfile } from '@/database/profile';

export function useWeightEntries(limit: number) {
  const database = useSQLiteContext();
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError(false);
    Promise.all([getWeightEntries(database, limit), getProfile(database)]).then(([result, profile]) => {
      if (active) { setEntries(result); setHeightCm(profile.heightCm); }
    }).catch(() => {
      if (active) setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  // revision intentionally re-runs the focus subscription when the user retries.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [database, limit, revision]));
  return { entries, heightCm, loading, error, retry: () => setRevision((value) => value + 1) };
}
