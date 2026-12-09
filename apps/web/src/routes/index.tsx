import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Quán Vị Quê — Demo U1</h1>
      <p className="mt-2 text-neutral-600">
        Màn hình đặt món tại bàn sẽ nằm ở đây. Mốc M1 sẽ dựng giao diện theo
        docs/design/customer-ordering-stitch..html.
      </p>
      <ul className="mt-4 list-disc pl-6 text-sm text-neutral-700">
        <li>
          <code>/t/&lt;token&gt;</code> — khách quét QR
        </li>
        <li>
          <code>/manage</code> — quản lý (mở phiên, QR, checkout, settings)
        </li>
        <li>
          <code>/kitchen</code> — bếp nhận đơn
        </li>
      </ul>
    </main>
  );
}
