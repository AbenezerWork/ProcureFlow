import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { useOrganization } from "@/features/organizations/organization-context";
import { api } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useTenantParams } from "@/shared/hooks/useTenantParams";
import { formString } from "@/shared/lib/form";
import { formatAmount, formatDateTime } from "@/shared/lib/format";
import { canManageProcurement } from "@/shared/lib/permissions";
import type { Award, QuotationComparisonSummary } from "@/shared/types/api";

export function AwardDetailPage() {
  const { rfqId = "" } = useParams();
  const tenant = useTenantParams();
  const { activeOrganization, isLoading: isLoadingOrganization } = useOrganization();
  const canManage = canManageProcurement(activeOrganization?.role);
  const [award, setAward] = useState<Award | null>(null);
  const [quotations, setQuotations] = useState<QuotationComparisonSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canManage || !tenant || !rfqId) return;
    setError(null);
    try {
      const [awardResult, comparisonResult] = await Promise.allSettled([
        api.getAward(tenant.token, tenant.tenantId, rfqId),
        api.compareRFQQuotations(tenant.token, tenant.tenantId, rfqId),
      ]);
      if (awardResult.status === "fulfilled") setAward(awardResult.value);
      if (comparisonResult.status === "fulfilled") {
        setQuotations(
          [...comparisonResult.value.quotations].sort(
            (left, right) => Number(left.total_amount) - Number(right.total_amount),
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load award");
    }
  }, [canManage, rfqId, tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || !tenant) return;
    const formData = new FormData(event.currentTarget);
    setError(null);
    try {
      setAward(
        await api.createAward(tenant.token, tenant.tenantId, rfqId, {
          quotation_id: formString(formData, "quotation_id") ?? "",
          reason: formString(formData, "reason") ?? "",
        }),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create award");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Award decisions"
        title="RFQ award"
        description={award ? `Awarded ${formatDateTime(award.awarded_at)}` : "Create or review the award decision for this RFQ."}
      />
      {!canManage && !isLoadingOrganization ? (
        <Notice title="Awards unavailable" tone="danger">
          Your current organization role cannot create or review awards.
        </Notice>
      ) : null}
      {error ? <Notice title="Award action failed" tone="danger">{error}</Notice> : null}

      {canManage && award ? (
        <section className="panel detail-list">
          <div className="panel-heading">
            <h2>Award record</h2>
          </div>
          <dl>
            <div><dt>Quotation ID</dt><dd>{award.quotation_id}</dd></div>
            <div><dt>Reason</dt><dd>{award.reason}</dd></div>
            <div><dt>Awarded at</dt><dd>{formatDateTime(award.awarded_at)}</dd></div>
          </dl>
        </section>
      ) : canManage ? (
        <form className="panel form-stack" onSubmit={handleCreate}>
          <div className="panel-heading">
            <h2>Create award</h2>
          </div>
          <label>
            <span>Submitted quotation</span>
            <select name="quotation_id" required>
              <option value="">Select quotation</option>
              {quotations.map((quotation) => (
                <option key={quotation.quotation_id} value={quotation.quotation_id}>
                  {quotation.vendor_name} · {formatAmount(quotation.total_amount, quotation.currency_code)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Reason</span>
            <input name="reason" required />
          </label>
          <Button type="submit">Create award</Button>
        </form>
      ) : null}

      {canManage ? <section className="panel">
        <div className="panel-heading">
          <h2>Eligible quotations</h2>
        </div>
        <DataTable
          label="Eligible quotations"
          rows={quotations}
          getRowKey={(row) => row.quotation_id}
          emptyLabel="No submitted quotations are available."
          columns={[
            { key: "rank", header: "Rank", render: (row) => `#${quotations.findIndex((quotation) => quotation.quotation_id === row.quotation_id) + 1}` },
            { key: "vendor", header: "Vendor", render: (row) => row.vendor_name },
            { key: "total", header: "Total", render: (row) => formatAmount(row.total_amount, row.currency_code) },
            { key: "currency", header: "Currency", render: (row) => row.currency_code },
            { key: "lead", header: "Lead time", render: (row) => row.lead_time_days ?? "Not set" },
          ]}
        />
      </section> : null}
    </>
  );
}
