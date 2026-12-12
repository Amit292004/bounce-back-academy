"use client";

import { useEffect, useState } from "react";

export default function AnnouncementBadge() {
  const [hasNew, setHasNew] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/announcements/latest');
        const data = await res.json();
        if (data.latestCreatedAt) {
          const lastSeen = localStorage.getItem('lastSeenAnnouncement');
          if (!lastSeen || new Date(data.latestCreatedAt) > new Date(lastSeen)) {
            setHasNew(true);
          }
        }
      } catch {}
    };
    check();
  }, []);

  if (!hasNew) return null;

  return (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: '-4px',
        right: '-4px',
        width: '10px',
        height: '10px',
        background: 'var(--notify-badge)',
        borderRadius: '50%',
        border: '2px solid var(--background)',
      }}
    />
  );
}
