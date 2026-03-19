import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Rechnungserfassung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [rechnungserfassung, setRechnungserfassung] = useState<Rechnungserfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [rechnungserfassungData] = await Promise.all([
        LivingAppsService.getRechnungserfassung(),
      ]);
      setRechnungserfassung(rechnungserfassungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  return { rechnungserfassung, setRechnungserfassung, loading, error, fetchAll };
}