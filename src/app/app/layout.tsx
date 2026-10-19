import { Sidebar } from "@/components/Sidebar";
import { StoreProvider } from "@/lib/store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <div className="flex min-h-screen flex-col lg:flex-row">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 pb-24 pt-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </StoreProvider>
  );
}
