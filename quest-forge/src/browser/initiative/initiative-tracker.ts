// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { inject, injectable } from '@theia/core/shared/inversify';
import { Emitter, Event } from '@theia/core/lib/common';
import { roll } from '../../common/dice.js';
import { DuckSheet, Foe, foeEmoji } from '../../common/quest-model.js';
import { DiceLog } from '../dice/dice-log.js';

export interface Combatant {
    id: number;
    name: string;
    emoji: string;
    kind: 'duck' | 'foe';
    bonus: number;
    initiative?: number;
    hp: number;
    maxHp: number;
}

/** Holds the state of the current fight: combatants, round and whose turn it is. */
@injectable()
export class InitiativeTracker {

    @inject(DiceLog) protected readonly diceLog: DiceLog;

    protected readonly onDidChangeEmitter = new Emitter<void>();
    readonly onDidChange: Event<void> = this.onDidChangeEmitter.event;

    protected nextId = 1;
    combatants: Combatant[] = [];
    round = 0;
    turn = 0;
    encounterName: string | undefined;

    get active(): Combatant | undefined {
        return this.round > 0 ? this.combatants[this.turn] : undefined;
    }

    protected changed(): void {
        this.onDidChangeEmitter.fire();
    }

    clear(): void {
        this.combatants = [];
        this.round = 0;
        this.turn = 0;
        this.encounterName = undefined;
        this.changed();
    }

    addParty(party: DuckSheet[]): void {
        for (const duck of party) {
            if (!this.combatants.some(c => c.kind === 'duck' && c.name === duck.name)) {
                this.combatants.push({
                    id: this.nextId++, name: duck.name, emoji: duck.portrait ?? '🦆', kind: 'duck',
                    bonus: duck.initiativeBonus ?? 0, hp: duck.hp, maxHp: duck.maxHp
                });
            }
        }
        this.changed();
    }

    addFoes(foes: Foe[]): void {
        for (const foe of foes) {
            for (let i = 1; i <= foe.count; i++) {
                const maxHp = Math.max(3, Math.round(foe.threat * 10 + 3));
                this.combatants.push({
                    id: this.nextId++, name: foe.count > 1 ? `${foe.name} ${i}` : foe.name, emoji: foeEmoji(foe.name),
                    kind: 'foe', bonus: Math.round(foe.threat), hp: maxHp, maxHp
                });
            }
        }
        this.changed();
    }

    startEncounter(name: string, foes: Foe[], party: DuckSheet[]): void {
        this.clear();
        this.encounterName = name;
        this.addParty(party);
        this.addFoes(foes);
        this.rollInitiative();
    }

    rollInitiative(): void {
        if (this.combatants.length === 0) {
            return;
        }
        for (const c of this.combatants) {
            c.initiative = roll({ text: 'd20', count: 1, sides: 20, modifier: c.bonus }).total;
        }
        // Ducks win ties: it's their pond.
        this.combatants.sort((a, b) => (b.initiative! - a.initiative!)
            || (a.kind === b.kind ? b.bonus - a.bonus : a.kind === 'duck' ? -1 : 1));
        this.round = 1;
        this.turn = 0;
        const title = this.encounterName ? ` for "${this.encounterName}"` : '';
        this.diceLog.note(`⚔️  Initiative${title}: ${this.combatants.map(c => `${c.emoji} ${c.name} ${c.initiative}`).join(' · ')}`);
        this.changed();
    }

    nextTurn(): void {
        if (this.combatants.length === 0) {
            return;
        }
        if (this.round === 0) {
            this.rollInitiative();
            return;
        }
        const standing = this.combatants.some(c => c.hp > 0);
        do {
            this.turn++;
            if (this.turn >= this.combatants.length) {
                this.turn = 0;
                this.round++;
            }
        } while (standing && this.combatants[this.turn].hp <= 0);
        this.changed();
    }

    adjustHp(id: number, delta: number): void {
        const c = this.combatants.find(x => x.id === id);
        if (c) {
            c.hp = Math.max(0, Math.min(c.maxHp, c.hp + delta));
            if (c.hp === 0) {
                this.diceLog.note(`${c.kind === 'duck' ? '🍞' : '💥'} ${c.name} is out of the fight!`);
            }
            this.changed();
        }
    }

    remove(id: number): void {
        const index = this.combatants.findIndex(c => c.id === id);
        if (index >= 0) {
            this.combatants.splice(index, 1);
            if (index < this.turn) {
                this.turn--;
            }
            if (this.turn >= this.combatants.length) {
                this.turn = 0;
            }
            this.changed();
        }
    }
}
