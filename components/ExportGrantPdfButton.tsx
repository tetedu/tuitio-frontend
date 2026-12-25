"use client";

import { useState } from "react";
import { GrantWithTerms } from "./RoleGrants";

export function ExportGrantPdfButton({ row }: { row: GrantWithTerms }) {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();

      const g = row.grant;
      const generatedAt = new Date().toISOString();

      doc.setFontSize(18);
      doc.text("Tuitio Grant Details Report", 14, 20);

      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Generated: ${generatedAt}`, 14, 28);
      doc.text("Branded by Tuitio Protocol", 14, 34);

      doc.setDrawColor(200);
      doc.line(14, 38, 196, 38);

      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text(`Grant ID: ${g.grant_id}`, 14, 48);
      doc.text(`Status: ${g.status}`, 14, 56);
      doc.text(`Sponsor: ${g.sponsor}`, 14, 64);
      doc.text(`Institution: ${g.institution}`, 14, 72);
      doc.text(`Beneficiary: ${g.beneficiary}`, 14, 80);
      doc.text(`Term Amount: ${g.term_amount} (Total: ${g.terms_total} terms)`, 14, 88);
      doc.text(`Locked Amount: ${g.locked_amount}`, 14, 96);

      doc.setFontSize(14);
      doc.text("Terms Timeline:", 14, 110);

      let y = 118;
      row.terms.forEach((term, index) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        doc.setFontSize(10);
        doc.text(
          `Term #${index + 1}: Status: ${term.status} | Amount: ${g.term_amount} | Release after: ${new Date(term.release_after * 1000).toLocaleDateString()}`,
          14,
          y,
        );
        y += 8;
      });

      doc.save(`tuitio-grant-${g.grant_id}.pdf`);
    } catch (err) {
      console.error("Failed to generate PDF", err);
      alert("Failed to generate PDF export.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={exporting}
      className="rounded bg-neutral-800 hover:bg-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-200 transition disabled:opacity-50"
    >
      {exporting ? "Generating PDF…" : "Export Grant PDF"}
    </button>
  );
}
