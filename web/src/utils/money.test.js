import {describe, expect, it} from 'vitest';
import {roundCents, parseMoney, formatMoney, formatMoneyCompact} from './money';

describe('roundCents', () => {
    it('rounds to 2 decimal places', () => {
        const result = roundCents(10.1234); // Act
        expect(result).toBe(10.12);  // Assert
    });

    it('fixes floating point drift', () => {
        const result = roundCents(0.1 + 0.2); // Act
        expect(result).toBe(0.3);  // Assert
    });
});

describe('parseMoney', () => {
    it('reads a whole amount', () => {
        expect(parseMoney('120')).toBe(120);
    });

    it('reads up to 2 decimal places', () => {
        expect(parseMoney('99.50')).toBe(99.5);
        expect(parseMoney('0.01')).toBe(0.01);
    });

    it('ignores spaces around the amount', () => {
        expect(parseMoney('  45 ')).toBe(45);
    });

    it('accepts a number, not only text', () => {
        expect(parseMoney(250)).toBe(250);
    });

    it('rejects more than 2 decimal places', () => {
        expect(parseMoney('1.234')).toBeNull();
    });

    it('rejects zero', () => {
        expect(parseMoney('0')).toBeNull();
        expect(parseMoney('0.00')).toBeNull();
    });

    it('rejects negative amounts', () => {
        expect(parseMoney('-5')).toBeNull();
    });

    it('rejects text and empty input', () => {
        expect(parseMoney('abc')).toBeNull();
        expect(parseMoney('')).toBeNull();
        expect(parseMoney('   ')).toBeNull();
        expect(parseMoney(null)).toBeNull();
        expect(parseMoney(undefined)).toBeNull();
    });

    it('rejects a dot without digits after it', () => {
        expect(parseMoney('12.')).toBeNull();
        expect(parseMoney('.5')).toBeNull();
    });

    it('rejects thousands separators', () => {
        expect(parseMoney('1,000')).toBeNull();
    });
});

describe('formatMoney', () => {
    it('shows whole amounts without decimals', () => {
        expect(formatMoney('₹', 1200)).toBe('₹1,200');
    });

    it('shows both decimals when there is a fraction', () => {
        expect(formatMoney('₹', 1162.5)).toBe('₹1,162.50');
        expect(formatMoney('$', 0.05)).toBe('$0.05');
    });

    it('drops the sign, the caller shows owe or lent', () => {
        expect(formatMoney('₹', -250)).toBe('₹250');
    });

    it('treats missing or bad values as zero', () => {
        expect(formatMoney('₹', null)).toBe('₹0');
        expect(formatMoney('₹', 'abc')).toBe('₹0');
    });

    it('rounds float noise to cents before choosing decimals', () => {
        expect(formatMoney('₹', 0.1 + 0.2)).toBe('₹0.30');
        expect(formatMoney('₹', 99.999)).toBe('₹100');
    });
});

describe('formatMoneyCompact', () => {
    it('keeps small amounts as whole numbers', () => {
        expect(formatMoneyCompact('₹', 950)).toBe('₹950');
        expect(formatMoneyCompact('₹', 949.6)).toBe('₹950');
    });

    it('uses k with one decimal below 10k', () => {
        expect(formatMoneyCompact('₹', 3893.5)).toBe('₹3.9k');
        expect(formatMoneyCompact('₹', 1000)).toBe('₹1k');
    });

    it('drops the decimal from 10k up', () => {
        expect(formatMoneyCompact('₹', 12000)).toBe('₹12k');
        expect(formatMoneyCompact('₹', 12600)).toBe('₹13k');
    });

    it('uses M for millions', () => {
        expect(formatMoneyCompact('₹', 1200000)).toBe('₹1.2M');
    });

    it('shows negative amounts without the sign', () => {
        expect(formatMoneyCompact('₹', -500)).toBe('₹500');
    });

    it('treats missing values as zero', () => {
        expect(formatMoneyCompact('₹', undefined)).toBe('₹0');
    });
});
