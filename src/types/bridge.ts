export type AppTab = 'mousepad' | 'win11' | 'android';

export type ClientRole = 'host' | 'pad';

export type MouseActionKind =
  | 'move'
  | 'left_down'
  | 'left_up'
  | 'left_click'
  | 'double_click'
  | 'right_click'
  | 'wheel';

export interface MousePacket {
  type: 'mouse:packet';
  room: string;
  senderId: string;
  action: MouseActionKind;
  dx: number;
  dy: number;
  wheelDelta: number;
  scrollPx: number;
  pointerType: 'pen' | 'touch' | 'mouse';
  hovering: boolean;
  timestamp: number;
}

export interface RoomPeer {
  clientId: string;
  role: ClientRole;
  deviceLabel: string;
  connectedAt: number;
}

export interface RoomStatePayload {
  type: 'room:state';
  room: string;
  clientId: string;
  peers: RoomPeer[];
}

export type ServerMessage =
  | RoomStatePayload
  | MousePacket
  | { type: 'pong'; clientTime: number; serverTime: number }
  | { type: 'error'; message: string };

export interface Win11MousePadConfig {
  localPort: number;
  mouseSensitivity: number;
  hoverEnabled: boolean;
  edgeGuard?: boolean;
}
