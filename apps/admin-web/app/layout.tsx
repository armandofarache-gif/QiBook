import type { Metadata, Viewport } from 'next';
import { cssVariables } from '@qibook/ui-tokens';
import './globals.css';

export const metadata: Metadata = {
  title: 'QiBook · ניהול',
  description: 'מערכת ניהול תורים לקליניקה לרפואה סינית',
};

export const viewport: Viewport = {
  themeColor: '#124E45',
};

/** Injects the QiBook design tokens as `--qb-*` CSS variables at :root. */
function TokenStyles() {
  const vars = cssVariables();
  const body = `:root{${Object.entries(vars)
    .map(([name, value]) => `${name}:${value};`)
    .join('')}}`;
  return <style dangerouslySetInnerHTML={{ __html: body }} />;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;500;600;700&family=Rubik:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <TokenStyles />
      </head>
      <body>{children}</body>
    </html>
  );
}
