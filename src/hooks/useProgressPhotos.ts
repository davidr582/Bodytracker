import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { getPhotos, type PhotoEntry } from '@/database/photos';

export function useProgressPhotos() {
  const database = useSQLiteContext();
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError(false);
    getPhotos(database).then((items) => { if (active) setPhotos(items); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // Revision explicitly invalidates the query on retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [database, revision]));
  return { photos, loading, error, refresh: () => setRevision((value) => value + 1) };
}
