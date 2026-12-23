'use client';

import React, { useState, useEffect } from 'react';

export interface NotificationItem {
  id: string;
  type: 'attestation' | 'dispute' | 'release' | 'status';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export function NotificationCenter({ walletAddress }: { walletAddress?: string }) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: '1',
      type: 'attestation',
      title: 'Term Attested',
      message: 'Term #2 has been successfully attested by the institution.',
      timestamp: '2 mins ago',
      read: false,
    },
    {
      id: '2',
      type: 'release',
      title: 'Funds Released',
      message: '500 XLM released for Grant #104.',
      timestamp: '1 hour ago',
      read: false,
    },
    {
      id: '3',
      type: 'status',
      title: 'Grant Status Changed',
      message: 'Grant #101 is now active.',
      timestamp: '1 day ago',
      read: true,
    },
  ]);
  const [filter, setFilter] = useState<string>('all');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!walletAddress) return;
    const eventSource = new EventSource(`/api/notifications/stream?wallet=${walletAddress}`);
    eventSource.onmessage = (event) => {
      try {
        const newNotif: NotificationItem = JSON.parse(event.data);
        setNotifications((prev) => [newNotif, ...prev]);
      } catch (e) {
        console.error('Failed to parse SSE notification', e);
      }
    };
    return () => {
      eventSource.close();
    };
  }, [walletAddress]);

  const dismiss = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const filtered = notifications.filter((n) => {
    if (filter === 'all') return true;
    return n.type === filter;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition"
        aria-label="Notifications"
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-50 p-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-lg">Inbox</h3>
            <button onClick={() => setIsOpen(false)} className="text-sm text-gray-500 hover:text-gray-700">Close</button>
          </div>

          <div className="flex gap-1 mb-3 text-xs overflow-x-auto pb-1">
            {['all', 'attestation', 'dispute', 'release', 'status'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2 py-1 rounded capitalize ${filter === f ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'}`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No notifications</p>
            ) : (
              filtered.map((n) => (
                <div key={n.id} className="p-3 bg-gray-50 dark:bg-gray-800 rounded relative text-sm">
                  <div className="font-semibold text-gray-900 dark:text-gray-100">{n.title}</div>
                  <div className="text-gray-600 dark:text-gray-300 text-xs mt-1">{n.message}</div>
                  <div className="flex justify-between items-center mt-2 text-[10px] text-gray-400">
                    <span>{n.timestamp}</span>
                    <button
                      onClick={() => dismiss(n.id)}
                      className="text-red-500 hover:underline"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
