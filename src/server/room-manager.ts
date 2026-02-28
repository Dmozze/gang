import { Room } from './room';

export class RoomManager {
  private rooms = new Map<string, Room>();
  private cleanupTimers = new Map<string, NodeJS.Timeout>();

  createRoom(hostSocketId: string, hostName: string): Room {
    const code = this.generateCode();
    const room = new Room(code, hostSocketId, hostName);
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  deleteRoom(code: string): void {
    this.cancelCleanup(code);
    this.rooms.delete(code);
  }

  scheduleCleanup(code: string, delayMs = 300_000): void {
    this.cancelCleanup(code);
    const timer = setTimeout(() => {
      this.rooms.delete(code);
      this.cleanupTimers.delete(code);
    }, delayMs);
    this.cleanupTimers.set(code, timer);
  }

  cancelCleanup(code: string): void {
    const timer = this.cleanupTimers.get(code);
    if (timer) {
      clearTimeout(timer);
      this.cleanupTimers.delete(code);
    }
  }

  private generateCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code: string;
    do {
      code = Array.from({ length: 4 }, () =>
        chars[Math.floor(Math.random() * chars.length)]
      ).join('');
    } while (this.rooms.has(code));
    return code;
  }
}
