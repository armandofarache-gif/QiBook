'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SealMark } from '@/components/Motifs';
import { logoutAction } from '@/lib/auth-actions';
import { getAdminBar } from '@/lib/user-actions';

const NAV = [
  { href: '/dashboard', label: 'לוח בקרה', icon: '◉' },
  { href: '/calendar', label: 'יומן', icon: '▤' },
  { href: '/patients', label: 'מטופלים', icon: '❋' },
  { href: '/availability', label: 'זמינות', icon: '◷' },
  { href: '/audit', label: 'יומני ביקורת', icon: '❐' },
  { href: '/settings', label: 'הגדרות', icon: '⚙' },
];

type AdminBar = Awaited<ReturnType<typeof getAdminBar>>;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [admin, setAdmin] = useState<AdminBar>(null);

  useEffect(() => {
    let active = true;
    getAdminBar()
      .then((result) => {
        if (active) setAdmin(result);
      })
      .catch(() => {
        /* leave placeholder */
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="shell">
      <header className="appbar">
        <SealMark size={34} />
        <span className="wordmark">QiBook</span>
        <span className="spacer" />
        <span className="whoami">
          {admin ? `${admin.name} · ${admin.roleLabel}` : '…'}
          <span className="avatar" aria-hidden="true">
            {admin?.initial ?? '·'}
          </span>
        </span>
      </header>

      <div className="body">
        <nav className="rail" aria-label="ניווט ראשי">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? 'active' : undefined}
                aria-current={active ? 'page' : undefined}
              >
                <span className="ic" aria-hidden="true">
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
          <span className="spacer" />
          <form action={logoutAction} className="rail-logout">
            <button type="submit">
              <span className="ic" aria-hidden="true">
                ⏻
              </span>
              יציאה
            </button>
          </form>
        </nav>

        <main className="stage">{children}</main>
      </div>
    </div>
  );
}
