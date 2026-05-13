import { useCallback, useEffect, useState } from "react";

import { api } from "@/shared/api/client";
import { Notice } from "@/shared/components/ui/Notice";
import { useTenantParams } from "@/shared/hooks/useTenantParams";
import { formatDateTime } from "@/shared/lib/format";
import type { ActivityLog } from "@/shared/types/api";

type ActivityTimelineProps = {
  entityType: string;
  entityId: string;
  title?: string;
};

export function ActivityTimeline({ entityType, entityId, title = "Activity timeline" }: ActivityTimelineProps) {
  const tenant = useTenantParams();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tenant || !entityId) {
      setLogs([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await api.listActivityLogs(tenant.token, tenant.tenantId, entityType, entityId);
      setLogs(response.activity_logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load activity timeline");
    } finally {
      setIsLoading(false);
    }
  }, [entityId, entityType, tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="panel activity-timeline">
      <div className="panel-heading">
        <h2>{title}</h2>
        <span>{isLoading ? "Loading" : `${logs.length} events`}</span>
      </div>

      {error ? <Notice title="Activity unavailable" tone="danger">{error}</Notice> : null}

      <div className="timeline-list">
        {logs.map((log) => (
          <article className="timeline-item" key={log.id}>
            <div>
              <strong>{log.summary ?? log.action}</strong>
              <span>{log.action}</span>
            </div>
            <time dateTime={log.occurred_at}>{formatDateTime(log.occurred_at)}</time>
          </article>
        ))}
        {!isLoading && logs.length === 0 ? <p className="empty-copy">No activity has been recorded for this item yet.</p> : null}
      </div>
    </section>
  );
}
