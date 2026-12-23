'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { GrantReceipt } from '@/components/GrantReceipt';
import { GrantShare } from '@/components/GrantShare';

export default function GrantDetailPage() {
  const params = useParams();
  const grantId = (params?.id as string) || '101';

  const mockGrant = {
    grantId,
    sponsorName: 'Stellar Ecosystem Fund',
    institutionName: 'Global Tech University',
    amount: '10,000 XLM',
    terms: 'Maintain 3.5 GPA and submit semester progress reports on time.',
    startDate: '2025-01-15',
    endDate: '2025-12-15',
    transactionHash: '3b712c98a5e8f492b0c1e8284f1a23b37819ef34a1b02c89e3f14a51e89b2091',
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-10 px-4">
      <div className="max-w-2xl mx-auto mb-6 flex justify-between items-center">
        <h1 className="text-2xl font-bold">Grant Detail</h1>
        <GrantShare grantId={grantId} />
      </div>

      <GrantReceipt {...mockGrant} />
    </div>
  );
}
