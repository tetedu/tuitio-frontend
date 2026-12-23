'use client';

import React, { useState } from 'react';

export function GrantShare({ grantId }: { grantId: string }) {
  const [copied, setCopied] = useState(false);

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/grants/${grantId}` : `/grants/${grantId}`;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Tuitio Grant #${grantId}`,
          text: `View grant details and context on Tuitio.`,
          url: shareUrl,
        });
        return;
      } catch (e) {
        // Fallback to clipboard if cancelled or not supported
      }
    }

    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleShare}
        className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded text-sm font-medium transition flex items-center gap-1.5"
        aria-label="Share Grant"
      >
        🔗 {copied ? 'Copied Link!' : 'Share Grant'}
      </button>
    </div>
  );
}
