// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

// The Quest Forge campaign model and `.quest` file parser.
//
// A `.quest` file is lightweight markdown for game masters:
//
//   ## Encounter: Ambush on the Lily Pads
//   foes: 4x Rat Bandit (threat 1/4), 1x Snapping Turtle (threat 2)
//
// plus dice notation (`d20+2`) and NPC mentions (`@madame-mallard`).

export const DUCK_SHEET_SUFFIX = '.duck.json';
export const QUEST_EXTENSION = '.quest';
export const PARTY_FOLDER = 'party';
export const NPC_FOLDER = 'npcs';

export const ABILITIES = ['beak', 'waddle', 'down', 'wits', 'instinct', 'quack'] as const;
export type Ability = typeof ABILITIES[number];

export const ABILITY_INFO: Record<Ability, { label: string; hint: string }> = {
    beak: { label: 'Beak', hint: 'Strength: pecking, pulling, prying open bread bins' },
    waddle: { label: 'Waddle', hint: 'Dexterity: sneaking, dodging, balancing on lily pads' },
    down: { label: 'Down', hint: 'Constitution: fluffiness, stamina, cold-water resistance' },
    wits: { label: 'Wits', hint: 'Intelligence: lore, riddles, reading the pond map' },
    instinct: { label: 'Instinct', hint: 'Wisdom: noticing herons, sensing danger' },
    quack: { label: 'Quack', hint: 'Charisma: persuasion, intimidation, a well-timed honk' }
};

export interface DuckSheet {
    name: string;
    portrait?: string;
    species: string;
    calling: string;
    level: number;
    hp: number;
    maxHp: number;
    initiativeBonus: number;
    abilities: Record<Ability, number>;
    traits: string[];
    inventory: string[];
    notes?: string;
}

export interface Foe {
    count: number;
    name: string;
    threat: number;
    /** Threat as written, e.g. `1/4`. */
    threatText: string;
}

export interface Encounter {
    name: string;
    /** 0-based line of the `## Encounter:` heading. */
    line: number;
    /** 0-based line of the `foes:` entry, if present. */
    foesLine?: number;
    foes: Foe[];
}

export interface NpcMention {
    slug: string;
    line: number;
    start: number;
    end: number;
}

export const ENCOUNTER_HEADING = /^#{1,6}\s*Encounter:\s*(.+?)\s*$/i;
export const FOES_LINE = /^\s*foes:\s*(.*)$/i;
const FOE_ENTRY = /^\s*(\d+)\s*x\s*(.+?)\s*\(\s*threat\s+([\d/.]+)\s*\)\s*$/i;
export const MENTION_REGEX = /@([a-z][a-z0-9-]*)/g;

export function parseThreat(text: string): number {
    if (text.includes('/')) {
        const [a, b] = text.split('/').map(Number);
        return b ? a / b : 0;
    }
    return Number(text) || 0;
}

export function parseFoes(text: string): Foe[] {
    return text.split(',').map(s => s.trim()).filter(Boolean).flatMap(entry => {
        const m = FOE_ENTRY.exec(entry);
        return m ? [{ count: parseInt(m[1], 10), name: m[2], threatText: m[3], threat: parseThreat(m[3]) }] : [];
    });
}

export function parseEncounters(text: string): Encounter[] {
    const lines = text.split(/\r?\n/);
    const encounters: Encounter[] = [];
    let current: Encounter | undefined;
    lines.forEach((line, index) => {
        const heading = ENCOUNTER_HEADING.exec(line);
        if (heading) {
            current = { name: heading[1], line: index, foes: [] };
            encounters.push(current);
            return;
        }
        if (/^#{1,6}\s/.test(line)) {
            current = undefined;
            return;
        }
        const foes = current && FOES_LINE.exec(line);
        if (current && foes) {
            current.foesLine = index;
            current.foes.push(...parseFoes(foes[1]));
        }
    });
    return encounters;
}

export function findMentions(text: string): NpcMention[] {
    const result: NpcMention[] = [];
    text.split(/\r?\n/).forEach((line, index) => {
        const regex = new RegExp(MENTION_REGEX.source, 'g');
        let m: RegExpExecArray | null;
        while ((m = regex.exec(line)) !== null) {
            result.push({ slug: m[1], line: index, start: m.index, end: m.index + m[0].length });
        }
    });
    return result;
}

export type Difficulty = 'trivial' | 'fair' | 'hard' | 'deadly';

export interface EncounterAssessment {
    difficulty: Difficulty;
    threat: number;
    partyPower: number;
    ratio: number;
}

/**
 * Quest Forge's own (very scientific) balance formula: the summed threat of
 * all foes against the party's power, which is the sum of the ducks' levels.
 */
export function assessEncounter(encounter: Encounter, party: DuckSheet[]): EncounterAssessment {
    const threat = encounter.foes.reduce((sum, foe) => sum + foe.count * foe.threat, 0);
    const partyPower = party.reduce((sum, duck) => sum + Math.max(1, duck.level), 0) || 1;
    const ratio = threat / partyPower;
    const difficulty: Difficulty = ratio < 0.4 ? 'trivial' : ratio < 0.8 ? 'fair' : ratio < 1.2 ? 'hard' : 'deadly';
    return { difficulty, threat: Math.round(threat * 100) / 100, partyPower, ratio };
}

export function foeEmoji(name: string): string {
    const n = name.toLowerCase();
    const table: [string, string][] = [
        ['rat', '🐀'], ['turtle', '🐢'], ['heron', '🪶'], ['pike', '🐟'], ['fish', '🐟'], ['frog', '🐸'],
        ['toad', '🐸'], ['snake', '🐍'], ['fox', '🦊'], ['cat', '🐈'], ['crab', '🦀'], ['goose', '🪿'],
        ['otter', '🦦'], ['beaver', '🦫'], ['mosquito', '🦟'], ['croc', '🐊']
    ];
    return table.find(([key]) => n.includes(key))?.[1] ?? '👹';
}

export function slugToName(slug: string): string {
    return slug.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
}
