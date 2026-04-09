export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="from-background via-muted/25 to-background flex min-h-svh flex-1 bg-gradient-to-br">
      {children}
    </div>
  );
}
