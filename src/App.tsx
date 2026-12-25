import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppTab, RoomPeer } from './types/bridge';
import type { ActiveTransport, SocketStatus } from './hooks/useBridgeSocket';
import { generateRoomCode, validateRoomCode } from './utils/mousePadEngine';
import { TopBar } from './components/TopBar';
import { PairingModal } from './components/PairingModal';
import { SPenMousePadWorkspace } from './components/SPenMousePadWorkspace';
import { Win11DriverView } from './components/Win11DriverView';
import { AndroidAppView } from './components/AndroidAppView';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_ROOM_KEY = 'bookpen_bridge_room_v1';

function getInitialUrlState(): { tab: AppTab; room: string } {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  const roomParam = params.get('room');

  let tab: AppTab = 'mousepad';
  if (modeParam === 'win11') tab = 'win11';
  else if (modeParam === 'android') tab = 'android';

  let room = '';
  if (roomParam && validateRoomCode(roomParam)) {
    room = roomParam.trim().toUpperCase();
  } else {
    const saved = window.localStorage.getItem(STORAGE_ROOM_KEY);
    room = saved && validateRoomCode(saved) ? saved : generateRoomCode();
  }

  return { tab, room };
}

export default function App() {
  const initial = useRef(getInitialUrlState()).current;
  const [activeTab, setActiveTab] = useState<AppTab>(initial.tab);
  const [roomCode, setRoomCode] = useState<string>(initial.room);
  const [pairingOpen, setPairingOpen] = useState(false);
  const [padConnMeta, setPadConnMeta] = useState<{
    status: SocketStatus;
    activeTransport: ActiveTransport;
    peers: RoomPeer[];
  }>({
    status: 'connecting',
    activeTransport: 'none',
    peers: [],
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_ROOM_KEY, roomCode);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      if (activeTab !== 'mousepad') url.searchParams.set('mode', activeTab);
      else url.searchParams.delete('mode');
      window.history.replaceState(null, '', url.toString());
    } catch {}
  }, [roomCode, activeTab]);

  const handleRoomChange = useCallback((newCode: string) => {
    const cleaned = newCode.trim().toUpperCase();
    if (!validateRoomCode(cleaned)) return;
    setRoomCode(cleaned);
    setPairingOpen(false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenPairing={() => setPairingOpen(true)}
      />

      <div className="flex-1">
        {activeTab === 'mousepad' && (
          <SPenMousePadWorkspace
            roomCode={roomCode}
            onChangeRoom={handleRoomChange}
            onOpenWin11MousePad={() => setActiveTab('win11')}
            onConnectionMetaChange={setPadConnMeta}
          />
        )}
        {activeTab === 'win11' && <Win11DriverView />}
        {activeTab === 'android' && <AndroidAppView />}
      </div>

      <PairingModal
        isOpen={pairingOpen}
        roomCode={roomCode}
        peers={padConnMeta.peers}
        socketStatus={padConnMeta.status}
        activeTransport={padConnMeta.activeTransport}
        onClose={() => setPairingOpen(false)}
        onChangeRoom={handleRoomChange}
        onOpenWin11Local={() => setActiveTab('win11')}
      />
      <OfflineIndicator />
    </div>
  );
}
