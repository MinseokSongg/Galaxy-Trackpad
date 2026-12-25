import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, RefreshCw, X } from 'lucide-react';
import type { RoomPeer } from '../types/bridge';
import type { ActiveTransport, SocketStatus } from '../hooks/useBridgeSocket';
import { generateRoomCode, validateRoomCode } from '../utils/mousePadEngine';

interface PairingModalProps {
  isOpen: boolean;
  roomCode: string;
  peers: RoomPeer[];
  socketStatus: SocketStatus;
  activeTransport: ActiveTransport;
  onClose: () => void;
  onChangeRoom: (newCode: string) => void;
  onOpenWin11Local?: () => void;
}

export function PairingModal({
  isOpen,
  roomCode,
  peers,
  socketStatus,
  activeTransport,
  onClose,
  onChangeRoom,
  onOpenWin11Local,
}: PairingModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [customBaseUrl, setCustomBaseUrl] = useState('');

  const isDevPreviewUrl =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');
  const trimmedCustom = customBaseUrl.trim().replace(/\/+$/, '');
  const hasCustomUrl = /^https?:\/\/.+/.test(trimmedCustom);

  const padUrl = hasCustomUrl
    ? trimmedCustom.includes('?') || /^http:\/\/(192\.168|10\.|172\.)/.test(trimmedCustom)
      ? trimmedCustom
      : `${trimmedCustom}/?room=${roomCode}`
    : typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${roomCode}`
      : `/?room=${roomCode}`;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(padUrl, {
      width: 200,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, padUrl, onClose]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(padUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = joinInput.trim().toUpperCase();
    if (!validateRoomCode(normalized)) {
      setJoinError('영문/숫자 6자리를 입력하세요.');
      return;
    }
    setJoinError(null);
    onChangeRoom(normalized);
    setJoinInput('');
  };

  const statusText =
    socketStatus === 'connected'
      ? activeTransport === 'http'
        ? 'HTTPS 연결됨'
        : 'WebSocket 연결됨'
      : '연결 중';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pairing-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden my-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 id="pairing-modal-title" className="text-base font-semibold text-slate-900">
            기기 연결
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isDevPreviewUrl && !hasCustomUrl && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-950 space-y-2">
              <p>개발 미리보기 주소는 폰에서 403 오류가 납니다. 실제 제어는 Win11 실행 파일을 사용하세요.</p>
              {onOpenWin11Local && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWin11Local();
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                >
                  Win11 실행 파일 받기
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-4">
            <div className="shrink-0 w-32 h-32 bg-white border border-slate-200 rounded-lg flex items-center justify-center p-1.5">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`룸 ${roomCode} QR`} className="w-full h-full object-contain" />
              ) : (
                <span className="text-xs text-slate-400">QR</span>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2">
                <span
                  data-testid="modal-room-code"
                  className="font-mono text-xl font-semibold tracking-widest text-slate-900 tabular-nums"
                >
                  {roomCode}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeRoom(generateRoomCode())}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  새 PIN
                </button>
              </div>
              <p className="text-[11px] text-slate-500 font-mono truncate">{padUrl}</p>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '복사됨' : '링크 복사'}
              </button>
            </div>
          </div>

          <input
            type="url"
            value={customBaseUrl}
            onChange={(e) => setCustomBaseUrl(e.target.value)}
            placeholder="로컬 주소 입력 시 QR 변경 (예: http://192.168.0.10:8765)"
            className="w-full px-3 py-2 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-lg"
          />

          <form onSubmit={handleJoinSubmit} className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinInput}
                onChange={(e) => {
                  setJoinInput(e.target.value.toUpperCase());
                  if (joinError) setJoinError(null);
                }}
                placeholder="다른 6자리 PIN 입력"
                className="flex-1 px-3 py-2 text-sm font-mono uppercase tracking-wider text-slate-900 bg-slate-50 border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                전환
              </button>
            </div>
            {joinError && <p role="alert" className="text-xs text-red-600">{joinError}</p>}
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>연결 기기 {peers.length}대</span>
            <span className="font-medium text-slate-800">{statusText}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
