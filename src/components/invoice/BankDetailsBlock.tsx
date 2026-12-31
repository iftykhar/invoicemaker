import React from "react";
import { useInvoiceStore } from "@/store/useInvoiceStore";

export function BankDetailsBlock() {
  const {
    showBankDetails,
    bankAccountNumber,
    bankAccountName,
    bankName,
    bankBranchName,
    bankBranchAddress,
    bankRoutingNo,
  } = useInvoiceStore();

  if (!showBankDetails) return null;

  const rows = [
    { label: "Account Number", value: bankAccountNumber },
    { label: "Account Name", value: bankAccountName },
    { label: "Bank Name", value: bankName },
    { label: "Branch Name", value: bankBranchName },
    { label: "Branch Address", value: bankBranchAddress },
    { label: "Routing No", value: bankRoutingNo },
  ].filter((row) => row.value.trim().length > 0);

  if (rows.length === 0) return null;

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 min-w-0 break-inside-avoid print:break-inside-avoid">
      <div className="font-bold text-gray-800 mb-3 uppercase text-xs tracking-wider border-b border-gray-200 pb-2">
        Banking Information
      </div>
      <dl className="grid grid-cols-[120px_1fr] sm:grid-cols-[140px_1fr] gap-x-4 gap-y-1.5 text-sm">
        {rows.map((row) => (
          <React.Fragment key={row.label}>
            <dt className="font-semibold text-gray-600">{row.label}</dt>
            <dd className="text-gray-900 break-words">{row.value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
}
