import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getInitials,
  getAvatarColor,
  formatRelativeDate,
  formatFullDate,
} from './format';

describe('format utilities', () => {
  describe('getInitials', () => {
    it('should return initials for a full name', () => {
      expect(getInitials('John Doe')).toBe('JD');
    });

    it('should return a single initial for a single name', () => {
      expect(getInitials('Alice')).toBe('A');
    });

    it('should handle more than two words but only return first two initials', () => {
      expect(getInitials('John Jacob Jingleheimer')).toBe('JJ');
    });

    it('should return empty string for empty input', () => {
      expect(getInitials('')).toBe('');
    });
  });

  describe('getAvatarColor', () => {
    it('should return a consistent color for the same name', () => {
      const color1 = getAvatarColor('Alice');
      const color2 = getAvatarColor('Alice');
      expect(color1).toBe(color2);
    });

    it('should return a different color for a different name', () => {
      const color1 = getAvatarColor('Alice');
      const color2 = getAvatarColor('Bob');
      // While it is possible for a hash collision to occur, 'Alice' and 'Bob' are different
      expect(color1).not.toBe(color2);
    });

    it('should handle empty string safely', () => {
      expect(typeof getAvatarColor('')).toBe('string');
      expect(getAvatarColor('')).toContain('from-');
    });
  });

  describe('formatRelativeDate', () => {
    beforeEach(() => {
      // Mock system time to ensure relative tests are stable
      vi.useFakeTimers();
      // Set fixed current time to '2026-07-03T12:00:00.000Z'
      vi.setSystemTime(new Date('2026-07-03T12:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should format dates less than 24 hours ago as time', () => {
      // 2 hours ago
      const date = new Date('2026-07-03T10:00:00.000Z');
      expect(formatRelativeDate(date.toISOString())).toMatch(/\d{1,2}:\d{2}\s(AM|PM)/);
    });

    it('should format dates between 24 and 48 hours ago as Yesterday', () => {
      // 36 hours ago
      const date = new Date('2026-07-02T00:00:00.000Z');
      expect(formatRelativeDate(date.toISOString())).toBe('Yesterday');
    });

    it('should format dates more than 48 hours ago as Month Day', () => {
      // 3 days ago
      const date = new Date('2026-06-30T12:00:00.000Z');
      expect(formatRelativeDate(date.toISOString())).toBe('Jun 30');
    });
  });

  describe('formatFullDate', () => {
    it('should format the date correctly', () => {
      const dateStr = '2026-07-03T12:00:00.000Z';
      // Timezone may vary where tests run, so we'll check for presence of key parts
      const formatted = formatFullDate(dateStr);
      expect(formatted).toContain('July');
      expect(formatted).toContain('2026');
      expect(formatted).toContain('Friday'); // July 3, 2026 is a Friday
    });
  });
});
