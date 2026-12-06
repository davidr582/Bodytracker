import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { getProfile } from '@/database/profile';
import { getWeightEntries } from '@/database/weightEntries';
import type { UserProfile, WeightEntry } from '@/domain/models';

interface TrackerData { profile: UserProfile; entries: WeightEntry[] }
export function useTrackerData() {
  const database = useSQLiteContext();
  const [data, setData] = useState<TrackerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError(false);
    Promise.all([getProfile(database), getWeightEntries(database, -1)]).then(([profile, entries]) => {
      if (active) setData({ profile, entries });
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // Revision explicitly invalidates the data after saving or retrying.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [database, revision]));
  return { data, loading, error, refresh: () => setRevision((value) => value + 1) };
}
