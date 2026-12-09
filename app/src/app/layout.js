import './globals.css';

export const metadata = { title: 'Acme Desk', description: 'A tiny support desk for Port software factory demos' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="top"><a href="/">Acme Desk</a><a href="/settings/integrations">Settings</a></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
