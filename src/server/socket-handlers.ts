import { Server, Socket } from 'socket.io';
import { RoomManager } from './room-manager';
import { Room } from './room';
import { C2S, S2C } from '../protocol';

export function setupSocketHandlers(io: Server): void {
  const roomManager = new RoomManager();

  io.on('connection', (socket: Socket) => {
    let currentRoom: Room | null = null;

    socket.on(C2S.CREATE_ROOM, ({ playerName }: { playerName: string }) => {
      if (!playerName?.trim()) {
        return socket.emit(S2C.ERROR, { message: 'Введите имя' });
      }

      const room = roomManager.createRoom(socket.id, playerName.trim());
      room.setIO(io);
      currentRoom = room;
      socket.join(room.code);

      socket.emit(S2C.ROOM_CREATED, {
        roomCode: room.code,
        players: room.getPlayerNames(),
        isHost: true,
      });
    });

    socket.on(C2S.JOIN_ROOM, ({ roomCode, playerName }: { roomCode: string; playerName: string }) => {
      if (!playerName?.trim()) {
        return socket.emit(S2C.ERROR, { message: 'Введите имя' });
      }
      if (!roomCode?.trim()) {
        return socket.emit(S2C.ERROR, { message: 'Введите код комнаты' });
      }

      const room = roomManager.getRoom(roomCode.trim().toUpperCase());
      if (!room) {
        return socket.emit(S2C.ERROR, { message: 'Комната не найдена' });
      }
      if (room.phase !== 'lobby') {
        return socket.emit(S2C.ERROR, { message: 'Игра уже идёт' });
      }
      if (room.players.size >= 6) {
        return socket.emit(S2C.ERROR, { message: 'Комната заполнена (макс. 6)' });
      }

      room.addPlayer(socket.id, playerName.trim());
      room.setIO(io);
      currentRoom = room;
      roomManager.cancelCleanup(room.code);
      socket.join(room.code);

      socket.emit(S2C.ROOM_JOINED, {
        roomCode: room.code,
        players: room.getPlayerNames(),
        isHost: false,
      });

      socket.to(room.code).emit(S2C.PLAYER_JOINED, {
        playerName: playerName.trim(),
        players: room.getPlayerNames(),
      });
    });

    socket.on(C2S.START_GAME, () => {
      if (!currentRoom) return;
      if (socket.id !== currentRoom.hostSocketId) {
        return socket.emit(S2C.ERROR, { message: 'Только хост может начать игру' });
      }
      if (currentRoom.players.size < 2) {
        return socket.emit(S2C.ERROR, { message: 'Нужно минимум 2 игрока' });
      }
      if (currentRoom.phase !== 'lobby') {
        return socket.emit(S2C.ERROR, { message: 'Игра уже идёт' });
      }

      currentRoom.startGame();
    });

    socket.on(C2S.SELECT_CHIP, ({ chipValue }: { chipValue: number }) => {
      if (!currentRoom) return;
      currentRoom.handleChipSelect(socket.id, chipValue);
    });

    socket.on(C2S.CONFIRM_CHIPS, () => {
      if (!currentRoom) return;
      currentRoom.handleConfirmChips(socket.id);
    });

    socket.on(C2S.READY_NEXT, () => {
      if (!currentRoom) return;
      currentRoom.handleReadyNext(socket.id);
    });

    socket.on('disconnect', () => {
      if (!currentRoom) return;

      const name = currentRoom.removePlayer(socket.id);
      if (name) {
        io.to(currentRoom.code).emit(S2C.PLAYER_LEFT, {
          playerName: name,
          players: currentRoom.getPlayerNames(),
        });
      }

      if (currentRoom.players.size === 0) {
        roomManager.scheduleCleanup(currentRoom.code);
      }

      currentRoom = null;
    });
  });
}
