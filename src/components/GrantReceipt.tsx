'use client';

import React from 'react';

export interface GrantReceiptProps {
  grantId: string;
  sponsorName: string;
  institutionName: string;
  amount: string;
  terms: string;
  startDate: string;
  endDate: string;
  transactionHash: string;
}

export function GrantReceipt({
  grantId,
  sponsorName,
  institutionName,
  amount,
  terms,
  startDate,
  endDate,
  transactionHash,
}: GrantReceiptProps) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="p-6 max-w-2xl mx-auto bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 rounded-xl shadow border border-gray-200 dark:border-gray-800">
      <div className="flex justify-between items-center mb-6 print:hidden">
        <h2 className="text-xl font-bold">Grant Receipt & Record</h2>
        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition"
        >
          🖨️ Print Receipt
        </button>
      </div>

      <div className="print:block print:p-0">
        <div className="border-b pb-4 mb-4 border-gray-200 dark:border-gray-700">
          <div className="text-xs text-gray-500 uppercase tracking-wider">Tuitio Protocol Official Receipt</div>
          <h1 className="text-2xl font-extrabold mt-1">Grant #{grantId}</h1>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
          <div>
            <span className="text-gray-500 block">Sponsor</span>
            <span className="font-medium">{sponsorName}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Institution</span>
            <span className="font-medium">{institutionName}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Total Amount</span>
            <span className="font-bold text-lg text-blue-600">{amount}</span>
          </div>
          <div>
            <span className="text-gray-500 block">Duration</span>
            <span className="font-medium">{startDate} to {endDate}</span>
          </div>
        </div>

        <div className="mb-6">
          <h3 className="font-semibold mb-2 text-sm text-gray-700 dark:text-gray-300">Terms & Conditions</h3>
          <p className="p-3 bg-gray-50 dark:bg-gray-800 rounded text-sm whitespace-pre-wrap">{terms}</p>
        </div>

        <div className="border-t pt-4 border-gray-200 dark:border-gray-700 text-xs">
          <span className="text-gray-500 block mb-1">Transaction Hash</span>
          <code className="font-mono bg-gray-100 dark:bg-gray-800 p-1.5 rounded block break-all">{transactionHash}</code>
        </div>
      </div>
    </div>
  );
}
