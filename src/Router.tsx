import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { RouteErrorScreen, NotFoundScreen, AppErrorBoundary } from '@/components/shared/ErrorScreen';

const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const CRMPage = lazy(() => import('@/modules/crm/CRMPage').then((m) => ({ default: m.CRMPage })));
const LeadsListPage = lazy(() => import('@/modules/leads/LeadsListPage').then((m) => ({ default: m.LeadsListPage })));
const ArchivedPage = lazy(() => import('@/modules/leads/ArchivedPage').then((m) => ({ default: m.ArchivedPage })));
const DoneDealsPage = lazy(() => import('@/modules/leads/DoneDealsPage').then((m) => ({ default: m.DoneDealsPage })));
const CustomersPage = lazy(() => import('@/modules/leads/CustomersPage').then((m) => ({ default: m.CustomersPage })));
const LeadWorkspacePage = lazy(() => import('@/modules/leadWorkspace/LeadWorkspacePage').then((m) => ({ default: m.LeadWorkspacePage })));
const MeetingsPage = lazy(() => import('@/modules/meetings/MeetingsPage').then((m) => ({ default: m.MeetingsPage })));
const FollowUpCalendar = lazy(() => import('@/modules/calendar/FollowUpCalendar').then((m) => ({ default: m.FollowUpCalendar })));
const ChannelPartnerWorkspace = lazy(() => import('@/modules/channelWorkspace/ChannelPartnerWorkspace').then((m) => ({ default: m.ChannelPartnerWorkspace })));
const QuotationsPage = lazy(() => import('@/modules/quotations/QuotationsPage').then((m) => ({ default: m.QuotationsPage })));
const PurchaseOrdersPage = lazy(() => import('@/modules/purchaseOrders/PurchaseOrdersPage').then((m) => ({ default: m.PurchaseOrdersPage })));
const SalesOrdersPage = lazy(() => import('@/modules/salesOrders/SalesOrdersPage').then((m) => ({ default: m.SalesOrdersPage })));
const CollectionPage = lazy(() => import('@/modules/collections/CollectionPage').then((m) => ({ default: m.CollectionPage })));
const OutstandingPage = lazy(() => import('@/modules/outstanding/OutstandingPage').then((m) => ({ default: m.OutstandingPage })));
const ProductWorkspace = lazy(() => import('@/modules/productWorkspace/ProductWorkspace').then((m) => ({ default: m.ProductWorkspace })));
const HeatMapPage = lazy(() => import('@/modules/heatmap/HeatMapPage').then((m) => ({ default: m.HeatMapPage })));
const TargetsPage = lazy(() => import('@/modules/targets/TargetsPage').then((m) => ({ default: m.TargetsPage })));
const ReportsPage = lazy(() => import('@/modules/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const AdminPage = lazy(() => import('@/modules/admin/AdminPage').then((m) => ({ default: m.AdminPage })));
const AuditLogPage = lazy(() => import('@/modules/audit/AuditLogPage').then((m) => ({ default: m.AuditLogPage })));
const PerformancePage = lazy(() => import('@/modules/performance/PerformancePage').then((m) => ({ default: m.PerformancePage })));
const OrderProcessingPage = lazy(() => import('@/modules/orders/OrderProcessingPage').then((m) => ({ default: m.OrderProcessingPage })));

function PageLoader() {
  return <div className="flex items-center justify-center py-20"><div className="w-5 h-5 border-2 border-bss-red/20 border-t-bss-red rounded-full animate-spin" /></div>;
}
function SW({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

/**
 * Every page carries the same error screen. Because it hangs off the child
 * route rather than the layout, a page that throws is replaced in place —
 * the sidebar and topbar stay put, so the user can simply walk somewhere
 * else instead of being dropped onto a dead end.
 */
const withErrorScreen = <T extends object>(routes: T[]) =>
  routes.map((r) => ({ ...r, errorElement: <RouteErrorScreen /> }));

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    // The backstop for the shell itself, which has no sidebar to keep.
    errorElement: <RouteErrorScreen fullScreen />,
    children: withErrorScreen([
      { index: true, element: <SW><DashboardPage /></SW> },
      { path: 'leads', element: <SW><LeadsListPage /></SW> },
      { path: 'done-deals', element: <SW><DoneDealsPage /></SW> },
      { path: 'archived', element: <SW><ArchivedPage /></SW> },
      { path: 'customers', element: <SW><CustomersPage /></SW> },
      { path: 'crm', element: <SW><CRMPage /></SW> },
      { path: 'crm/:leadId', element: <SW><LeadWorkspacePage /></SW> },
      { path: 'meetings', element: <SW><MeetingsPage /></SW> },
      { path: 'calendar', element: <SW><FollowUpCalendar /></SW> },
      { path: 'orders', element: <SW><OrderProcessingPage /></SW> },
      { path: 'quotations', element: <SW><QuotationsPage /></SW> },
      { path: 'purchase-orders', element: <SW><PurchaseOrdersPage /></SW> },
      { path: 'sales-orders', element: <SW><SalesOrdersPage /></SW> },
      { path: 'collection', element: <SW><CollectionPage /></SW> },
      { path: 'outstanding', element: <SW><OutstandingPage /></SW> },
      { path: 'products', element: <SW><ProductWorkspace /></SW> },
      { path: 'heatmap', element: <SW><HeatMapPage /></SW> },
      { path: 'channel-partners', element: <SW><ChannelPartnerWorkspace /></SW> },
      { path: 'reports', element: <SW><ReportsPage /></SW> },
      { path: 'performance', element: <SW><PerformancePage /></SW> },
      { path: 'targets', element: <SW><TargetsPage /></SW> },
      { path: 'admin', element: <SW><AdminPage /></SW> },
      { path: 'audit-log', element: <SW><AuditLogPage /></SW> },
    ]),
  },
  { path: '*', element: <NotFoundScreen /> },
]);

export function AppRouter() {
  // Catches what the router cannot — a modal, a global panel, or the
  // provider tree itself — so nothing can leave a blank white page.
  return (
    <AppErrorBoundary>
      <RouterProvider router={router} />
    </AppErrorBoundary>
  );
}
