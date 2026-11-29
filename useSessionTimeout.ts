import { useEffect, useRef } from 'react';
import {
  AutoLogoutReason,
  IDLE_TIMEOUT_MS,
  MAX_ACTIVE_SESSION_MS,
  evaluateSessionExpiry
} from '../utils/sessionTimeout';

interface UseSessionTimeoutParams {
  enabled: boolean;
  loginAtMs: number | null;
  initialLastActivityMs?: number | null;
  onTouchStorage?: (nowMs: number) => void;
  onTimeout: (reason: AutoLogoutReason) => void;
  maxSessionMs?: number;
  idleTimeoutMs?: number;
}

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'click',
  'input'
];

const STORAGE_TOUCH_THROTTLE_MS = 3000;

export function useSessionTimeout({
  enabled,
  loginAtMs,
  initialLastActivityMs,
  onTouchStorage,
  onTimeout,
  maxSessionMs = MAX_ACTIVE_SESSION_MS,
  idleTimeoutMs = IDLE_TIMEOUT_MS
}: UseSessionTimeoutParams): void {
  const lastActivityRef = useRef<number>(initialLastActivityMs || Date.now());
  const lastStorageTouchRef = useRef<number>(0);
  const firedRef = useRef<boolean>(false);

  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const onTouchStorageRef = useRef(onTouchStorage);
  onTouchStorageRef.current = onTouchStorage;

  useEffect(() => {
    if (!enabled || !loginAtMs) {
      firedRef.current = false;
      return;
    }

    const nowInit = Date.now();
    lastActivityRef.current =
      initialLastActivityMs && Number.isFinite(initialLastActivityMs)
        ? initialLastActivityMs
        : nowInit;
    lastStorageTouchRef.current = nowInit;
    firedRef.current = false;

    const triggerCheck = (): boolean => {
      if (firedRef.current) return true;
      const now = Date.now();
      const reason = evaluateSessionExpiry(
        loginAtMs,
        lastActivityRef.current,
        now,
        maxSessionMs,
        idleTimeoutMs
      );
      if (reason) {
        firedRef.current = true;
        onTimeoutRef.current(reason);
        return true;
      }
      return false;
    };

    // Immediate guard on mount/session restore
    if (triggerCheck()) return;

    const handleActivity = () => {
      if (firedRef.current) return;
      const now = Date.now();

      // If 30-minute active limit or 5-minute idle already elapsed before this event, log out instead of extending
      if (
        evaluateSessionExpiry(
          loginAtMs,
          lastActivityRef.current,
          now,
          maxSessionMs,
          idleTimeoutMs
        )
      ) {
        triggerCheck();
        return;
      }

      lastActivityRef.current = now;
      if (now - lastStorageTouchRef.current >= STORAGE_TOUCH_THROTTLE_MS) {
        lastStorageTouchRef.current = now;
        onTouchStorageRef.current?.(now);
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        triggerCheck();
      }
    };

    ACTIVITY_EVENTS.forEach(evt => {
      window.addEventListener(evt, handleActivity, { passive: true, capture: true });
    });
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    const intervalId = window.setInterval(triggerCheck, 1000);

    return () => {
      window.clearInterval(intervalId);
      ACTIVITY_EVENTS.forEach(evt => {
        window.removeEventListener(evt, handleActivity, { capture: true });
      });
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [enabled, loginAtMs, initialLastActivityMs, maxSessionMs, idleTimeoutMs]);
}
