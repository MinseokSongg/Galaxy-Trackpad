import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  FolderOpen,
  Globe,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  RotateCw,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import type { MousePacket, RoomPeer } from '../types/bridge';
import {
  useBridgeSocket,
  type ActiveTransport,
  type SocketStatus,
} from '../hooks/useBridgeSocket';
import {
  OneEuroFilter2D,
  clampCursorPosition,
  classifyTapGesture,
  computeAppleTrackpadDelta,
  computeEdgeMotionVelocity,
  computeScrollDelta,
  isPalmContact,
  shouldSuppressLandingJitter,
  stepScrollMomentum,
  validateRoomCode,
} from '../utils/mousePadEngine';

interface SPenMousePadWorkspaceProps {
  roomCode: string;
  onChangeRoom: (newCode: string) => void;
  onOpenWin11MousePad: () => void;
  onConnectionMetaChange?: (meta: {
    status: SocketStatus;
    activeTransport: ActiveTransport;
    peers: RoomPeer[];
  }) => void;
}

const VIRTUAL_W = 680;
const VIRTUAL_H = 425;

const DESKTOP_ICONS = [
  { id: 'browser', label: 'Chrome', x: 24, y: 24, w: 96, h: 80 },
  { id: 'notes', label: '메모', x: 24, y: 120, w: 96, h: 80 },
  { id: 'files', label: '탐색기', x: 24, y: 216, w: 96, h: 80 },
  { id: 'settings', label: '설정', x: 24, y: 312, w: 96, h: 80 },
];

export function SPenMousePadWorkspace({
  roomCode,
  onChangeRoom,
  onOpenWin11MousePad,
  onConnectionMetaChange,
}: SPenMousePadWorkspaceProps) {
  const [hoverMoveEnabled, setHoverMoveEnabled] = useState(false);
  const [edgeMotionEnabled, setEdgeMotionEnabled] = useState(true);
  const [penOnlyLock, setPenOnlyLock] = useState(false);
  const [sensitivity, setSensitivity] = useState(1.6);
  const [dragLocked, setDragLocked] = useState(false);
  const [autoDragging, setAutoDragging] = useState(false);
  const [hoverActive, setHoverActive] = useState(false);
  const [edgeGlow, setEdgeGlow] = useState({ left: false, right: false, top: false, bottom: false });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [widePad, setWidePad] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasTouchedPad, setHasTouchedPad] = useState(false);

  const [pinDraft, setPinDraft] = useState(roomCode);
  const [pinMsg, setPinMsg] = useState<{ tone: 'ok' | 'info' | 'error'; text: string } | null>(null);

  const [cursor, setCursor] = useState({ x: VIRTUAL_W / 2, y: VIRTUAL_H / 2 });
  const [selectedIcon, setSelectedIcon] = useState('browser');
  const [openedApp, setOpenedApp] = useState('Chrome');
  const [clickCount, setClickCount] = useState(0);
  const [lastActionLabel, setLastActionLabel] = useState('대기 중');
  const [memoPos, setMemoPos] = useState({ x: 164, y: 40 });
  const [draggingMemo, setDraggingMemo] = useState(false);
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0 });
  const [packetCount, setPacketCount] = useState(0);

  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;
  const memoPosRef = useRef(memoPos);
  memoPosRef.current = memoPos;
  const draggingMemoRef = useRef(draggingMemo);
  draggingMemoRef.current = draggingMemo;
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);

  const padRef = useRef<HTMLDivElement | null>(null);
  const oneEuroRef = useRef(new OneEuroFilter2D(1.2, 0.045, 1.0));
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const twoFingerRef = useRef({
    active: false,
    startTime: 0,
    lastMidY: 0,
    movedPx: 0,
    velY: 0,
    lastTime: 0,
  });
  const scrollMomentumRef = useRef(0);
  const edgeContactRef = useRef({ active: false, normX: 0.5, normY: 0.5 });
  const dragClutchTimerRef = useRef<number | null>(null);
  const lastPadPosRef = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const tapStartRef = useRef<{
    t: number;
    dist: number;
    barrel: boolean;
    isPen: boolean;
  } | null>(null);
  const autoDragRef = useRef(false);
  const lastTapTimeRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;
  const edgeMotionEnabledRef = useRef(edgeMotionEnabled);
  edgeMotionEnabledRef.current = edgeMotionEnabled;

  const requestWakeLock = useCallback(async () => {
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock || wakeLockRef.current) return;
    try {
      wakeLockRef.current = await nav.wakeLock.request('screen');
    } catch {}
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setPinDraft(roomCode);
  }, [roomCode]);

  const triggerHaptic = (pattern: number | number[]) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {}
    }
  };

  const toggleFullscreen = async () => {
    void requestWakeLock();
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {}
  };

  const toggleLandscapePad = async () => {
    void requestWakeLock();
    const next = !widePad;
    setWidePad(next);
    const orientation = screen.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
      unlock?: () => void;
    };
    if (window.innerWidth < 1024) {
      try {
        if (next) {
          if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
          if (orientation?.lock) await orientation.lock('landscape');
        } else if (orientation?.unlock) {
          orientation.unlock();
        }
      } catch {}
    }
  };

  const applyMousePacketToVirtualDesktop = useCallback((pkt: MousePacket) => {
    setPacketCount((c) => c + 1);

    if (pkt.action === 'move') {
      const next = clampCursorPosition(
        cursorRef.current.x + pkt.dx,
        cursorRef.current.y + pkt.dy,
        VIRTUAL_W,
        VIRTUAL_H
      );
      cursorRef.current = next;
      setCursor(next);

      if (draggingMemoRef.current) {
        const clampedMemo = {
          x: Math.min(VIRTUAL_W - 220, Math.max(140, memoPosRef.current.x + pkt.dx)),
          y: Math.min(VIRTUAL_H - 130, Math.max(16, memoPosRef.current.y + pkt.dy)),
        };
        memoPosRef.current = clampedMemo;
        setMemoPos(clampedMemo);
        setLastActionLabel('드래그 중');
      } else {
        setLastActionLabel(pkt.hovering ? '호버 이동' : '커서 이동');
      }
      return;
    }

    const cx = cursorRef.current.x;
    const cy = cursorRef.current.y;

    if (pkt.action === 'left_down') {
      const m = memoPosRef.current;
      if (cx >= m.x && cx <= m.x + 208 && cy >= m.y && cy <= m.y + 116) {
        draggingMemoRef.current = true;
        setDraggingMemo(true);
        setLastActionLabel('드래그 잡음');
      } else {
        setLastActionLabel('드래그 잠금');
      }
      return;
    }

    if (pkt.action === 'left_up') {
      if (draggingMemoRef.current) {
        draggingMemoRef.current = false;
        setDraggingMemo(false);
      }
      setLastActionLabel('드래그 놓음');
      return;
    }

    if (pkt.action === 'left_click' || pkt.action === 'double_click') {
      setContextMenu((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      setClickCount((c) => c + 1);
      const hitIcon = DESKTOP_ICONS.find(
        (ic) => cx >= ic.x && cx <= ic.x + ic.w && cy >= ic.y && cy <= ic.y + ic.h
      );
      if (hitIcon) {
        setSelectedIcon(hitIcon.id);
        setOpenedApp(pkt.action === 'double_click' ? `${hitIcon.label} 실행` : hitIcon.label);
      }
      setLastActionLabel(pkt.action === 'double_click' ? '더블클릭' : '좌클릭');
      return;
    }

    if (pkt.action === 'right_click') {
      setContextMenu({
        visible: true,
        x: Math.min(VIRTUAL_W - 170, Math.max(12, cx)),
        y: Math.min(VIRTUAL_H - 120, Math.max(12, cy)),
      });
      setLastActionLabel('우클릭');
      return;
    }

    if (pkt.action === 'wheel') {
      if (scrollBoxRef.current) scrollBoxRef.current.scrollTop += pkt.scrollPx;
      setLastActionLabel('스크롤');
    }
  }, []);

  const hostSocket = useBridgeSocket({
    roomCode,
    role: 'host',
    deviceLabel: 'Galaxy Book5 Pro',
    onMousePacket: applyMousePacketToVirtualDesktop,
  });

  const padSocket = useBridgeSocket({
    roomCode,
    role: 'pad',
    deviceLabel: 'Galaxy S26 Ultra',
  });

  useEffect(() => {
    onConnectionMetaChange?.({
      status: padSocket.status,
      activeTransport: padSocket.activeTransport,
      peers: hostSocket.peers,
    });
  }, [onConnectionMetaChange, padSocket.status, padSocket.activeTransport, hostSocket.peers]);

  const emitMouseEvent = useCallback(
    (pkt: Omit<MousePacket, 'type' | 'room' | 'senderId'>) => {
      padSocket.sendMousePacket(pkt);
      if (padSocket.status !== 'connected') {
        applyMousePacketToVirtualDesktop({
          type: 'mouse:packet',
          room: roomCode,
          senderId: 'local',
          ...pkt,
        });
      }
    },
    [applyMousePacketToVirtualDesktop, padSocket, roomCode]
  );

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(40, Math.max(4, now - lastTs));
      lastTs = now;

      if (edgeMotionEnabledRef.current && edgeContactRef.current.active && !twoFingerRef.current.active) {
        const edge = computeEdgeMotionVelocity(
          edgeContactRef.current.normX,
          edgeContactRef.current.normY,
          0.1,
          560 * Math.min(2.0, Math.max(0.6, sensitivityRef.current / 1.4))
        );
        if (edge.vxPxPerSec !== 0 || edge.vyPxPerSec !== 0) {
          emitMouseEvent({
            action: 'move',
            dx: (edge.vxPxPerSec * dtMs) / 1000,
            dy: (edge.vyPxPerSec * dtMs) / 1000,
            wheelDelta: 0,
            scrollPx: 0,
            pointerType: 'touch',
            hovering: false,
            timestamp: Date.now(),
          });
        }
      }

      if (Math.abs(scrollMomentumRef.current) > 20 && !twoFingerRef.current.active) {
        const step = stepScrollMomentum(scrollMomentumRef.current, dtMs);
        scrollMomentumRef.current = step.nextVelocity;
        if (Math.abs(step.dyPx) >= 0.4) {
          const sc = computeScrollDelta(step.dyPx, 1.0, false);
          emitMouseEvent({
            action: 'wheel',
            dx: 0,
            dy: 0,
            wheelDelta: sc.wheelDelta,
            scrollPx: sc.scrollPx,
            pointerType: 'touch',
            hovering: false,
            timestamp: Date.now(),
          });
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (dragClutchTimerRef.current !== null) window.clearTimeout(dragClutchTimerRef.current);
    };
  }, [emitMouseEvent]);

  const updateEdgeContact = (clientX: number, clientY: number, isDown: boolean) => {
    const pad = padRef.current;
    if (!pad || !isDown || !edgeMotionEnabled) {
      edgeContactRef.current.active = false;
      setEdgeGlow((prev) =>
        prev.left || prev.right || prev.top || prev.bottom
          ? { left: false, right: false, top: false, bottom: false }
          : prev
      );
      return;
    }
    const rect = pad.getBoundingClientRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    const normY = (clientY - rect.top) / Math.max(1, rect.height);
    edgeContactRef.current = { active: true, normX, normY };
    const edge = computeEdgeMotionVelocity(normX, normY, 0.1);
    setEdgeGlow((prev) =>
      prev.left === edge.activeEdges.left &&
      prev.right === edge.activeEdges.right &&
      prev.top === edge.activeEdges.top &&
      prev.bottom === edge.activeEdges.bottom
        ? prev
        : edge.activeEdges
    );
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const pad = padRef.current;
    if (!pad || isPalmContact(e.pointerType, e.width, e.height, 42, penOnlyLock)) return;
    if (e.button === 2) e.preventDefault();
    if (!hasTouchedPad) setHasTouchedPad(true);
    void requestWakeLock();

    pad.setPointerCapture(e.pointerId);
    scrollMomentumRef.current = 0;
    const now = e.timeStamp || performance.now();
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activeTouchesRef.current.size >= 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      twoFingerRef.current = {
        active: true,
        startTime: now,
        lastMidY: (pts[0].y + pts[1].y) / 2,
        movedPx: 0,
        velY: 0,
        lastTime: now,
      };
      tapStartRef.current = null;
      updateEdgeContact(0, 0, false);
      return;
    }

    if (dragClutchTimerRef.current !== null) {
      window.clearTimeout(dragClutchTimerRef.current);
      dragClutchTimerRef.current = null;
    } else if (
      !hoverMoveEnabled &&
      !dragLocked &&
      lastTapTimeRef.current !== null &&
      now - lastTapTimeRef.current <= 280
    ) {
      autoDragRef.current = true;
      setAutoDragging(true);
      triggerHaptic(10);
      emitMouseEvent({
        action: 'left_down',
        dx: 0,
        dy: 0,
        wheelDelta: 0,
        scrollPx: 0,
        pointerType: e.pointerType === 'pen' ? 'pen' : 'touch',
        hovering: false,
        timestamp: Date.now(),
      });
    }

    oneEuroRef.current.reset();
    const initPt =
      e.pointerType === 'pen'
        ? oneEuroRef.current.filter(e.clientX, e.clientY, now)
        : { x: e.clientX, y: e.clientY };

    lastPadPosRef.current = { x: initPt.x, y: initPt.y, t: now, id: e.pointerId };
    tapStartRef.current = {
      t: now,
      dist: 0,
      barrel: Boolean((e.buttons & 32) || (e.buttons & 2)),
      isPen: e.pointerType === 'pen',
    };
    updateEdgeContact(e.clientX, e.clientY, true);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPalmContact(e.pointerType, e.width, e.height, 42, penOnlyLock)) return;

    if (activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (twoFingerRef.current.active && activeTouchesRef.current.size >= 2) {
        const pts = Array.from(activeTouchesRef.current.values());
        const midY = (pts[0].y + pts[1].y) / 2;
        const now = e.timeStamp || performance.now();
        const dy = midY - twoFingerRef.current.lastMidY;
        const dt = Math.max(4, now - twoFingerRef.current.lastTime);
        twoFingerRef.current.lastMidY = midY;
        twoFingerRef.current.lastTime = now;
        twoFingerRef.current.movedPx += Math.abs(dy);
        if (Math.abs(dy) >= 0.8) {
          twoFingerRef.current.velY = (dy / dt) * 1000;
          const sc = computeScrollDelta(dy, 1.0, false);
          emitMouseEvent({
            action: 'wheel',
            dx: 0,
            dy: 0,
            wheelDelta: sc.wheelDelta,
            scrollPx: sc.scrollPx,
            pointerType: 'touch',
            hovering: false,
            timestamp: Date.now(),
          });
        }
        return;
      }
    }

    const nativeEv = e.nativeEvent;
    const coalesced =
      typeof nativeEv.getCoalescedEvents === 'function' ? nativeEv.getCoalescedEvents() : [];
    const samples = coalesced.length > 0 ? coalesced : [nativeEv];

    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      const now = sample.timeStamp || performance.now();
      const isContact = tapStartRef.current !== null && lastPadPosRef.current?.id === e.pointerId;
      const isHover = !isContact && hoverMoveEnabled && (e.pointerType === 'pen' || e.pointerType === 'mouse');

      if (e.pointerType === 'pen') setHoverActive(isHover);
      if (isContact) updateEdgeContact(sample.clientX, sample.clientY, true);

      if (!isContact && !isHover) {
        oneEuroRef.current.reset();
        lastPadPosRef.current = { x: sample.clientX, y: sample.clientY, t: now, id: e.pointerId };
        continue;
      }

      const barrelHeld =
        Boolean((sample.buttons & 32) || (sample.buttons & 2)) ||
        Boolean(tapStartRef.current?.barrel);

      if (isHover && barrelHeld) {
        lastPadPosRef.current = { x: sample.clientX, y: sample.clientY, t: now, id: e.pointerId };
        oneEuroRef.current.reset();
        continue;
      }

      const filtered =
        e.pointerType === 'pen'
          ? oneEuroRef.current.filter(sample.clientX, sample.clientY, now)
          : { x: sample.clientX, y: sample.clientY };

      const prev = lastPadPosRef.current;
      if (!prev || prev.id !== e.pointerId) {
        lastPadPosRef.current = { x: filtered.x, y: filtered.y, t: now, id: e.pointerId };
        continue;
      }

      const rawDx = filtered.x - prev.x;
      const rawDy = filtered.y - prev.y;
      const dt = Math.max(1, now - prev.t);
      lastPadPosRef.current = { x: filtered.x, y: filtered.y, t: now, id: e.pointerId };

      if (tapStartRef.current) {
        tapStartRef.current.dist += Math.hypot(rawDx, rawDy);
        if ((sample.buttons & 32) || (sample.buttons & 2)) tapStartRef.current.barrel = true;
      }

      const pType = e.pointerType === 'pen' || e.pointerType === 'touch' ? e.pointerType : 'mouse';

      if (
        hoverMoveEnabled &&
        isContact &&
        tapStartRef.current?.isPen &&
        shouldSuppressLandingJitter(now - tapStartRef.current.t, tapStartRef.current.dist)
      ) {
        continue;
      }

      if (
        hoverMoveEnabled &&
        isContact &&
        tapStartRef.current?.isPen &&
        !tapStartRef.current.barrel &&
        !dragLocked &&
        !autoDragRef.current &&
        tapStartRef.current.dist > 6
      ) {
        autoDragRef.current = true;
        setAutoDragging(true);
        triggerHaptic(12);
        emitMouseEvent({
          action: 'left_down',
          dx: 0,
          dy: 0,
          wheelDelta: 0,
          scrollPx: 0,
          pointerType: pType,
          hovering: false,
          timestamp: Date.now(),
        });
      }

      if (Math.abs(rawDx) < 0.08 && Math.abs(rawDy) < 0.08) continue;

      const delta = computeAppleTrackpadDelta(rawDx, rawDy, dt, sensitivity, true);
      emitMouseEvent({
        action: 'move',
        dx: delta.mx,
        dy: delta.my,
        wheelDelta: 0,
        scrollPx: 0,
        pointerType: pType,
        hovering: !isContact,
        timestamp: Date.now(),
      });
    }
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activeTouchesRef.current.delete(e.pointerId);
    updateEdgeContact(0, 0, false);

    if (twoFingerRef.current.active) {
      if (activeTouchesRef.current.size === 0) {
        const now = e.timeStamp || performance.now();
        if (now - twoFingerRef.current.startTime <= 260 && twoFingerRef.current.movedPx < 14) {
          triggerHaptic([12, 24, 12]);
          emitMouseEvent({
            action: 'right_click',
            dx: 0,
            dy: 0,
            wheelDelta: 0,
            scrollPx: 0,
            pointerType: 'touch',
            hovering: false,
            timestamp: Date.now(),
          });
        } else if (Math.abs(twoFingerRef.current.velY) > 60) {
          scrollMomentumRef.current = twoFingerRef.current.velY;
        }
        twoFingerRef.current.active = false;
      }
      tapStartRef.current = null;
      lastPadPosRef.current = null;
      return;
    }

    const pType = e.pointerType === 'pen' || e.pointerType === 'touch' ? e.pointerType : 'mouse';

    if (autoDragRef.current) {
      const releaseDrag = () => {
        autoDragRef.current = false;
        setAutoDragging(false);
        emitMouseEvent({
          action: 'left_up',
          dx: 0,
          dy: 0,
          wheelDelta: 0,
          scrollPx: 0,
          pointerType: pType,
          hovering: false,
          timestamp: Date.now(),
        });
      };
      if (!hoverMoveEnabled) {
        dragClutchTimerRef.current = window.setTimeout(() => {
          dragClutchTimerRef.current = null;
          releaseDrag();
        }, 350);
      } else {
        releaseDrag();
      }
      tapStartRef.current = null;
      lastPadPosRef.current = null;
      oneEuroRef.current.reset();
      return;
    }

    const start = tapStartRef.current;
    if (!start) return;
    const now = e.timeStamp || performance.now();
    const kind = classifyTapGesture(now - start.t, start.dist, start.barrel, lastTapTimeRef.current, now);

    if (kind !== 'none') {
      triggerHaptic(kind === 'right_click' ? [12, 24, 12] : 10);
      emitMouseEvent({
        action: kind,
        dx: 0,
        dy: 0,
        wheelDelta: 0,
        scrollPx: 0,
        pointerType: pType,
        hovering: false,
        timestamp: Date.now(),
      });
      lastTapTimeRef.current = kind === 'double_click' ? null : now;
    }

    tapStartRef.current = null;
    lastPadPosRef.current = null;
    oneEuroRef.current.reset();
  };

  const handlePadPointerLeave = () => {
    setHoverActive(false);
    updateEdgeContact(0, 0, false);
    lastPadPosRef.current = null;
    tapStartRef.current = null;
    oneEuroRef.current.reset();
  };

  const handlePadWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const sc = computeScrollDelta(e.deltaY * -0.45, 1.0, false);
    emitMouseEvent({
      action: 'wheel',
      dx: 0,
      dy: 0,
      wheelDelta: sc.wheelDelta,
      scrollPx: sc.scrollPx,
      pointerType: 'touch',
      hovering: false,
      timestamp: Date.now(),
    });
  };

  const triggerButtonClick = (action: 'left_click' | 'right_click') => {
    emitMouseEvent({
      action,
      dx: 0,
      dy: 0,
      wheelDelta: 0,
      scrollPx: 0,
      pointerType: 'touch',
      hovering: false,
      timestamp: Date.now(),
    });
  };

  const toggleDragLock = () => {
    const next = !dragLocked;
    setDragLocked(next);
    emitMouseEvent({
      action: next ? 'left_down' : 'left_up',
      dx: 0,
      dy: 0,
      wheelDelta: 0,
      scrollPx: 0,
      pointerType: 'touch',
      hovering: false,
      timestamp: Date.now(),
    });
  };

  const handlePinConnect = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.trim().toUpperCase();
    if (!validateRoomCode(cleaned)) {
      setPinMsg({ tone: 'error', text: '6자리 PIN 입력' });
      return;
    }
    onChangeRoom(cleaned);
    setPinMsg({ tone: 'ok', text: `룸 ${cleaned}` });
  };

  const resetDesktopDemo = () => {
    setCursor({ x: VIRTUAL_W / 2, y: VIRTUAL_H / 2 });
    setMemoPos({ x: 164, y: 40 });
    setClickCount(0);
    setContextMenu({ visible: false, x: 0, y: 0 });
    setDraggingMemo(false);
    setDragLocked(false);
    setLastActionLabel('초기화');
  };

  const renderIconGlyph = (id: string) => {
    if (id === 'browser') return <Globe className="w-5 h-5 text-blue-700" />;
    if (id === 'notes') return <FileText className="w-5 h-5 text-slate-700" />;
    if (id === 'files') return <FolderOpen className="w-5 h-5 text-amber-600" />;
    return <Settings className="w-5 h-5 text-slate-600" />;
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          무선 트랙패드
        </h1>
        <button
          type="button"
          onClick={onOpenWin11MousePad}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Monitor className="w-4 h-4" />
          Win11 실행 파일 받기
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="트랙패드 입력 영역"
          className={`order-1 lg:order-2 ${
            widePad ? 'lg:col-span-12' : 'lg:col-span-5'
          } bg-white border border-slate-200 rounded-xl p-4 space-y-3`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span
                data-testid="mousepad-conn-status"
                className={padSocket.status === 'connected' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-medium'}
              >
                {padSocket.status === 'connected'
                  ? padSocket.activeTransport === 'http'
                    ? 'HTTPS'
                    : 'WS'
                  : '연결 중'}
              </span>
              {padSocket.rttMs !== null && <span>{padSocket.rttMs}ms</span>}
              {dragLocked && <span className="text-blue-700 font-medium">· 드래그 잠금</span>}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="mousepad-landscape-toggle"
                aria-pressed={widePad}
                onClick={toggleLandscapePad}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  widePad
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                {widePad ? '기본' : '가로'}
              </button>
              <button
                type="button"
                data-testid="mousepad-settings-toggle"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  settingsOpen
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                설정
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? '창 모드' : '전체화면'}
                className="inline-flex items-center justify-center p-1.5 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {settingsOpen && (
            <div
              data-testid="mousepad-settings-panel"
              className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3 text-xs text-slate-700"
            >
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="mouse-sens-slider" className="font-medium text-slate-700 whitespace-nowrap">
                  커서 감도
                </label>
                <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                  <input
                    id="mouse-sens-slider"
                    type="range"
                    min="0.6"
                    max="3.6"
                    step="0.1"
                    value={sensitivity}
                    onChange={(e) => setSensitivity(Number(e.target.value))}
                    className="flex-1 accent-blue-700"
                  />
                  <span className="font-mono tabular-nums text-slate-900 w-9 text-right">
                    {sensitivity.toFixed(1)}×
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/80">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={edgeMotionEnabled}
                    onChange={(e) => setEdgeMotionEnabled(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>끝 자동 밀기</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={dragLocked}
                    onChange={toggleDragLock}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>드래그 잠금</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="mousepad-mode-hover"
                    checked={hoverMoveEnabled}
                    onChange={(e) => setHoverMoveEnabled(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>S펜 호버 이동 (부가)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={penOnlyLock}
                    onChange={(e) => setPenOnlyLock(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>S펜 전용 잠금</span>
                </label>
              </div>

              <form onSubmit={handlePinConnect} className="pt-2.5 border-t border-slate-200/80 flex items-center gap-2">
                <label htmlFor="mousepad-pin-input" className="font-medium text-slate-600">
                  PIN
                </label>
                <input
                  id="mousepad-pin-input"
                  type="text"
                  maxLength={6}
                  value={pinDraft}
                  onChange={(e) => {
                    setPinDraft(e.target.value.toUpperCase());
                    if (pinMsg) setPinMsg(null);
                  }}
                  className="w-24 px-2.5 py-1 text-xs font-mono uppercase tracking-widest bg-white border border-slate-200 rounded-md text-slate-900"
                />
                <button
                  type="submit"
                  className="px-3 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                >
                  연결
                </button>
                {pinMsg && (
                  <span className={`text-xs ${pinMsg.tone === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>
                    {pinMsg.text}
                  </span>
                )}
              </form>
            </div>
          )}

          <div
            ref={padRef}
            data-testid="mousepad-surface"
            onPointerDown={handlePadPointerDown}
            onPointerMove={handlePadPointerMove}
            onPointerUp={handlePadPointerUp}
            onPointerCancel={handlePadPointerUp}
            onPointerLeave={handlePadPointerLeave}
            onWheel={handlePadWheel}
            onContextMenu={(e) => e.preventDefault()}
            className={`pen-surface relative w-full ${
              widePad ? 'h-[360px] sm:h-[420px]' : 'h-[360px] sm:h-[400px]'
            } rounded-xl border bg-slate-950 text-slate-100 cursor-crosshair overflow-hidden select-none transition-colors ${
              autoDragging || dragLocked
                ? 'border-emerald-400 ring-2 ring-emerald-500/30'
                : hoverActive
                  ? 'border-blue-500 ring-2 ring-blue-500/25'
                  : 'border-slate-800'
            }`}
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(148, 163, 184, 0.16) 1px, transparent 0)',
              backgroundSize: '24px 24px',
            }}
          >
            {edgeGlow.left && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-blue-500/75 to-transparent" />
            )}
            {edgeGlow.right && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-blue-500/75 to-transparent" />
            )}
            {edgeGlow.top && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-blue-500/75 to-transparent" />
            )}
            {edgeGlow.bottom && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-blue-500/75 to-transparent" />
            )}

            <div
              className={`pointer-events-none absolute inset-4 flex items-center justify-center text-center transition-opacity duration-200 ${
                hasTouchedPad ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <p className="text-xs text-slate-400">
                1탭 좌클릭 · 2손가락 스크롤/우클릭 · 더블탭 끌기 드래그
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => triggerButtonClick('left_click')}
              className="py-3 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 active:bg-blue-700 active:text-white border border-slate-200 rounded-lg cursor-pointer"
            >
              좌클릭
            </button>
            <button
              type="button"
              onClick={() => triggerButtonClick('right_click')}
              className="py-3 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 active:bg-blue-700 active:text-white border border-slate-200 rounded-lg cursor-pointer"
            >
              우클릭
            </button>
          </div>
        </section>

        <section
          aria-label="가상 데스크톱 테스트"
          className={`order-2 lg:order-1 lg:col-span-7 ${
            widePad ? 'hidden' : 'block'
          } bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
              <span className="text-sm font-semibold text-slate-900 mr-1">테스트 화면</span>
              <span data-testid="virtual-last-action">{lastActionLabel}</span>
              <span aria-hidden="true">·</span>
              <span data-testid="virtual-click-count">클릭 {clickCount}</span>
              <span aria-hidden="true">·</span>
              <span data-testid="virtual-packet-count">패킷 {packetCount}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">
                ({Math.round((cursor.x / VIRTUAL_W) * 2880)}, {Math.round((cursor.y / VIRTUAL_H) * 1800)})
              </span>
            </div>

            <button
              type="button"
              onClick={resetDesktopDemo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              초기화
            </button>
          </div>

          <div className="w-full overflow-x-auto">
            <div
              data-testid="virtual-desktop"
              className="relative mx-auto rounded-lg border border-slate-300 bg-slate-100 overflow-hidden select-none"
              style={{ width: `${VIRTUAL_W}px`, height: `${VIRTUAL_H}px` }}
            >
              {DESKTOP_ICONS.map((ic) => {
                const hovered =
                  cursor.x >= ic.x && cursor.x <= ic.x + ic.w && cursor.y >= ic.y && cursor.y <= ic.y + ic.h;
                const active = selectedIcon === ic.id;
                return (
                  <div
                    key={ic.id}
                    className={`absolute rounded-lg border p-2 flex flex-col items-center justify-center gap-1.5 text-center ${
                      active
                        ? 'bg-blue-50 border-blue-400 text-blue-950'
                        : hovered
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-white/80 border-slate-200 text-slate-700'
                    }`}
                    style={{ left: ic.x, top: ic.y, width: ic.w, height: ic.h }}
                  >
                    {renderIconGlyph(ic.id)}
                    <span className="text-xs font-medium">{ic.label}</span>
                  </div>
                );
              })}

              <div
                data-testid="virtual-memo-card"
                className={`absolute w-52 rounded-lg border bg-white p-3.5 ${
                  draggingMemo ? 'border-blue-600 shadow-md ring-2 ring-blue-100' : 'border-slate-200'
                }`}
                style={{ left: memoPos.x, top: memoPos.y }}
              >
                <p className="text-xs font-semibold text-slate-900">드래그 테스트</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  더블탭 후 끌거나 설정의 드래그 잠금으로 이동해 보세요.
                </p>
                <p className="mt-2 text-[11px] font-mono text-blue-700">{openedApp}</p>
              </div>

              <div
                ref={scrollBoxRef}
                data-testid="virtual-scroll-doc"
                className="absolute right-5 top-5 bottom-12 w-60 rounded-lg border border-slate-200 bg-white p-3.5 overflow-y-auto text-[11px] text-slate-600 space-y-2.5"
              >
                <p className="text-xs font-semibold text-slate-900">스크롤 테스트</p>
                {Array.from({ length: 12 }, (_, idx) => (
                  <p key={idx} className="font-mono tabular-nums text-slate-500">
                    항목 {String(idx + 1).padStart(2, '0')} · 2손가락 스크롤
                  </p>
                ))}
              </div>

              {contextMenu.visible && (
                <div
                  data-testid="virtual-context-menu"
                  className="absolute z-20 w-36 bg-white border border-slate-200 rounded-lg shadow-md py-1 text-xs text-slate-700"
                  style={{ left: contextMenu.x, top: contextMenu.y }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCursor({ x: VIRTUAL_W / 2, y: VIRTUAL_H / 2 });
                      setContextMenu({ visible: false, x: 0, y: 0 });
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                  >
                    커서 중앙
                  </button>
                  <button
                    type="button"
                    onClick={() => setContextMenu({ visible: false, x: 0, y: 0 })}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-slate-500 cursor-pointer"
                  >
                    닫기
                  </button>
                </div>
              )}

              <div className="absolute bottom-0 left-0 right-0 h-8 bg-slate-900/90 text-slate-200 px-3 flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span>2880×1800</span>
                <span>{openedApp}</span>
              </div>

              <div
                data-testid="virtual-cursor"
                aria-hidden="true"
                className="pointer-events-none absolute z-30"
                style={{ left: cursor.x, top: cursor.y, transform: 'translate(-2px, -2px)' }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 3L19 12.5L11.8 14L8.6 21L4 3Z"
                    fill={dragLocked || autoDragging ? '#1d4ed8' : '#0f172a'}
                    stroke="#ffffff"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
