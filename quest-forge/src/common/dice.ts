// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

// Quest Forge dice engine.
//
// Supports classic notation (`d20`, `2d6+3`, `4d8-1`, `d%`) and the
// infamous Quack Die (`dQ`, `3dQ`), a six-sided die with duck faces.

/** Matches dice notation anywhere in a line of text. */
export const DICE_REGEX = /\b(\d{0,2})d(\d{1,3}|%|Q)(?:\s*([+-])\s*(\d{1,3}))?\b/g;

export const QUACK_FACES = ['Quack!', 'Quack!', 'Honk', 'Splash', 'Waddle', 'Bread'] as const;

export const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100];

export interface DiceExpression {
    /** The notation as written, e.g. `2d6+3`. */
    readonly text: string;
    readonly count: number;
    /** Number of sides, or `'Q'` for the Quack Die. */
    readonly sides: number | 'Q';
    readonly modifier: number;
}

export interface DiceRoll {
    readonly expression: DiceExpression;
    readonly rolls: number[];
    readonly total: number;
    /** All dice showed their highest face. */
    readonly critical: boolean;
    /** All dice showed a 1. */
    readonly fumble: boolean;
    /** Faces for the Quack Die, if rolled. */
    readonly quacks?: string[];
}

export interface DiceMatch {
    readonly expression: DiceExpression;
    readonly start: number;
    readonly end: number;
}

export function parseDice(text: string): DiceExpression | undefined {
    const match = new RegExp(DICE_REGEX.source).exec(text.trim());
    return match ? toExpression(match) : undefined;
}

export function findDice(line: string): DiceMatch[] {
    const result: DiceMatch[] = [];
    const regex = new RegExp(DICE_REGEX.source, 'g');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
        result.push({ expression: toExpression(match), start: match.index, end: match.index + match[0].length });
    }
    return result;
}

function toExpression(match: RegExpExecArray): DiceExpression {
    const count = match[1] ? Math.max(1, parseInt(match[1], 10)) : 1;
    const rawSides = match[2];
    const sides: number | 'Q' = rawSides === 'Q' ? 'Q' : rawSides === '%' ? 100 : parseInt(rawSides, 10);
    const modifier = match[4] ? parseInt(match[4], 10) * (match[3] === '-' ? -1 : 1) : 0;
    return { text: match[0].replace(/\s+/g, ''), count, sides, modifier };
}

export function roll(expression: DiceExpression, random: () => number = Math.random): DiceRoll {
    const faces = expression.sides === 'Q' ? QUACK_FACES.length : Math.max(1, expression.sides);
    const rolls = Array.from({ length: expression.count }, () => 1 + Math.floor(random() * faces));
    if (expression.sides === 'Q') {
        const quacks = rolls.map(r => QUACK_FACES[r - 1]);
        const total = quacks.filter(q => q === 'Quack!').length;
        return { expression, rolls, total, quacks, critical: total === rolls.length, fumble: total === 0 };
    }
    const total = rolls.reduce((a, b) => a + b, 0) + expression.modifier;
    return {
        expression,
        rolls,
        total,
        critical: faces > 1 && rolls.every(r => r === faces),
        fumble: faces > 1 && rolls.every(r => r === 1)
    };
}

export function rollNotation(notation: string): DiceRoll | undefined {
    const expression = parseDice(notation);
    return expression ? roll(expression) : undefined;
}

export interface DiceStats { min: number; max: number; average: number }

export function stats(expression: DiceExpression): DiceStats {
    if (expression.sides === 'Q') {
        return { min: 0, max: expression.count, average: expression.count / 3 };
    }
    const { count, sides, modifier } = expression;
    return { min: count + modifier, max: count * sides + modifier, average: count * (sides + 1) / 2 + modifier };
}

export function isStandardDie(expression: DiceExpression): boolean {
    return expression.sides === 'Q' || STANDARD_DICE.includes(expression.sides);
}

/** A one-line, log-friendly description of a roll. */
export function describeRoll(result: DiceRoll): string {
    const { expression } = result;
    if (result.quacks) {
        const verdict = result.critical ? '  QUACKTACULAR!' : result.fumble ? '  ...not a single quack.' : '';
        return `${expression.text} → [${result.quacks.join(', ')}] = ${result.total} quack${result.total === 1 ? '' : 's'}${verdict}`;
    }
    const mod = expression.modifier === 0 ? '' : expression.modifier > 0 ? ` + ${expression.modifier}` : ` - ${-expression.modifier}`;
    const verdict = result.critical ? '  QUACK! Critical!' : result.fumble ? '  Splash... fumble.' : '';
    return `${expression.text} → [${result.rolls.join(', ')}]${mod} = ${result.total}${verdict}`;
}

/** Ability score to modifier, the classic way: 10-11 is +0. */
export function modifierFor(score: number): number {
    return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
    return mod >= 0 ? `+${mod}` : `${mod}`;
}
