import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { useRouteError, isRouteErrorResponse } from 'react-router-dom';
import { AlertTriangle, RotateCcw, Home, ChevronRight, Copy, Check } from 'lucide-react';

/**
 * WHEN SOMETHING BREAKS
 *
 * A screen that fails should still look like this application, and should
 * still tell the user the two things they actually need to know: that their
 * data is safe, and what to press next. The stack trace is kept — a
 * salesperson should never be shown one, but they may well have to read it
 * down the phone to someone who can act on it, so it is one press away
 * rather than gone.
 *
 * Three ways in, one appearance:
 *   RouteErrorScreen   a page threw while rendering  (router errorElement)
 *   AppErrorBoundary   anything else threw           (React error boundary)
 *   NotFoundScreen     the address does not exist
 */

/** Off an error screen a full reload is the point: it clears whatever
 *  state caused the failure, and it works even outside the router. */
const goHome = () => window.location.assign('/');

// ─── The screen itself ───────────────────────────────────────

function ErrorScreen({
  title, message, detail, onRetry, fullScreen,
}: {
  title: string;
  /** Said plainly, to someone who cannot fix it themselves. */
  message: string;
  /** The stack, for whoever can. */
  detail?: string;
  onRetry?: () => void;
  /** True when the shell itself failed, so there is no sidebar around us. */
  fullScreen?: boolean;
}) {
  const [showDetail, setShowDetail] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyDetail() {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(detail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused; the text is on screen to be read anyway.
    }
  }

  return (
    <div className={fullScreen ? 'min-h-screen bg-background flex items-center px-6 py-10' : 'py-6'}>
      <div className="page-column">
        <div className="card-bold p-8">
          <div className="w-12 h-12 rounded-2xl border-2 border-ink flex items-center justify-center mb-5">
            <AlertTriangle className="w-6 h-6 text-bss-red" strokeWidth={2.5} />
          </div>

          <h1 className="text-[30px] font-extrabold tracking-tight leading-[1.1]">{title}</h1>
          <p className="text-[14.5px] text-muted-foreground mt-3 max-w-[60ch]">{message}</p>

          <p className="text-[13.5px] font-semibold mt-5">
            Nothing you have entered has been lost — your data is saved on this device.
          </p>

          <div className="flex items-center gap-3 flex-wrap mt-7">
            <button onClick={onRetry ?? (() => window.location.reload())} className="btn-primary">
              <RotateCcw className="w-4 h-4" /> Try Again
            </button>
            <button onClick={goHome} className="btn-outline">
              <Home className="w-4 h-4" /> Back To Dashboard
            </button>
          </div>

          {/* The stack, one press away. */}
          {detail && (
            <div className="mt-8 pt-6 border-t-2 border-ink-soft">
              <button
                onClick={() => setShowDetail((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronRight className={`w-4 h-4 transition-transform ${showDetail ? 'rotate-90' : ''}`} />
                Technical Details
              </button>

              {showDetail && (
                <div className="mt-4">
                  <button onClick={copyDetail} className="btn-outline py-1.5 px-3 text-[12px] mb-3">
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <pre className="card-quiet p-4 text-[11.5px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap text-muted-foreground max-h-[320px]">
                    {detail}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── A page threw while rendering ────────────────────────────

/** Attached to routes as `errorElement`, so the shell stays around it. */
export function RouteErrorScreen({ fullScreen }: { fullScreen?: boolean }) {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundScreen fullScreen={fullScreen} />;
  }

  const asError = error instanceof Error ? error : undefined;
  const detail = asError
    ? `${asError.name}: ${asError.message}\n\n${asError.stack ?? ''}`
    : (typeof error === 'string' ? error : safeStringify(error));

  return (
    <ErrorScreen
      title="This Screen Could Not Be Opened"
      message={
        asError?.message
          ? `${asError.message}. Try again — if it keeps happening, send the technical details below to whoever looks after this application.`
          : 'Something went wrong while building this screen. Try again — if it keeps happening, send the technical details below to whoever looks after this application.'
      }
      detail={detail}
      fullScreen={fullScreen}
    />
  );
}

// ─── The address does not exist ──────────────────────────────

export function NotFoundScreen({ fullScreen = true }: { fullScreen?: boolean }) {
  return (
    <div className={fullScreen ? 'min-h-screen bg-background flex items-center px-6 py-10' : 'py-6'}>
      <div className="page-column">
        <div className="card-bold p-8">
          <div className="eyebrow mb-3">Error 404</div>
          <h1 className="text-[30px] font-extrabold tracking-tight leading-[1.1]">Page Not Found</h1>
          <p className="text-[14.5px] text-muted-foreground mt-3 max-w-[60ch]">
            There is nothing at this address. It may have been renamed, or the link that brought
            you here may be out of date.
          </p>
          <div className="flex items-center gap-3 flex-wrap mt-7">
            <button onClick={goHome} className="btn-primary">
              <Home className="w-4 h-4" /> Back To Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Anything else threw ─────────────────────────────────────

/**
 * The backstop. Catches what the router cannot — a modal, a panel, or the
 * shell itself — so a stray exception never leaves a blank white page.
 */
export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null; stack: string }
> {
  state = { error: null as Error | null, stack: '' };

  static getDerivedStateFromError(error: Error) {
    return { error, stack: '' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Kept on the console too, so it is in the browser log for support.
    console.error('[BSS] Unhandled error', error, info);
    this.setState({ error, stack: info.componentStack || '' });
  }

  render() {
    const { error, stack } = this.state;
    if (!error) return this.props.children;

    return (
      <ErrorScreen
        fullScreen
        title="Something Went Wrong"
        message={`${error.message}. Try again — if it keeps happening, send the technical details below to whoever looks after this application.`}
        detail={`${error.name}: ${error.message}\n\n${error.stack ?? ''}${stack ? `\n\nComponent stack:${stack}` : ''}`}
        onRetry={() => this.setState({ error: null, stack: '' })}
      />
    );
  }
}

/** Errors are not always Errors — a thrown object still has to be readable. */
function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
